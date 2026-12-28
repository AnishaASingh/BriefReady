from copy import deepcopy
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import re
import secrets
import uuid
from fastapi import HTTPException, status
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session, joinedload

from app.core.security import hash_token
from app.models.brief import ProjectBrief, ProjectBriefAudit
from app.models.requirement import RequirementAnalysis
from app.models.scope_change import (
    ScopeChangeAudit,
    ScopeChangeEstimate,
    ScopeChangeImpact,
    ScopeChangeItem,
    ScopeChangeRequest,
)
from app.models.understanding import ProjectBlueprint, ProjectRisk
from app.schemas.scope_change import (
    PublicScopeChangeImpactOut,
    PublicScopeChangeItemOut,
    PublicScopeChangeOut,
    ScopeChangeAuditOut,
    ScopeChangeCreateRequest,
    ScopeChangeDetailOut,
    ScopeChangeEstimateOut,
    ScopeChangeEstimateRequest,
    ScopeChangeImpactOut,
    ScopeChangeItemOut,
    ScopeChangeItemUpdate,
    ScopeChangeShareOut,
    ScopeChangeSummaryOut,
)
from app.services.project_service import get_project_for_user


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def _record_audit(
    db: Session, change_id: int, action: str, actor_type: str, metadata: dict | None = None
) -> None:
    db.add(
        ScopeChangeAudit(
            change_request_id=change_id,
            action=action,
            actor_type=actor_type,
            metadata_json=metadata,
        )
    )


def _latest_approved_brief(db: Session, project_id: int) -> ProjectBrief | None:
    return db.scalar(
        select(ProjectBrief)
        .where(ProjectBrief.project_id == project_id, ProjectBrief.status == "approved")
        .order_by(desc(ProjectBrief.brief_version))
    )


def _generate_change_code(db: Session) -> str:
    for _ in range(10):
        code = f"SC-{secrets.randbelow(9000) + 1000}"
        exists = db.scalar(
            select(ScopeChangeRequest.id).where(ScopeChangeRequest.change_code == code)
        )
        if not exists:
            return code
    return f"SC-{secrets.token_hex(3).upper()}"


def _load_change(db: Session, change_id: int) -> ScopeChangeRequest | None:
    return db.scalars(
        select(ScopeChangeRequest)
        .options(
            joinedload(ScopeChangeRequest.project),
            joinedload(ScopeChangeRequest.items),
            joinedload(ScopeChangeRequest.impacts),
            joinedload(ScopeChangeRequest.estimate),
            joinedload(ScopeChangeRequest.audit_events),
        )
        .where(ScopeChangeRequest.id == change_id)
        .execution_options(populate_existing=True)
    ).unique().first()


def _get_change_for_user(
    db: Session, user_id: int, project_id: int, change_id: int
) -> ScopeChangeRequest:
    get_project_for_user(db, user_id, project_id)
    change = _load_change(db, change_id)
    if not change or change.project_id != project_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Scope change request not found."
        )
    return change


def _effective_status(change: ScopeChangeRequest) -> str:
    if change.is_revoked or change.status == "revoked":
        return "revoked"
    if change.status == "published" and change.expires_at and _as_utc(change.expires_at) <= _utcnow():
        return "expired"
    return change.status


def _serialize_summary(change: ScopeChangeRequest) -> ScopeChangeSummaryOut:
    est = change.estimate
    return ScopeChangeSummaryOut(
        id=change.id,
        project_id=change.project_id,
        change_code=change.change_code,
        title=change.title,
        status=_effective_status(change),
        baseline_brief_id=change.baseline_brief_id,
        baseline_brief_version=change.baseline_brief_version,
        resulting_brief_id=change.resulting_brief_id,
        item_count=len(change.items),
        total_estimate=est.total_estimate if est else None,
        currency=est.currency if est else None,
        additional_days=est.additional_days if est else None,
        created_at=change.created_at,
        updated_at=change.updated_at,
    )


