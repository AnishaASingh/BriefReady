import re
from fastapi import HTTPException, status
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session, joinedload

from app.models.requirement import Requirement, RequirementAnalysis
from app.models.validation import RequirementReview, ScopeAuditHistory, ScopeItem
from app.schemas.validation import (
    EvidenceMapItem,
    EvidenceVerification,
    RequirementReviewCreate,
    RequirementReviewOut,
    ScopeAuditOut,
    ScopeItemCreate,
    ScopeItemOut,
    ScopeItemUpdate,
    ValidationOverviewOut,
    ValidationSummaryCounts,
)
from app.services.project_service import get_project_for_user
from app.services.requirement_service import get_single_requirement


def verify_evidence_phrase(
    source_phrase: str | None,
    original_request: str,
    classification: str,
) -> EvidenceVerification:
    """
    Strictly verifies source_phrase inside original_request using whitespace & case
    normalization, returning exact character offsets inside the unmodified text so the UI
    can highlight verbatim evidence without ever fabricating a match.
    """
    if classification == "missing":
        return EvidenceVerification(
            status="evidence_unavailable",
            matched=False,
            explanation="Missing information has no source phrase in the original client request.",
        )

    if not source_phrase or not source_phrase.strip():
        if classification == "confirmed":
            return EvidenceVerification(
                status="needs_human_review",
                matched=False,
                explanation=(
                    "Confirmed requirement is missing a source phrase — requires human review "
                    "and cannot be treated as evidence-verified."
                ),
            )
        return EvidenceVerification(
            status="evidence_unavailable",
            matched=False,
            explanation="No source phrase was recorded for this requirement.",
        )

    tokens = source_phrase.strip().split()
    pattern = r"\s+".join(re.escape(tok) for tok in tokens)
    match = re.search(pattern, original_request, flags=re.IGNORECASE)

    if match:
        return EvidenceVerification(
            status="evidence_verified",
            matched=True,
            match_start=match.start(),
            match_end=match.end(),
            matched_text=original_request[match.start() : match.end()],
            explanation=(
                "Verbatim phrase located in the original client request "
                "(case & whitespace normalized). Human interpretation review still recommended."
            ),
        )

    return EvidenceVerification(
        status="needs_human_review",
        matched=False,
        explanation=(
            "Source phrase could not be located verbatim in the original client request. "
            "Requires human review."
        ),
    )


def _record_audit(
    db: Session,
    *,
    project_id: int,
    actor_user_id: int,
    entity_type: str,
    entity_id: int,
    action: str,
    summary: str,
) -> None:
    db.add(
        ScopeAuditHistory(
            project_id=project_id,
            actor_user_id=actor_user_id,
            entity_type=entity_type,
            entity_id=entity_id,
            action=action,
            summary=summary,
        )
    )


def _map_review_to_requirement_status(decision: str) -> str:
    return {
        "accepted_by_freelancer": "approved",
        "edited_by_freelancer": "pending_review",
        "rejected_by_freelancer": "rejected",
        "needs_clarification": "needs_clarification",
        "pending_review": "pending_review",
    }.get(decision, "pending_review")


