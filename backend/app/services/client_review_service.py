from datetime import datetime, timedelta, timezone
import secrets
import uuid
from fastapi import HTTPException, status
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session, joinedload

from app.core.security import hash_token
from app.models.client_review import (
    ClientReview,
    ClientReviewAudit,
    ClientReviewDecision,
    ClientReviewResponse,
)
from app.models.project import Project
from app.models.requirement import RequirementAnalysis
from app.models.understanding import ProjectBlueprint
from app.models.validation import ScopeItem
from app.schemas.client_review import (
    ClientResponseInputItem,
    ClientReviewDetailOut,
    ClientReviewShareOut,
    ClientReviewSummaryOut,
    ClientReviewUpdateRequest,
    GenerateReviewRequest,
    PublicClientReviewOut,
    PublicDecisionOut,
    ReviewAuditOut,
    ReviewCounts,
    ReviewDecisionOut,
    ReviewResponseOut,
    SubmitPublicReviewOut,
)
from app.services.project_service import get_project_for_user


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def _effective_status(review: ClientReview) -> str:
    if review.is_revoked or review.status == "revoked":
        return "revoked"
    if review.status == "submitted":
        return "submitted"
    if review.status == "published" and review.expires_at:
        if _as_utc(review.expires_at) <= _utcnow():
            return "expired"
    return review.status


def _compute_counts(decisions: list[ClientReviewDecision]) -> ReviewCounts:
    return ReviewCounts(
        total=len(decisions),
        important=sum(1 for d in decisions if d.category == "important_decision"),
        recommended_defaults=sum(1 for d in decisions if d.category == "recommended_default"),
        optional_preferences=sum(1 for d in decisions if d.category == "optional_preference"),
        answered=sum(
            1 for d in decisions if d.response is not None and d.response.response_type in {"accepted", "changed"}
        ),
        deferred=sum(
            1 for d in decisions if d.response is not None and d.response.response_type == "deferred"
        ),
    )


def _record_audit(
    db: Session,
    review_id: int,
    action: str,
    actor_type: str,
    metadata: dict | None = None,
) -> None:
    db.add(
        ClientReviewAudit(
            review_id=review_id,
            action=action,
            actor_type=actor_type,
            metadata_json=metadata,
        )
    )


def _serialize_decision(d: ClientReviewDecision) -> ReviewDecisionOut:
    return ReviewDecisionOut(
        id=d.id,
        public_key=d.public_key,
        category=d.category,
        question=d.question,
        plain_explanation=d.plain_explanation,
        why_it_matters=d.why_it_matters,
        options=d.options_json or [],
        recommended_option=d.recommended_option,
        recommendation_explanation=d.recommendation_explanation,
        source_type=d.source_type,
        source_id=d.source_id,
        is_freelancer_edited=d.is_freelancer_edited,
        priority=d.priority,
        is_required=d.is_required,
        display_order=d.display_order,
        response=ReviewResponseOut.model_validate(d.response) if d.response else None,
    )


def _serialize_summary(review: ClientReview) -> ClientReviewSummaryOut:
    return ClientReviewSummaryOut(
        id=review.id,
        project_id=review.project_id,
        review_version=review.review_version,
        title=review.title,
        status=_effective_status(review),
        is_revoked=review.is_revoked,
        expires_at=review.expires_at,
        published_at=review.published_at,
        submitted_at=review.submitted_at,
        counts=_compute_counts(review.decisions),
        created_at=review.created_at,
        updated_at=review.updated_at,
    )


def _serialize_detail(review: ClientReview) -> ClientReviewDetailOut:
    summary = _serialize_summary(review)
    return ClientReviewDetailOut(
        **summary.model_dump(),
        intro_message=review.intro_message,
        decisions=[_serialize_decision(d) for d in review.decisions],
        audit_events=[ReviewAuditOut.model_validate(a) for a in review.audit_events[:40]],
    )


def _load_review(db: Session, review_id: int) -> ClientReview | None:
    return db.scalars(
        select(ClientReview)
        .options(
            joinedload(ClientReview.project),
            joinedload(ClientReview.decisions).joinedload(ClientReviewDecision.response),
            joinedload(ClientReview.audit_events),
        )
        .where(ClientReview.id == review_id)
    ).unique().first()