def _serialize_detail(change: ScopeChangeRequest) -> ScopeChangeDetailOut:
    return ScopeChangeDetailOut(
        **_serialize_summary(change).model_dump(),
        original_request=change.original_request,
        linked_review_response_id=change.linked_review_response_id,
        is_revoked=change.is_revoked,
        expires_at=change.expires_at,
        published_at=change.published_at,
        decided_at=change.decided_at,
        client_approver_name=change.client_approver_name,
        client_decision_note=change.client_decision_note,
        items=[ScopeChangeItemOut.model_validate(i) for i in change.items],
        impacts=[ScopeChangeImpactOut.model_validate(im) for im in change.impacts],
        estimate=ScopeChangeEstimateOut.model_validate(change.estimate) if change.estimate else None,
        audit_events=[ScopeChangeAuditOut.model_validate(a) for a in change.audit_events[:50]],
    )


# === CRUD & INTAKE ===

def create_scope_change(
    db: Session, user_id: int, project_id: int, payload: ScopeChangeCreateRequest
) -> ScopeChangeDetailOut:
    project = get_project_for_user(db, user_id, project_id)
    baseline = _latest_approved_brief(db, project.id)

    change = ScopeChangeRequest(
        project_id=project.id,
        baseline_brief_id=baseline.id if baseline else None,
        baseline_brief_version=baseline.brief_version if baseline else None,
        linked_review_response_id=payload.linked_review_response_id,
        created_by_user_id=user_id,
        change_code=_generate_change_code(db),
        title=payload.title.strip(),
        original_request=payload.original_request.strip(),
        status="draft",
    )
    db.add(change)
    db.flush()
    _record_audit(
        db,
        change.id,
        "created",
        "freelancer",
        {"baseline_version": change.baseline_brief_version},
    )
    db.commit()
    return _serialize_detail(_load_change(db, change.id))


def list_scope_changes(
    db: Session, user_id: int, project_id: int
) -> list[ScopeChangeSummaryOut]:
    get_project_for_user(db, user_id, project_id)
    rows = list(
        db.scalars(
            select(ScopeChangeRequest)
            .options(
                joinedload(ScopeChangeRequest.items),
                joinedload(ScopeChangeRequest.estimate),
            )
            .where(ScopeChangeRequest.project_id == project_id)
            .order_by(desc(ScopeChangeRequest.created_at), desc(ScopeChangeRequest.id))
        ).unique().all()
    )
    return [_serialize_summary(r) for r in rows]


def get_scope_change_detail(
    db: Session, user_id: int, project_id: int, change_id: int
) -> ScopeChangeDetailOut:
    return _serialize_detail(_get_change_for_user(db, user_id, project_id, change_id))


# === DETERMINISTIC CHANGE DETECTION & IMPACT ANALYSIS ===