def get_validation_overview(
    db: Session,
    user_id: int,
    project_id: int,
    version: int | None = None,
) -> ValidationOverviewOut:
    project = get_project_for_user(db, user_id, project_id)

    analysis_stmt = (
        select(RequirementAnalysis)
        .options(joinedload(RequirementAnalysis.requirements))
        .where(RequirementAnalysis.project_id == project.id)
    )
    if version is not None:
        analysis_stmt = analysis_stmt.where(RequirementAnalysis.analysis_version == version)
    else:
        analysis_stmt = analysis_stmt.order_by(desc(RequirementAnalysis.analysis_version))
    analysis = db.scalars(analysis_stmt).unique().first()

    # Load all review snapshots for this project keyed by requirement_id (oldest->newest)
    reviews_rows = list(
        db.scalars(
            select(RequirementReview)
            .where(RequirementReview.project_id == project.id)
            .order_by(RequirementReview.created_at.asc(), RequirementReview.id.asc())
        ).all()
    )
    first_review_by_req: dict[int, RequirementReview] = {}
    latest_review_by_req: dict[int, RequirementReview] = {}
    for rv in reviews_rows:
        if rv.requirement_id not in first_review_by_req:
            first_review_by_req[rv.requirement_id] = rv
        latest_review_by_req[rv.requirement_id] = rv

    evidence_map: list[EvidenceMapItem] = []
    awaiting_review = 0
    evidence_issues = 0
    req_confirmed_count = 0
    req_unclear_count = 0

    if analysis:
        for req in analysis.requirements:
            effective_classification = req.classification
            evidence = verify_evidence_phrase(
                req.source_phrase,
                project.original_request,
                effective_classification,
            )

            # Enforce rule: Confirmed without verified evidence must be flagged for review
            if effective_classification == "confirmed" and not evidence.matched:
                evidence_issues += 1
            elif evidence.status == "needs_human_review":
                evidence_issues += 1

            first_rv = first_review_by_req.get(req.id)
            latest_rv = latest_review_by_req.get(req.id)
            latest_decision = latest_rv.review_decision if latest_rv else "pending_review"
            reviewed = latest_rv is not None and latest_decision != "pending_review"

            if not reviewed:
                awaiting_review += 1

            if effective_classification == "confirmed" and evidence.matched:
                req_confirmed_count += 1
            elif effective_classification == "unclear":
                req_unclear_count += 1

            evidence_map.append(
                EvidenceMapItem(
                    requirement_id=req.id,
                    analysis_id=req.analysis_id,
                    title=req.title,
                    description=req.description,
                    category=req.category,
                    classification=effective_classification,
                    source_phrase=req.source_phrase,
                    reason=req.reason,
                    review_status=req.review_status,
                    latest_review_decision=latest_decision,
                    reviewed_by_freelancer=reviewed,
                    evidence=evidence,
                    original_ai_title=first_rv.original_ai_title if first_rv else req.title,
                    original_ai_description=(
                        first_rv.original_ai_description if first_rv else req.description
                    ),
                    original_ai_classification=(
                        first_rv.original_ai_classification if first_rv else req.classification
                    ),
                    original_ai_reason=first_rv.original_ai_reason if first_rv else req.reason,
                    latest_reviewer_note=latest_rv.reviewer_note if latest_rv else None,
                )
            )

    scope_items = list(
        db.scalars(
            select(ScopeItem)
            .where(ScopeItem.project_id == project.id)
            .order_by(desc(ScopeItem.updated_at), desc(ScopeItem.id))
        ).all()
    )

    audit_rows = list(
        db.scalars(
            select(ScopeAuditHistory)
            .where(ScopeAuditHistory.project_id == project.id)
            .order_by(desc(ScopeAuditHistory.created_at), desc(ScopeAuditHistory.id))
            .limit(40)
        ).all()
    )

    summary = ValidationSummaryCounts(
        confirmed_scope=req_confirmed_count
        + sum(1 for i in scope_items if i.boundary == "confirmed_scope"),
        unclear_scope=req_unclear_count
        + sum(1 for i in scope_items if i.boundary == "unclear_scope"),
        proposed_assumptions=sum(1 for i in scope_items if i.boundary == "proposed_assumption"),
        explicitly_excluded=sum(1 for i in scope_items if i.boundary == "explicitly_excluded"),
        awaiting_review=awaiting_review,
        evidence_issues=evidence_issues,
    )

    return ValidationOverviewOut(
        project_id=project.id,
        project_code=project.project_code,
        project_name=project.project_name,
        original_request=project.original_request,
        has_analysis=analysis is not None,
        analysis_id=analysis.id if analysis else None,
        analysis_version=analysis.analysis_version if analysis else None,
        summary=summary,
        evidence_map=evidence_map,
        scope_items=[ScopeItemOut.model_validate(s) for s in scope_items],
        audit_history=[ScopeAuditOut.model_validate(a) for a in audit_rows],
    )