def _get_review_for_user(db: Session, user_id: int, project_id: int, review_id: int) -> ClientReview:
    get_project_for_user(db, user_id, project_id)
    review = _load_review(db, review_id)
    if not review or review.project_id != project_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Client review not found.")
    return review


def _plain_options_for_context(text: str) -> tuple[list[str], str | None, str | None]:
    low = text.lower()
    if "payment" in low and ("provider" in low or "gateway" in low):
        return (
            ["Stripe", "Razorpay", "PayPal", "Decide later together"],
            None,
            None,
        )
    if "payment" in low or "pay online" in low:
        return (
            ["Yes, accept online payments", "No, pay offline / invoice later"],
            None,
            None,
        )
    if "sms" in low or "email" in low or "reminder" in low or "notification" in low:
        return (
            ["Email only", "Email + SMS reminders", "Decide later"],
            "Email only",
            "Suggested starting default because email has no per-message provider fee.",
        )
    if "login" in low or "account" in low or "register" in low or "auth" in low:
        return (
            ["Email & password accounts", "Guest access (no login needed)", "Invite-only accounts"],
            None,
            None,
        )
    if "deadline" in low or "delivery" in low or "quickly" in low or "timeline" in low:
        return (
            ["Specific target date (share below)", "Flexible / quality first", "Split into Phase 1 & Phase 2"],
            None,
            None,
        )
    if "hosting" in low or "server" in low or "domain" in low:
        return (
            ["I already have hosting/domain", "Please help set up hosting", "Decide later"],
            None,
            None,
        )
    if "content" in low or "image" in low or "copy" in low or "text" in low:
        return (
            ["I will provide text & images", "Need help creating content", "Start with placeholders"],
            None,
            None,
        )
    if "admin" in low:
        return (
            ["Basic view & edit panel", "Full management panel (list details below)", "Skip admin for Phase 1"],
            None,
            None,
        )
    if "modern" in low or "style" in low or "design" in low or "visual" in low:
        return (
            ["Clean & minimal", "Bold & expressive", "I have reference websites to share"],
            None,
            None,
        )
    return (["Yes, include", "No, skip for now", "Let's discuss"], None, None)


def _answered_source_keys(db: Session, project_id: int) -> set[str]:
    """Never ask clients a question they already answered (accepted or changed) in a submitted review."""
    rows = db.scalars(
        select(ClientReviewDecision.source_key)
        .join(ClientReview, ClientReviewDecision.review_id == ClientReview.id)
        .join(ClientReviewResponse, ClientReviewResponse.decision_id == ClientReviewDecision.id)
        .where(
            ClientReview.project_id == project_id,
            ClientReview.status == "submitted",
            ClientReviewDecision.source_key.is_not(None),
            ClientReviewResponse.response_type.in_(["accepted", "changed"]),
        )
    ).all()
    return set(rows)