def _split_clauses(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+|\n+|;\s*", text.strip())
    return [p.strip() for p in parts if len(p.strip()) >= 8]


def _classify_clause(clause: str, confirmed_reqs: list[dict]) -> tuple[str, str | None, str, str]:
    low = clause.lower()
    # Check for clarification wording first (never mislabel clarification as added scope)
    if any(p in low for p in ("to clarify", "what i meant", "just to confirm", "meaning", "for example")):
        return (
            "clarification",
            None,
            "Clause appears to clarify existing expectations rather than requesting new functionality.",
            "Deterministic heuristic — verify whether this alters scope.",
        )

    # Check for removal wording
    if any(p in low for p in ("remove ", "drop ", "don't need", "do not need", "skip ", "exclude ", "cancel ")):
        matched = _find_matching_req(low, confirmed_reqs)
        return (
            "removed",
            matched["title"] if matched else None,
            "Client phrasing requests removing or excluding functionality.",
            "Matched removal phrasing against approved baseline." if matched else "Removal target not matched automatically — freelancer review needed.",
        )

    # Check for modification wording or overlap with existing requirement
    matched = _find_matching_req(low, confirmed_reqs)
    if any(p in low for p in ("change ", "update ", "replace ", "instead of", "modify ", "switch ")) and matched:
        return (
            "modified",
            matched["title"],
            f"Requests a modification affecting baseline requirement '{matched['title']}'.",
            "Matched baseline wording + modification indicator.",
        )

    # Check for explicit addition wording
    if any(p in low for p in ("also add", "add ", "include ", "we also want", "can we have", "could we also", "new feature", "support ")):
        if matched and not any(w in low for w in ("sms", "whatsapp", "export", "analytics", "report", "coupon", "multi")):
            return (
                "modified",
                matched["title"],
                f"Extends existing baseline item '{matched['title']}'.",
                "Overlaps with existing approved requirement.",
            )
        return (
            "added",
            None,
            "Client requests functionality not present in the approved brief baseline.",
            "Addition phrasing detected without an exact match in confirmed baseline requirements.",
        )

    return (
        "unclear",
        matched["title"] if matched else None,
        "Insufficient signal to safely classify automatically — human review required.",
        "Ambiguous wording; never auto-promoted to added scope.",
    )


def _find_matching_req(text_low: str, confirmed_reqs: list[dict]) -> dict | None:
    best = None
    best_hits = 0
    for req in confirmed_reqs:
        words = [w for w in re.findall(r"[a-z]{4,}", req.get("title", "").lower())]
        hits = sum(1 for w in words if w in text_low)
        if hits > best_hits:
            best_hits = hits
            best = req
    return best if best_hits >= 1 else None


def _build_impacts(
    change_item: ScopeChangeItem,
    blueprint: ProjectBlueprint | None,
    risks: list[ProjectRisk],
) -> list[dict]:
    low = change_item.requested_requirement.lower()
    impacts: list[dict] = []

    if change_item.final_classification in {"clarification", "unclear"}:
        return impacts

    impacts.append(
        {
            "area": "functionality",
            "linked_entity": change_item.original_requirement or change_item.requested_requirement[:120],
            "explanation": f"Change classified as '{change_item.final_classification}' affects deliverable functional scope.",
            "severity": "medium",
        }
    )

    if any(k in low for k in ("payment", "stripe", "razorpay", "sms", "whatsapp", "email", "api", "webhook")):
        impacts.append(
            {
                "area": "integrations",
                "linked_entity": "External provider integration",
                "explanation": "Introduces or changes third-party integration credentials, setup, and error handling.",
                "severity": "high",
            }
        )
        impacts.append(
            {
                "area": "security",
                "linked_entity": "Integration & data handling",
                "explanation": "Requires secure handling of provider keys, opt-in consent, or webhook verification.",
                "severity": "medium",
            }
        )

    if any(k in low for k in ("admin", "role", "permission", "staff", "manager", "login", "auth")):
        impacts.append(
            {
                "area": "roles_permissions",
                "linked_entity": "Access control & user roles",
                "explanation": "Changes who can view or perform operations across protected screens.",
                "severity": "high",
            }
        )

    if any(k in low for k in ("store", "save", "history", "database", "export", "report", "track", "reminder")):
        impacts.append(
            {
                "area": "backend_database",
                "linked_entity": "MySQL schema & API endpoints",
                "explanation": "Likely requires new or updated database columns/tables and FastAPI endpoints.",
                "severity": "medium",
            }
        )

    if blueprint and blueprint.screens_json:
        for scr in blueprint.screens_json:
            name_words = [w for w in re.findall(r"[a-z]{4,}", scr.get("name", "").lower())]
            if any(w in low for w in name_words):
                impacts.append(
                    {
                        "area": "screens",
                        "linked_entity": scr.get("name"),
                        "explanation": f"Requested change directly references proposed screen '{scr.get('name')}'.",
                        "severity": "medium",
                    }
                )
                break

    for rk in risks[:2]:
        if any(w in low for w in re.findall(r"[a-z]{5,}", rk.title.lower())):
            impacts.append(
                {
                    "area": "risks",
                    "linked_entity": rk.title,
                    "explanation": f"Overlaps with tracked project risk (score {rk.priority_score}/125).",
                    "severity": "high" if rk.severity == "critical" else "medium",
                }
            )
            break

    return impacts


def analyze_scope_change(
    db: Session, user_id: int, project_id: int, change_id: int
) -> ScopeChangeDetailOut:
    change = _get_change_for_user(db, user_id, project_id, change_id)
    if change.status in {"approved", "partially_approved", "rejected"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Completed change requests cannot be re-analyzed.",
        )

    baseline = db.get(ProjectBrief, change.baseline_brief_id) if change.baseline_brief_id else None
    confirmed_reqs = (
        (baseline.sections_json or {}).get("scope", {}).get("confirmed_requirements", [])
        if baseline
        else []
    )
    blueprint = db.scalar(
        select(ProjectBlueprint)
        .where(ProjectBlueprint.project_id == project_id)
        .order_by(desc(ProjectBlueprint.version))
    )
    risks = list(
        db.scalars(
            select(ProjectRisk).where(ProjectRisk.project_id == project_id)
        ).all()
    )

    # Clear prior auto-detected draft items only if still unreviewed
    if change.status in {"draft", "analyzed"}:
        for old_imp in list(change.impacts):
            db.delete(old_imp)
        for old_item in list(change.items):
            if old_item.freelancer_decision == "pending":
                db.delete(old_item)
        db.flush()

    clauses = _split_clauses(change.original_request) or [change.original_request.strip()]
    for clause in clauses:
        cls, orig_req, explanation, conf_note = _classify_clause(clause, confirmed_reqs)
        item = ScopeChangeItem(
            change_request_id=change.id,
            public_key=str(uuid.uuid4()),
            original_requirement=orig_req,
            requested_requirement=clause,
            detected_classification=cls,
            final_classification=cls,
            explanation=explanation,
            source_text=clause,
            confidence_note=conf_note,
            linked_brief_section="scope.confirmed_requirements" if orig_req else None,
            freelancer_decision="pending",
            client_item_decision="pending",
        )
        db.add(item)
        db.flush()

        for imp in _build_impacts(item, blueprint, risks):
            db.add(
                ScopeChangeImpact(
                    change_request_id=change.id,
                    change_item_id=item.id,
                    area=imp["area"],
                    linked_entity=imp["linked_entity"],
                    explanation=imp["explanation"],
                    severity=imp["severity"],
                )
            )

    change.status = "analyzed"
    _record_audit(db, change.id, "analyzed", "freelancer", {"items_detected": len(clauses)})
    db.commit()
    db.expire_all()
    return _serialize_detail(_load_change(db, change.id))


# === FREELANCER REVIEW & ESTIMATION ===

def update_change_item(
    db: Session,
    user_id: int,
    project_id: int,
    change_id: int,
    item_id: int,
    payload: ScopeChangeItemUpdate,
) -> ScopeChangeDetailOut:
    change = _get_change_for_user(db, user_id, project_id, change_id)
    if change.status in {"approved", "partially_approved", "rejected"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Finalized changes cannot be edited."
        )
    item = next((i for i in change.items if i.id == item_id), None)
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Change item not found.")

    # Never alter detected_classification — preserve original detection alongside final freelancer decision
    for field, val in payload.model_dump(exclude_unset=True).items():
        if isinstance(val, str):
            val = val.strip()
        setattr(item, field, val)

    _record_audit(
        db,
        change.id,
        "item_reviewed",
        "freelancer",
        {"item_id": item.id, "decision": item.freelancer_decision, "final_class": item.final_classification},
    )
    db.commit()
    return _serialize_detail(_load_change(db, change.id))


def complete_freelancer_review(
    db: Session, user_id: int, project_id: int, change_id: int, note: str | None
) -> ScopeChangeDetailOut:
    change = _get_change_for_user(db, user_id, project_id, change_id)
    if change.status in {"approved", "partially_approved", "rejected"}:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Change already finalized.")
    change.status = "reviewed"
    _record_audit(db, change.id, "freelancer_reviewed", "freelancer", {"note": note})
    db.commit()
    return _serialize_detail(_load_change(db, change.id))


def save_estimate(
    db: Session,
    user_id: int,
    project_id: int,
    change_id: int,
    payload: ScopeChangeEstimateRequest,
) -> ScopeChangeDetailOut:
    change = _get_change_for_user(db, user_id, project_id, change_id)
    if change.status in {"approved", "partially_approved", "rejected"}:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Change already finalized.")

    labour = None
    total = None
    if payload.estimate_type == "no_additional_charge":
        labour = Decimal("0.00")
        total = Decimal("0.00")
    else:
        if payload.additional_hours is not None and payload.hourly_rate is not None:
            labour = (payload.additional_hours * payload.hourly_rate).quantize(Decimal("0.01"))
        fixed = payload.fixed_cost or Decimal("0.00")
        if payload.estimate_type == "fixed_cost":
            total = fixed.quantize(Decimal("0.01")) if payload.fixed_cost is not None else None
        elif payload.estimate_type == "time_and_cost":
            total = ((labour or Decimal("0.00")) + fixed).quantize(Decimal("0.01"))
        elif payload.estimate_type == "time_only":
            total = labour

    currency = payload.currency.upper() if payload.currency else None
    if change.estimate:
        est = change.estimate
        est.estimate_type = payload.estimate_type
        est.currency = currency
        est.additional_hours = payload.additional_hours
        est.hourly_rate = payload.hourly_rate
        est.fixed_cost = payload.fixed_cost
        est.labour_estimate = labour
        est.total_estimate = total
        est.additional_days = payload.additional_days
        est.assumptions_note = payload.assumptions_note.strip() if payload.assumptions_note else None
    else:
        change.estimate = ScopeChangeEstimate(
            change_request_id=change.id,
            estimate_type=payload.estimate_type,
            currency=currency,
            additional_hours=payload.additional_hours,
            hourly_rate=payload.hourly_rate,
            fixed_cost=payload.fixed_cost,
            labour_estimate=labour,
            total_estimate=total,
            additional_days=payload.additional_days,
            assumptions_note=payload.assumptions_note.strip() if payload.assumptions_note else None,
        )

    change.status = "estimated"
    _record_audit(
        db,
        change.id,
        "estimated",
        "freelancer",
        {
            "estimate_type": payload.estimate_type,
            "total_estimate": str(total) if total is not None else None,
            "additional_days": payload.additional_days,
        },
    )
    db.commit()
    return _serialize_detail(_load_change(db, change.id))


# === PUBLISH, REVOKE & PUBLIC CLIENT APPROVAL ===

def publish_scope_change(
    db: Session, user_id: int, project_id: int, change_id: int, expires_in_days: int
) -> ScopeChangeShareOut:
    change = _get_change_for_user(db, user_id, project_id, change_id)
    if change.status in {"approved", "partially_approved"}:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Change is already approved.")
    if not change.items:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Analyze or add change items before publishing for client approval.",
        )

    raw_token = secrets.token_urlsafe(32)
    change.token_hash = hash_token(raw_token)
    change.expires_at = _utcnow() + timedelta(days=expires_in_days)
    change.is_revoked = False
    change.status = "published"
    if not change.published_at:
        change.published_at = _utcnow()
    _record_audit(db, change.id, "published", "freelancer", {"expires_in_days": expires_in_days})
    db.commit()
    return ScopeChangeShareOut(
        change_id=change.id,
        status="published",
        token=raw_token,
        share_path=f"/scope-change-review/{raw_token}",
        expires_at=change.expires_at,
    )