def submit_requirement_review(
    db: Session,
    user_id: int,
    project_id: int,
    requirement_id: int,
    payload: RequirementReviewCreate,
) -> RequirementReviewOut:
    project = get_project_for_user(db, user_id, project_id)
    req = get_single_requirement(db, user_id, project_id, requirement_id)

    evidence = verify_evidence_phrase(req.source_phrase, project.original_request, req.classification)

    # Always snapshot the AI interpretation BEFORE mutating requirement fields
    prior_first = db.scalar(
        select(RequirementReview)
        .where(
            RequirementReview.project_id == project.id,
            RequirementReview.requirement_id == req.id,
        )
        .order_by(RequirementReview.created_at.asc(), RequirementReview.id.asc())
    )

    review = RequirementReview(
        project_id=project.id,
        requirement_id=req.id,
        reviewer_user_id=user_id,
        original_ai_title=prior_first.original_ai_title if prior_first else req.title,
        original_ai_description=(
            prior_first.original_ai_description if prior_first else req.description
        ),
        original_ai_classification=(
            prior_first.original_ai_classification if prior_first else req.classification
        ),
        original_ai_reason=prior_first.original_ai_reason if prior_first else req.reason,
        review_decision=payload.review_decision,
        evidence_status=(
            "reviewed_by_freelancer"
            if payload.review_decision in {"accepted_by_freelancer", "edited_by_freelancer"}
            else evidence.status
        ),
        reviewer_note=payload.reviewer_note.strip() if payload.reviewer_note else None,
    )
    db.add(review)
    db.flush()

    # Apply optional freelancer edits (never touches project.original_request)
    if payload.title is not None:
        req.title = payload.title.strip()
    if payload.description is not None:
        req.description = payload.description.strip()
    if payload.reason is not None:
        req.reason = payload.reason.strip()
    if payload.classification is not None:
        # Enforce evidence guardrail when trying to confirm without verified evidence
        if payload.classification == "confirmed" and not verify_evidence_phrase(
            req.source_phrase, project.original_request, "confirmed"
        ).matched:
            req.classification = "review"
        else:
            req.classification = payload.classification

    req.review_status = _map_review_to_requirement_status(payload.review_decision)

    _record_audit(
        db,
        project_id=project.id,
        actor_user_id=user_id,
        entity_type="requirement_review",
        entity_id=req.id,
        action=payload.review_decision,
        summary=f"Requirement '{req.title}' marked {payload.review_decision.replace('_', ' ')} (freelancer review, not client approval).",
    )
    db.commit()
    db.refresh(review)
    return RequirementReviewOut.model_validate(review)


def list_requirement_reviews(
    db: Session, user_id: int, project_id: int, requirement_id: int
) -> list[RequirementReview]:
    project = get_project_for_user(db, user_id, project_id)
    get_single_requirement(db, user_id, project_id, requirement_id)
    return list(
        db.scalars(
            select(RequirementReview)
            .where(
                RequirementReview.project_id == project.id,
                RequirementReview.requirement_id == requirement_id,
            )
            .order_by(desc(RequirementReview.created_at), desc(RequirementReview.id))
        ).all()
    )