def _collect_grounded_candidates(
    analysis: RequirementAnalysis | None,
    scope_items: list[ScopeItem],
    blueprint: ProjectBlueprint | None,
    skip_keys: set[str],
) -> list[dict]:
    """
    Deterministically builds plain-language decision candidates strictly grounded
    in existing project records. Never invents arbitrary questions.
    """
    candidates: list[dict] = []
    seen: set[str] = set(skip_keys)

    def add_candidate(item: dict) -> None:
        key = item["source_key"]
        if key in seen:
            return
        seen.add(key)
        candidates.append(item)

    if analysis:
        # 1. Important decisions from Requirement Intelligence
        for dec in analysis.important_decisions:
            if dec.status == "resolved":
                continue
            opts, rec, rec_exp = _plain_options_for_context(f"{dec.title} {dec.description}")
            add_candidate(
                {
                    "source_type": "important_decision",
                    "source_id": dec.id,
                    "source_key": f"dec-{dec.id}",
                    "category": "important_decision",
                    "priority": dec.priority if dec.priority in {"critical", "important", "optional"} else "critical",
                    "is_required": True,
                    "question": dec.title if dec.title.endswith("?") else f"Decision needed: {dec.title}?",
                    "plain_explanation": dec.description,
                    "why_it_matters": dec.reason,
                    "options": opts,
                    "recommended_option": rec,
                    "recommendation_explanation": rec_exp,
                }
            )

        # 2. Missing information prioritized into Important vs Optional
        for mis in analysis.missing_information:
            if mis.status == "answered":
                continue
            opts, rec, rec_exp = _plain_options_for_context(
                f"{mis.title} {mis.suggested_question}"
            )
            if mis.priority == "optional":
                cat = "optional_preference"
                is_req = False
            elif rec:
                cat = "recommended_default"
                is_req = False
            else:
                cat = "important_decision"
                is_req = mis.priority == "critical"

            add_candidate(
                {
                    "source_type": "missing_info",
                    "source_id": mis.id,
                    "source_key": f"mis-{mis.id}",
                    "category": cat,
                    "priority": mis.priority if mis.priority in {"critical", "important", "optional"} else "important",
                    "is_required": is_req,
                    "question": mis.suggested_question,
                    "plain_explanation": mis.description,
                    "why_it_matters": f"Helps clarify {mis.category.lower()} before finalizing the project brief.",
                    "options": opts,
                    "recommended_option": rec,
                    "recommendation_explanation": rec_exp,
                }
            )

        # 3. Open ambiguities (only unresolved vague expressions)
        for amb in analysis.ambiguities:
            if amb.status != "open":
                continue
            opts, rec, rec_exp = _plain_options_for_context(
                f"{amb.original_phrase} {amb.clarification_needed}"
            )
            add_candidate(
                {
                    "source_type": "ambiguity",
                    "source_id": amb.id,
                    "source_key": f"amb-{amb.id}",
                    "category": "optional_preference" if amb.priority == "optional" else "important_decision",
                    "priority": amb.priority if amb.priority in {"critical", "important", "optional"} else "important",
                    "is_required": amb.priority == "critical",
                    "question": amb.clarification_needed,
                    "plain_explanation": f'In your request, "{amb.original_phrase}" can mean different things. {amb.explanation}',
                    "why_it_matters": "Ensures we build exactly what you pictured without guesswork.",
                    "options": opts,
                    "recommended_option": rec,
                    "recommendation_explanation": rec_exp,
                }
            )

    # 4. Proposed assumptions needing client confirmation (Recommended Defaults)
    for item in scope_items:
        if item.boundary == "proposed_assumption" and item.status != "rejected":
            add_candidate(
                {
                    "source_type": "scope_item",
                    "source_id": item.id,
                    "source_key": f"scope-{item.id}",
                    "category": "recommended_default",
                    "priority": "important",
                    "is_required": False,
                    "question": f"Does this proposed approach work for you: {item.title}?",
                    "plain_explanation": item.description,
                    "why_it_matters": "This is a working suggestion — accepting or adjusting it keeps scope aligned before the brief is finalized.",
                    "options": ["Looks good, keep this default", "I want a different approach"],
                    "recommended_option": "Looks good, keep this default",
                    "recommendation_explanation": "Suggested default to keep the initial project simple and predictable.",
                }
            )
        elif item.status == "needs_clarification" and item.boundary != "proposed_assumption":
            add_candidate(
                {
                    "source_type": "scope_item",
                    "source_id": item.id,
                    "source_key": f"scope-{item.id}",
                    "category": "important_decision",
                    "priority": "important",
                    "is_required": True,
                    "question": f"Please clarify: {item.title}",
                    "plain_explanation": item.description,
                    "why_it_matters": "Flagged during scope review as needing client input.",
                    "options": ["Include as described", "Adjust details (comment below)", "Exclude from Phase 1"],
                    "recommended_option": None,
                    "recommendation_explanation": None,
                }
            )

    # 5. Unresolved proposed roles from Project Blueprint (only non-explicit optional roles)
    if blueprint:
        for role in (blueprint.roles_json or []):
            if role.get("origin") == "proposed" and role.get("name"):
                rkey = f"bprole-{blueprint.project_id}-{role['name'].lower().replace(' ', '-')}"
                add_candidate(
                    {
                        "source_type": "blueprint_screen",
                        "source_id": blueprint.id,
                        "source_key": rkey,
                        "category": "optional_preference",
                        "priority": "optional",
                        "is_required": False,
                        "question": f"Do you need access for '{role['name']}' in the first version?",
                        "plain_explanation": role.get("description") or "Proposed user role derived from project structure.",
                        "why_it_matters": "Helps confirm who should be able to view or use the application.",
                        "options": ["Yes, include this role", "No, not needed right now"],
                        "recommended_option": None,
                        "recommendation_explanation": None,
                    }
                )

    return candidates