def revoke_scope_change(
    db: Session, user_id: int, project_id: int, change_id: int
) -> ScopeChangeDetailOut:
    change = _get_change_for_user(db, user_id, project_id, change_id)
    change.is_revoked = True
    change.token_hash = None
    if change.status not in {"approved", "partially_approved", "rejected"}:
        change.status = "revoked"
    _record_audit(db, change.id, "revoked", "freelancer")
    db.commit()
    return _serialize_detail(_load_change(db, change.id))


def _resolve_public_change(db: Session, raw_token: str) -> ScopeChangeRequest:
    if not raw_token or len(raw_token) < 16:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This link is invalid.")
    change = db.scalars(
        select(ScopeChangeRequest)
        .options(
            joinedload(ScopeChangeRequest.project),
            joinedload(ScopeChangeRequest.items),
            joinedload(ScopeChangeRequest.impacts),
            joinedload(ScopeChangeRequest.estimate),
        )
        .where(ScopeChangeRequest.token_hash == hash_token(raw_token))
    ).unique().first()
    if not change or change.status == "draft":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This link is invalid.")
    if change.is_revoked or change.status == "revoked":
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="This link has been revoked.")
    if change.status not in {"approved", "partially_approved", "rejected"} and change.expires_at and _as_utc(change.expires_at) <= _utcnow():
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="This link has expired.")
    return change