def create_scope_item(
    db: Session,
    user_id: int,
    project_id: int,
    payload: ScopeItemCreate,
) -> ScopeItemOut:
    project = get_project_for_user(db, user_id, project_id)

    # Guardrail: Explicitly Excluded requires an explicit statement/phrase or rationale
    if payload.boundary == "explicitly_excluded" and not (
        (payload.source_phrase and payload.source_phrase.strip()) or len(payload.description.strip()) >= 10
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Explicit exclusions require an explicit exclusion phrase or clear rationale.",
        )

    # Prevent duplicate identical (project, boundary, lower(title)) records
    duplicate = db.scalar(
        select(ScopeItem).where(
            ScopeItem.project_id == project.id,
            ScopeItem.boundary == payload.boundary,
            func.lower(ScopeItem.title) == payload.title.strip().lower(),
        )
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A {payload.boundary.replace('_', ' ')} item with this title already exists.",
        )

    if payload.requirement_id is not None:
        get_single_requirement(db, user_id, project.id, payload.requirement_id)

    # Proposed assumptions MUST never claim verified client evidence unless actually present
    if payload.boundary == "proposed_assumption":
        ev_status = "evidence_unavailable"
        initial_status = "pending_review"
    elif payload.source_phrase:
        ev_check = verify_evidence_phrase(
            payload.source_phrase,
            project.original_request,
            "confirmed" if payload.boundary == "confirmed_scope" else "unclear",
        )
        ev_status = ev_check.status
        initial_status = "pending_review"
    else:
        ev_status = "evidence_unavailable"
        initial_status = "pending_review"

    item = ScopeItem(
        project_id=project.id,
        analysis_id=payload.analysis_id,
        requirement_id=payload.requirement_id,
        title=payload.title,
        description=payload.description,
        boundary=payload.boundary,
        category=payload.category,
        source_phrase=payload.source_phrase.strip() if payload.source_phrase else None,
        origin=payload.origin,
        status=initial_status,
        evidence_status=ev_status,
    )
    db.add(item)
    db.flush()

    _record_audit(
        db,
        project_id=project.id,
        actor_user_id=user_id,
        entity_type="assumption" if payload.boundary == "proposed_assumption" else "scope_item",
        entity_id=item.id,
        action="created",
        summary=f"Added {payload.boundary.replace('_', ' ')} '{item.title}' (origin: {item.origin.replace('_', ' ')}).",
    )
    db.commit()
    db.refresh(item)
    return ScopeItemOut.model_validate(item)


def update_scope_item(
    db: Session,
    user_id: int,
    project_id: int,
    item_id: int,
    payload: ScopeItemUpdate,
) -> ScopeItemOut:
    project = get_project_for_user(db, user_id, project_id)
    item = db.scalar(
        select(ScopeItem).where(ScopeItem.id == item_id, ScopeItem.project_id == project.id)
    )
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scope item not found.")

    updates = payload.model_dump(exclude_unset=True)
    note = updates.pop("note", None)

    # Guardrail: Never allow silently converting a proposed assumption into confirmed_scope
    if item.boundary == "proposed_assumption" and updates.get("boundary") == "confirmed_scope":
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Proposed assumptions cannot be converted directly into confirmed client scope.",
        )

    for field, value in updates.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(item, field, value)

    if "source_phrase" in updates:
        ev = verify_evidence_phrase(
            item.source_phrase,
            project.original_request,
            "confirmed" if item.boundary == "confirmed_scope" else "unclear",
        )
        item.evidence_status = ev.status

    action = updates.get("status") or "updated"
    status_note = (
        " (working assumption — not client approval)"
        if item.boundary == "proposed_assumption" and action == "accepted_working"
        else ""
    )
    _record_audit(
        db,
        project_id=project.id,
        actor_user_id=user_id,
        entity_type="assumption" if item.boundary == "proposed_assumption" else "scope_item",
        entity_id=item.id,
        action=action,
        summary=f"Updated '{item.title}' → {action.replace('_', ' ')}{status_note}{f': {note}' if note else ''}",
    )
    db.commit()
    db.refresh(item)
    return ScopeItemOut.model_validate(item)


def delete_scope_item(
    db: Session,
    user_id: int,
    project_id: int,
    item_id: int,
) -> None:
    project = get_project_for_user(db, user_id, project_id)
    item = db.scalar(
        select(ScopeItem).where(ScopeItem.id == item_id, ScopeItem.project_id == project.id)
    )
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scope item not found.")

    title = item.title
    boundary = item.boundary
    db.delete(item)
    _record_audit(
        db,
        project_id=project.id,
        actor_user_id=user_id,
        entity_type="assumption" if boundary == "proposed_assumption" else "scope_item",
        entity_id=item_id,
        action="deleted",
        summary=f"Removed {boundary.replace('_', ' ')} '{title}'.",
    )
    db.commit()


def list_audit_history(db: Session, user_id: int, project_id: int) -> list[ScopeAuditHistory]:
    project = get_project_for_user(db, user_id, project_id)
    return list(
        db.scalars(
            select(ScopeAuditHistory)
            .where(ScopeAuditHistory.project_id == project.id)
            .order_by(desc(ScopeAuditHistory.created_at), desc(ScopeAuditHistory.id))
        ).all()
    )