def _order_key(cat: str) -> int:
    return {
        "important_decision": 1,
        "recommended_default": 2,
        "optional_preference": 3,
    }.get(cat, 4)


def generate_client_review(
    db: Session,
    user_id: int,
    project_id: int,
    payload: GenerateReviewRequest,
) -> ClientReviewDetailOut:
    project = get_project_for_user(db, user_id, project_id)

    analysis = db.scalars(
        select(RequirementAnalysis)
        .options(
            joinedload(RequirementAnalysis.requirements),
            joinedload(RequirementAnalysis.ambiguities),
            joinedload(RequirementAnalysis.missing_information),
            joinedload(RequirementAnalysis.important_decisions),
        )
        .where(RequirementAnalysis.project_id == project.id)
        .order_by(desc(RequirementAnalysis.analysis_version))
    ).unique().first()

    scope_items = list(
        db.scalars(select(ScopeItem).where(ScopeItem.project_id == project.id)).all()
    )
    blueprint = db.scalar(
        select(ProjectBlueprint)
        .where(ProjectBlueprint.project_id == project.id)
        .order_by(desc(ProjectBlueprint.version))
    )

    answered_keys = _answered_source_keys(db, project.id)

    # Reuse existing draft review if present so regenerating doesn't spawn duplicates
    draft = db.scalars(
        select(ClientReview)
        .options(joinedload(ClientReview.decisions))
        .where(ClientReview.project_id == project.id, ClientReview.status == "draft")
        .order_by(desc(ClientReview.review_version))
    ).unique().first()

    if draft:
        existing_keys = {d.source_key for d in draft.decisions if d.source_key}
        candidates = _collect_grounded_candidates(
            analysis, scope_items, blueprint, answered_keys | existing_keys
        )
        review = draft
        next_order = max((d.display_order for d in draft.decisions), default=0) + 1
    else:
        max_ver = db.scalar(
            select(func.max(ClientReview.review_version)).where(
                ClientReview.project_id == project.id
            )
        )
        review = ClientReview(
            project_id=project.id,
            analysis_id=analysis.id if analysis else None,
            blueprint_id=blueprint.id if blueprint else None,
            created_by_user_id=user_id,
            review_version=(max_ver or 0) + 1,
            title=(payload.title or f"{project.project_name} — Review Decisions").strip()[:200],
            intro_message=(
                payload.intro_message
                or "Please review the quick questions below so we can confirm the project direction. No technical knowledge is needed — you can save progress or defer anything you are unsure about."
            ).strip(),
            status="draft",
        )
        db.add(review)
        db.flush()
        candidates = _collect_grounded_candidates(analysis, scope_items, blueprint, answered_keys)
        next_order = 1

    candidates.sort(key=lambda c: _order_key(c["category"]))
    added = 0
    for c in candidates:
        db.add(
            ClientReviewDecision(
                review_id=review.id,
                public_key=str(uuid.uuid4()),
                category=c["category"],
                question=c["question"],
                plain_explanation=c["plain_explanation"],
                why_it_matters=c["why_it_matters"],
                options_json=c["options"],
                recommended_option=c["recommended_option"],
                recommendation_explanation=c["recommendation_explanation"],
                source_type=c["source_type"],
                source_id=c["source_id"],
                source_key=c["source_key"],
                is_freelancer_edited=False,
                priority=c["priority"],
                is_required=c["is_required"],
                display_order=next_order,
            )
        )
        next_order += 1
        added += 1

    _record_audit(
        db,
        review.id,
        "generated",
        "freelancer",
        {"decisions_added": added, "reused_draft": draft is not None},
    )
    db.commit()
    return _serialize_detail(_load_review(db, review.id))