def _serialize_public_change(change: ScopeChangeRequest) -> PublicScopeChangeOut:
    visible_items = [
        i for i in change.items if i.freelancer_decision not in {"rejected", "no_scope_impact"}
    ] or change.items
    return PublicScopeChangeOut(
        project_name=change.project.project_name,
        change_code=change.change_code,
        title=change.title,
        baseline_brief_version=change.baseline_brief_version,
        original_request=change.original_request,
        status=_effective_status(change),
        expires_at=change.expires_at,
        decided_at=change.decided_at,
        client_approver_name=change.client_approver_name,
        client_decision_note=change.client_decision_note,
        items=[
            PublicScopeChangeItemOut(
                public_key=i.public_key,
                original_requirement=i.original_requirement,
                requested_requirement=i.requested_requirement,
                classification=i.final_classification,
                explanation=i.explanation,
                linked_brief_section=i.linked_brief_section,
                client_item_decision=i.client_item_decision,
            )
            for i in visible_items
        ],
        impacts=[
            PublicScopeChangeImpactOut(
                area=im.area,
                linked_entity=im.linked_entity,
                explanation=im.explanation,
                severity=im.severity,
            )
            for im in change.impacts
        ],
        estimate=ScopeChangeEstimateOut.model_validate(change.estimate) if change.estimate else None,
    )