def list_client_reviews(
    db: Session, user_id: int, project_id: int
) -> list[ClientReviewSummaryOut]:
    get_project_for_user(db, user_id, project_id)
    rows = list(
        db.scalars(
            select(ClientReview)
            .options(
                joinedload(ClientReview.decisions).joinedload(ClientReviewDecision.response)
            )
            .where(ClientReview.project_id == project_id)
            .order_by(desc(ClientReview.review_version))
        ).unique().all()
    )
    return [_serialize_summary(r) for r in rows]


def get_client_review_detail(
    db: Session, user_id: int, project_id: int, review_id: int
) -> ClientReviewDetailOut:
    return _serialize_detail(_get_review_for_user(db, user_id, project_id, review_id))


def update_client_review(
    db: Session,
    user_id: int,
    project_id: int,
    review_id: int,
    payload: ClientReviewUpdateRequest,
) -> ClientReviewDetailOut:
    review = _get_review_for_user(db, user_id, project_id, review_id)
    if _effective_status(review) == "submitted":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Submitted reviews cannot be modified. Generate a new review version instead.",
        )

    if payload.title is not None:
        review.title = payload.title.strip()
    if payload.intro_message is not None:
        review.intro_message = payload.intro_message.strip()

    removed = 0
    if payload.remove_decision_ids:
        id_set = set(payload.remove_decision_ids)
        for d in list(review.decisions):
            if d.id in id_set:
                db.delete(d)
                removed += 1

    edited = 0
    if payload.decisions:
        by_id = {d.id: d for d in review.decisions}
        for upd in payload.decisions:
            target = by_id.get(upd.id)
            if not target:
                continue
            fields = upd.model_dump(exclude_unset=True, exclude={"id"})
            if not fields:
                continue
            for field, val in fields.items():
                if field == "options":
                    target.options_json = val
                else:
                    setattr(target, field, val)
            target.is_freelancer_edited = True
            edited += 1

    _record_audit(db, review.id, "edited", "freelancer", {"edited": edited, "removed": removed})
    db.commit()
    return _serialize_detail(_load_review(db, review.id))


def _issue_new_link(db: Session, review: ClientReview, expires_in_days: int) -> ClientReviewShareOut:
    raw_token = secrets.token_urlsafe(32)
    review.token_hash = hash_token(raw_token)
    review.expires_at = _utcnow() + timedelta(days=expires_in_days)
    review.is_revoked = False
    review.status = "published"
    if not review.published_at:
        review.published_at = _utcnow()
    db.commit()
    return ClientReviewShareOut(
        review_id=review.id,
        status="published",
        token=raw_token,
        share_path=f"/client-review/{raw_token}",
        expires_at=review.expires_at,
    )


def publish_client_review(
    db: Session, user_id: int, project_id: int, review_id: int, expires_in_days: int
) -> ClientReviewShareOut:
    review = _get_review_for_user(db, user_id, project_id, review_id)
    if _effective_status(review) == "submitted":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Review has already been submitted.",
        )
    if not review.decisions:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Cannot publish a review with zero decisions.",
        )
    share = _issue_new_link(db, review, expires_in_days)
    _record_audit(db, review.id, "published", "freelancer", {"expires_in_days": expires_in_days})
    db.commit()
    return share


def regenerate_client_review_link(
    db: Session, user_id: int, project_id: int, review_id: int, expires_in_days: int
) -> ClientReviewShareOut:
    review = _get_review_for_user(db, user_id, project_id, review_id)
    if _effective_status(review) == "submitted":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Submitted reviews cannot receive a new editable link.",
        )
    share = _issue_new_link(db, review, expires_in_days)
    _record_audit(db, review.id, "link_regenerated", "freelancer", {"expires_in_days": expires_in_days})
    db.commit()
    return share


def revoke_client_review(
    db: Session, user_id: int, project_id: int, review_id: int
) -> ClientReviewDetailOut:
    review = _get_review_for_user(db, user_id, project_id, review_id)
    review.is_revoked = True
    review.token_hash = None
    if review.status != "submitted":
        review.status = "revoked"
    _record_audit(db, review.id, "revoked", "freelancer")
    db.commit()
    return _serialize_detail(_load_review(db, review.id))


# === PUBLIC TOKEN-AUTHORIZED CLIENT ENDPOINTS ===

def _resolve_public_review(db: Session, raw_token: str) -> ClientReview:
    if not raw_token or len(raw_token) < 16:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This review link is invalid.")

    t_hash = hash_token(raw_token)
    review = db.scalars(
        select(ClientReview)
        .options(
            joinedload(ClientReview.project),
            joinedload(ClientReview.decisions).joinedload(ClientReviewDecision.response),
        )
        .where(ClientReview.token_hash == t_hash)
    ).unique().first()

    if not review or review.status == "draft":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This review link is invalid.")

    if review.is_revoked or review.status == "revoked":
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="This review link has been revoked.")

    if review.status != "submitted" and review.expires_at and _as_utc(review.expires_at) <= _utcnow():
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="This review link has expired.")

    return review


def _serialize_public_review(review: ClientReview) -> PublicClientReviewOut:
    public_decisions = [
        PublicDecisionOut(
            public_key=d.public_key,
            category=d.category,
            question=d.question,
            plain_explanation=d.plain_explanation,
            why_it_matters=d.why_it_matters,
            options=d.options_json or [],
            recommended_option=d.recommended_option,
            recommendation_explanation=d.recommendation_explanation,
            is_required=d.is_required,
            display_order=d.display_order,
            response=ReviewResponseOut.model_validate(d.response) if d.response else None,
        )
        for d in review.decisions
    ]
    return PublicClientReviewOut(
        project_name=review.project.project_name,
        title=review.title,
        intro_message=review.intro_message,
        review_version=review.review_version,
        status=_effective_status(review),
        expires_at=review.expires_at,
        submitted_at=review.submitted_at,
        counts=_compute_counts(review.decisions),
        decisions=public_decisions,
    )


def get_public_review(db: Session, raw_token: str) -> PublicClientReviewOut:
    review = _resolve_public_review(db, raw_token)
    return _serialize_public_review(review)


def _upsert_responses(
    db: Session, review: ClientReview, items: list[ClientResponseInputItem]
) -> None:
    by_key = {d.public_key: d for d in review.decisions}
    for item in items:
        decision = by_key.get(item.decision_key)
        if not decision:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="One or more response items do not belong to this review.",
            )
        if item.response_type == "changed" and not (item.selected_option or item.custom_response):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Please pick an option or enter a custom answer when requesting a change.",
            )
        if decision.response:
            decision.response.response_type = item.response_type
            decision.response.selected_option = item.selected_option
            decision.response.custom_response = item.custom_response
            decision.response.client_comment = item.client_comment
            decision.response.responded_at = _utcnow()
        else:
            decision.response = ClientReviewResponse(
                decision_id=decision.id,
                response_type=item.response_type,
                selected_option=item.selected_option,
                custom_response=item.custom_response,
                client_comment=item.client_comment,
                responded_at=_utcnow(),
            )


def save_public_responses(
    db: Session, raw_token: str, items: list[ClientResponseInputItem]
) -> PublicClientReviewOut:
    review = _resolve_public_review(db, raw_token)
    if review.status == "submitted":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This review has already been submitted and cannot be edited.",
        )
    _upsert_responses(db, review, items)
    _record_audit(db, review.id, "draft_saved", "client", {"count": len(items)})
    db.commit()
    return _serialize_public_review(_load_review(db, review.id))


def submit_public_review(
    db: Session, raw_token: str, items: list[ClientResponseInputItem]
) -> SubmitPublicReviewOut:
    review = _resolve_public_review(db, raw_token)
    if review.status == "submitted":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This review has already been submitted.",
        )

    if items:
        _upsert_responses(db, review, items)
        db.flush()

    # Validate required decisions have a response (deferred counts as an explicit valid response)
    missing_required = [
        d.question for d in review.decisions if d.is_required and d.response is None
    ]
    if missing_required:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Please respond to or defer all required decisions ({len(missing_required)} remaining).",
        )

    review.status = "submitted"
    review.submitted_at = _utcnow()
    _record_audit(
        db,
        review.id,
        "submitted",
        "client",
        _compute_counts(review.decisions).model_dump(),
    )
    db.commit()
    fresh = _load_review(db, review.id)
    return SubmitPublicReviewOut(
        status="submitted",
        submitted_at=fresh.submitted_at,
        counts=_compute_counts(fresh.decisions),
        message="Thank you — your review responses have been submitted.",
    )