def get_public_scope_change(db: Session, raw_token: str) -> PublicScopeChangeOut:
    return _serialize_public_change(_resolve_public_change(db, raw_token))


def _create_updated_brief_version(
    db: Session,
    change: ScopeChangeRequest,
    approved_items: list[ScopeChangeItem],
    approver_name: str,
) -> ProjectBrief | None:
    """
    Integrates directly with ProjectBrief versioning.
    Preserves the original approved baseline untouched (marking it superseded)
    and creates a new approved version containing ONLY individually approved changes.
    """
    baseline = db.get(ProjectBrief, change.baseline_brief_id) if change.baseline_brief_id else None
    if not baseline:
        return None

    sections = deepcopy(baseline.sections_json or {})
    scope = sections.setdefault("scope", {})
    confirmed = scope.setdefault("confirmed_requirements", [])
    excluded = scope.setdefault("explicitly_excluded", [])

    for item in approved_items:
        if item.final_classification == "removed":
            excluded.append(
                {
                    "title": item.original_requirement or item.requested_requirement,
                    "description": f"Removed via approved change {change.change_code}.",
                    "source_phrase": item.source_text,
                }
            )
        elif item.final_classification in {"added", "modified"}:
            confirmed.append(
                {
                    "title": f"[{change.change_code}] {item.requested_requirement[:120]}",
                    "description": item.explanation,
                    "source_phrase": item.source_text,
                }
            )

    history = sections.setdefault("change_history", [])
    history.append(
        {
            "change_code": change.change_code,
            "baseline_version": baseline.brief_version,
            "approved_item_count": len(approved_items),
            "approver_name": approver_name,
            "approved_at": _utcnow().isoformat(),
        }
    )

    max_ver = db.scalar(
        select(func.max(ProjectBrief.brief_version)).where(
            ProjectBrief.project_id == change.project_id
        )
    )
    new_brief = ProjectBrief(
        project_id=change.project_id,
        analysis_id=baseline.analysis_id,
        blueprint_id=baseline.blueprint_id,
        review_id=baseline.review_id,
        created_by_user_id=change.created_by_user_id,
        brief_version=(max_ver or 0) + 1,
        title=f"{change.project.project_name} — Approved Brief v{(max_ver or 0) + 1}",
        status="approved",
        sections_json=sections,
        approver_name=approver_name,
        approval_note=f"Updated from v{baseline.brief_version} via scope change {change.change_code}.",
        approved_at=_utcnow(),
    )
    db.add(new_brief)
    db.flush()

    baseline.status = "superseded"
    db.add(
        ProjectBriefAudit(
            brief_id=baseline.id,
            action="superseded",
            actor_type="client",
            metadata_json={"superseded_by_change": change.change_code, "new_version": new_brief.brief_version},
        )
    )
    db.add(
        ProjectBriefAudit(
            brief_id=new_brief.id,
            action="approved",
            actor_type="client",
            metadata_json={"from_change": change.change_code, "approver_name": approver_name},
        )
    )
    return new_brief


def approve_public_scope_change(
    db: Session,
    raw_token: str,
    approver_name: str,
    note: str | None,
    approved_item_keys: list[str] | None,
) -> PublicScopeChangeOut:
    change = _resolve_public_change(db, raw_token)
    if change.status in {"approved", "partially_approved", "rejected"}:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This change request has already been decided.")

    presented = [i for i in change.items if i.freelancer_decision not in {"rejected", "no_scope_impact"}] or change.items
    key_set = set(approved_item_keys) if approved_item_keys is not None else {i.public_key for i in presented}

    approved_items: list[ScopeChangeItem] = []
    for item in presented:
        if item.public_key in key_set:
            item.client_item_decision = "approved"
            approved_items.append(item)
        else:
            item.client_item_decision = "rejected"

    if not approved_items:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Select at least one change item to approve, or use Reject.",
        )

    is_partial = len(approved_items) < len(presented)
    change.status = "partially_approved" if is_partial else "approved"
    change.client_approver_name = approver_name.strip()
    change.client_decision_note = note.strip() if note else None
    change.decided_at = _utcnow()

    new_brief = _create_updated_brief_version(db, change, approved_items, change.client_approver_name)
    if new_brief:
        change.resulting_brief_id = new_brief.id

    _record_audit(
        db,
        change.id,
        change.status,
        "client",
        {
            "approved_count": len(approved_items),
            "presented_count": len(presented),
            "resulting_brief_id": change.resulting_brief_id,
        },
    )
    db.commit()
    return _serialize_public_change(_load_change(db, change.id))


def reject_public_scope_change(db: Session, raw_token: str, reason: str) -> PublicScopeChangeOut:
    change = _resolve_public_change(db, raw_token)
    if change.status in {"approved", "partially_approved", "rejected"}:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This change request has already been decided.")
    for item in change.items:
        # Preserve items excluded internally by freelancer; only mark presented items rejected
        if item.freelancer_decision not in {"rejected", "no_scope_impact"}:
            item.client_item_decision = "rejected"
    change.status = "rejected"
    change.client_decision_note = reason.strip()
    change.decided_at = _utcnow()
    _record_audit(db, change.id, "rejected", "client", {"reason": reason.strip()[:200]})
    db.commit()
    return _serialize_public_change(_load_change(db, change.id))


def request_clarification_public_scope_change(
    db: Session, raw_token: str, comment: str
) -> PublicScopeChangeOut:
    change = _resolve_public_change(db, raw_token)
    if change.status in {"approved", "partially_approved", "rejected"}:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This change request has already been decided.")
    for item in change.items:
        if item.freelancer_decision not in {"rejected", "no_scope_impact"}:
            item.client_item_decision = "clarification_requested"
    change.status = "clarification_requested"
    change.client_decision_note = comment.strip()
    # Do NOT set decided_at on clarification requests — the change is not finalized yet
    _record_audit(db, change.id, "clarification_requested", "client")
    db.commit()
    return _serialize_public_change(_load_change(db, change.id))
