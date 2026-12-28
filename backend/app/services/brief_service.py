from datetime import datetime, timedelta, timezone
import html
import secrets
from fastapi import HTTPException, status
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session, joinedload

from app.core.security import hash_token
from app.models.brief import (
    ClientResponseReconciliation,
    ProjectBrief,
    ProjectBriefAudit,
)
from app.models.client_review import (
    ClientReview,
    ClientReviewDecision,
    ClientReviewResponse,
)
from app.models.project import Project
from app.models.requirement import RequirementAnalysis
from app.models.understanding import ProjectBlueprint
from app.models.validation import ScopeItem
from app.schemas.brief import (
    BriefAuditOut,
    BriefShareOut,
    GenerateBriefRequest,
    ProjectBriefDetailOut,
    ProjectBriefSummaryOut,
    PublicBriefOut,
    ReconciliationItemOut,
    ReconciliationUpsertRequest,
    UpdateBriefRequest,
)
from app.services.project_service import get_project_for_user


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def _record_audit(
    db: Session, brief_id: int, action: str, actor_type: str, metadata: dict | None = None
) -> None:
    db.add(
        ProjectBriefAudit(
            brief_id=brief_id,
            action=action,
            actor_type=actor_type,
            metadata_json=metadata,
        )
    )


def _load_brief(db: Session, brief_id: int) -> ProjectBrief | None:
    return db.scalars(
        select(ProjectBrief)
        .options(joinedload(ProjectBrief.project), joinedload(ProjectBrief.audit_events))
        .where(ProjectBrief.id == brief_id)
    ).unique().first()


def _get_brief_for_user(db: Session, user_id: int, project_id: int, brief_id: int) -> ProjectBrief:
    get_project_for_user(db, user_id, project_id)
    brief = _load_brief(db, brief_id)
    if not brief or brief.project_id != project_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project brief not found.")
    return brief


def _serialize_summary(brief: ProjectBrief) -> ProjectBriefSummaryOut:
    return ProjectBriefSummaryOut(
        id=brief.id,
        project_id=brief.project_id,
        brief_version=brief.brief_version,
        title=brief.title,
        status=brief.status,
        is_revoked=brief.is_revoked,
        expires_at=brief.expires_at,
        published_at=brief.published_at,
        approved_at=brief.approved_at,
        approver_name=brief.approver_name,
        created_at=brief.created_at,
        updated_at=brief.updated_at,
    )


def _serialize_detail(brief: ProjectBrief) -> ProjectBriefDetailOut:
    return ProjectBriefDetailOut(
        **_serialize_summary(brief).model_dump(),
        sections=brief.sections_json or {},
        approval_note=brief.approval_note,
        change_request_comment=brief.change_request_comment,
        audit_events=[BriefAuditOut.model_validate(a) for a in brief.audit_events[:40]],
    )


# === CLIENT RESPONSE RECONCILIATION (Separate from client responses & scope) ===

def list_reconciliation_items(
    db: Session, user_id: int, project_id: int
) -> list[ReconciliationItemOut]:
    get_project_for_user(db, user_id, project_id)

    rows = list(
        db.execute(
            select(ClientReviewResponse, ClientReviewDecision, ClientReview)
            .join(ClientReviewDecision, ClientReviewResponse.decision_id == ClientReviewDecision.id)
            .join(ClientReview, ClientReviewDecision.review_id == ClientReview.id)
            .where(
                ClientReview.project_id == project_id,
                ClientReview.status == "submitted",
            )
            .order_by(desc(ClientReview.review_version), ClientReviewDecision.display_order)
        ).all()
    )

    recons = {
        r.response_id: r
        for r in db.scalars(
            select(ClientResponseReconciliation).where(
                ClientResponseReconciliation.project_id == project_id
            )
        ).all()
    }

    items: list[ReconciliationItemOut] = []
    for resp, dec, rev in rows:
        rec = recons.get(resp.id)
        items.append(
            ReconciliationItemOut(
                response_id=resp.id,
                decision_id=dec.id,
                review_version=rev.review_version,
                category=dec.category,
                question=dec.question,
                recommended_option=dec.recommended_option,
                source_type=dec.source_type,
                source_id=dec.source_id,
                response_type=resp.response_type,
                selected_option=resp.selected_option,
                custom_response=resp.custom_response,
                client_comment=resp.client_comment,
                responded_at=resp.responded_at,
                reconciliation_decision=rec.decision if rec else None,
                reconciliation_rationale=rec.rationale if rec else None,
                reconciled_at=rec.updated_at if rec else None,
            )
        )
    return items


def upsert_reconciliation(
    db: Session,
    user_id: int,
    project_id: int,
    response_id: int,
    payload: ReconciliationUpsertRequest,
) -> ReconciliationItemOut:
    get_project_for_user(db, user_id, project_id)
    found = db.execute(
        select(ClientReviewResponse, ClientReviewDecision, ClientReview)
        .join(ClientReviewDecision, ClientReviewResponse.decision_id == ClientReviewDecision.id)
        .join(ClientReview, ClientReviewDecision.review_id == ClientReview.id)
        .where(
            ClientReviewResponse.id == response_id,
            ClientReview.project_id == project_id,
        )
    ).first()
    if not found:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Client response not found.")

    resp, dec, rev = found
    if resp.response_type == "deferred" and payload.decision == "include_in_brief":
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="A deferred client response cannot be marked as confirmed for inclusion in the brief.",
        )

    existing = db.scalar(
        select(ClientResponseReconciliation).where(
            ClientResponseReconciliation.response_id == response_id
        )
    )
    if existing:
        existing.decision = payload.decision
        existing.rationale = payload.rationale.strip() if payload.rationale else None
        existing.reconciled_by_user_id = user_id
        rec = existing
    else:
        rec = ClientResponseReconciliation(
            project_id=project_id,
            response_id=response_id,
            decision_id=dec.id,
            reconciled_by_user_id=user_id,
            decision=payload.decision,
            rationale=payload.rationale.strip() if payload.rationale else None,
        )
        db.add(rec)
    db.commit()
    db.refresh(rec)

    return ReconciliationItemOut(
        response_id=resp.id,
        decision_id=dec.id,
        review_version=rev.review_version,
        category=dec.category,
        question=dec.question,
        recommended_option=dec.recommended_option,
        source_type=dec.source_type,
        source_id=dec.source_id,
        response_type=resp.response_type,
        selected_option=resp.selected_option,
        custom_response=resp.custom_response,
        client_comment=resp.client_comment,
        responded_at=resp.responded_at,
        reconciliation_decision=rec.decision,
        reconciliation_rationale=rec.rationale,
        reconciled_at=rec.updated_at,
    )


# === DETERMINISTIC STRUCTURED BRIEF ASSEMBLY (Sections A–K) ===

def _assemble_sections(
    project: Project,
    analysis: RequirementAnalysis | None,
    scope_items: list[ScopeItem],
    blueprint: ProjectBlueprint | None,
    reconciliations: list[ReconciliationItemOut],
) -> dict:
    reqs = analysis.requirements if analysis else []
    confirmed_reqs = [
        {"title": r.title, "description": r.description, "source_phrase": r.source_phrase}
        for r in reqs
        if r.classification == "confirmed" and r.review_status != "rejected"
    ]
    unclear_or_missing_reqs = [
        {"title": r.title, "classification": r.classification, "reason": r.reason}
        for r in reqs
        if r.classification in {"unclear", "missing", "review"} and r.review_status != "rejected"
    ]

    included_reconciled = [
        {
            "question": item.question,
            "answer": item.selected_option or item.custom_response or item.response_type,
            "response_type": item.response_type,
            "rationale": item.reconciliation_rationale,
        }
        for item in reconciliations
        if item.reconciliation_decision == "include_in_brief"
    ]
    open_reconciled = [
        {
            "question": item.question,
            "status": item.reconciliation_decision or ("deferred" if item.response_type == "deferred" else "awaiting_reconciliation"),
            "note": item.custom_response or item.client_comment or item.reconciliation_rationale,
        }
        for item in reconciliations
        if item.reconciliation_decision != "include_in_brief" and item.reconciliation_decision != "reject"
    ]

    excluded_scope = [
        {"title": s.title, "description": s.description, "source_phrase": s.source_phrase}
        for s in scope_items
        if s.boundary == "explicitly_excluded"
    ]
    working_assumptions = [
        {"title": s.title, "description": s.description, "status": s.status}
        for s in scope_items
        if s.boundary == "proposed_assumption" and s.status != "rejected"
    ]

    budget_display = (
        f"{project.currency} {float(project.estimated_budget):,.2f}"
        if project.estimated_budget is not None
        else (analysis.budget_value if analysis and analysis.budget_value else None)
    )
    target_date_display = (
        str(project.deadline)
        if project.deadline is not None
        else (analysis.timeline_value if analysis and analysis.timeline_value else None)
    )

    return {
        "overview": {
            "project_name": project.project_name,
            "project_objective": (analysis.project_objective if analysis and analysis.project_objective else None)
            or "Not specified yet",
            "project_type": (blueprint.project_type if blueprint and blueprint.project_type else None)
            or (analysis.project_type if analysis and analysis.project_type else project.category),
            "problem_being_solved": "Derived strictly from the client's original request and confirmed requirements.",
            "target_audience": (
                ", ".join(r.get("name", "") for r in (blueprint.roles_json or []) if r.get("name"))
                if blueprint and blueprint.roles_json
                else "Not specified yet"
            ),
            "project_summary": project.original_request,
        },
        "scope": {
            "confirmed_requirements": confirmed_reqs,
            "reconciled_decisions": included_reconciled,
            "explicitly_excluded": excluded_scope,
            "working_assumptions": working_assumptions,
            "unresolved_items": unclear_or_missing_reqs,
        },
        "users_and_roles": (blueprint.roles_json or []) if blueprint else [],
        "pages_and_areas": (
            [
                {
                    "name": s.get("name"),
                    "purpose": s.get("purpose"),
                    "status": s.get("status", "proposed"),
                    "functionality": s.get("functionality", []),
                    "unresolved_questions": s.get("unresolved_questions", []),
                }
                for s in (blueprint.screens_json or [])
            ]
            if blueprint
            else []
        ),
        "user_journeys": (blueprint.journeys_json or []) if blueprint else [],
        "deliverables": (analysis.deliverables_json or []) if analysis else [],
        "responsibilities": {
            "freelancer": (analysis.freelancer_responsibilities_json or []) if analysis else [],
            "client": (analysis.client_responsibilities_json or []) if analysis else [],
        },
        "timeline": {
            "start_date": None,
            "target_completion_date": target_date_display,
            "milestones": [],
            "pending_dependencies": [m.title for m in (analysis.missing_information or [])[:5]] if analysis else [],
        },
        "budget": {
            "agreed_budget": budget_display,
            "payment_milestones": [],
            "additional_cost_notes": None,
        },
        "acceptance_criteria": (analysis.acceptance_criteria_json or []) if analysis else [],
        "open_decisions_and_assumptions": {
            "unresolved_decisions": [
                {"title": d.title, "reason": d.reason}
                for d in (analysis.important_decisions or [])
                if d.status != "resolved"
            ] if analysis else [],
            "open_client_responses": open_reconciled,
            "assumptions": working_assumptions,
            "missing_information": [
                {"title": m.title, "suggested_question": m.suggested_question}
                for m in (analysis.missing_information or [])
                if m.status != "answered"
            ] if analysis else [],
        },
    }


def generate_project_brief(
    db: Session,
    user_id: int,
    project_id: int,
    payload: GenerateBriefRequest,
) -> ProjectBriefDetailOut:
    project = get_project_for_user(db, user_id, project_id)

    analysis = db.scalars(
        select(RequirementAnalysis)
        .options(
            joinedload(RequirementAnalysis.requirements),
            joinedload(RequirementAnalysis.missing_information),
            joinedload(RequirementAnalysis.important_decisions),
        )
        .where(RequirementAnalysis.project_id == project.id)
        .order_by(desc(RequirementAnalysis.analysis_version))
    ).unique().first()

    blueprint = db.scalar(
        select(ProjectBlueprint)
        .where(ProjectBlueprint.project_id == project.id)
        .order_by(desc(ProjectBlueprint.version))
    )
    latest_review = db.scalar(
        select(ClientReview)
        .where(ClientReview.project_id == project.id)
        .order_by(desc(ClientReview.review_version))
    )
    scope_items = list(
        db.scalars(select(ScopeItem).where(ScopeItem.project_id == project.id)).all()
    )
    reconciliations = list_reconciliation_items(db, user_id, project.id)

    max_ver = db.scalar(
        select(func.max(ProjectBrief.brief_version)).where(ProjectBrief.project_id == project.id)
    )
    next_ver = (max_ver or 0) + 1

    sections = _assemble_sections(project, analysis, scope_items, blueprint, reconciliations)
    brief = ProjectBrief(
        project_id=project.id,
        analysis_id=analysis.id if analysis else None,
        blueprint_id=blueprint.id if blueprint else None,
        review_id=latest_review.id if latest_review else None,
        created_by_user_id=user_id,
        brief_version=next_ver,
        title=(payload.title or f"{project.project_name} — Project Brief v{next_ver}").strip()[:220],
        status="draft",
        sections_json=sections,
    )
    db.add(brief)
    db.flush()
    _record_audit(
        db,
        brief.id,
        "generated",
        "freelancer",
        {"version": next_ver, "reconciled_count": len(reconciliations)},
    )
    db.commit()
    return _serialize_detail(_load_brief(db, brief.id))


def list_project_briefs(
    db: Session, user_id: int, project_id: int
) -> list[ProjectBriefSummaryOut]:
    get_project_for_user(db, user_id, project_id)
    rows = list(
        db.scalars(
            select(ProjectBrief)
            .where(ProjectBrief.project_id == project_id)
            .order_by(desc(ProjectBrief.brief_version))
        ).all()
    )
    return [_serialize_summary(b) for b in rows]


def get_project_brief_detail(
    db: Session, user_id: int, project_id: int, brief_id: int
) -> ProjectBriefDetailOut:
    return _serialize_detail(_get_brief_for_user(db, user_id, project_id, brief_id))


def update_project_brief(
    db: Session,
    user_id: int,
    project_id: int,
    brief_id: int,
    payload: UpdateBriefRequest,
) -> ProjectBriefDetailOut:
    brief = _get_brief_for_user(db, user_id, project_id, brief_id)
    if brief.status in {"approved", "superseded"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Approved brief versions are immutable. Generate a new brief version instead.",
        )

    if payload.title is not None:
        brief.title = payload.title.strip()
    if payload.sections is not None:
        merged = dict(brief.sections_json or {})
        merged.update(payload.sections)
        brief.sections_json = merged

    _record_audit(db, brief.id, "edited", "freelancer")
    db.commit()
    return _serialize_detail(_load_brief(db, brief.id))


def _issue_brief_token(db: Session, brief: ProjectBrief, expires_in_days: int) -> BriefShareOut:
    raw_token = secrets.token_urlsafe(32)
    brief.token_hash = hash_token(raw_token)
    brief.expires_at = _utcnow() + timedelta(days=expires_in_days)
    brief.is_revoked = False
    brief.status = "proposed"
    if not brief.published_at:
        brief.published_at = _utcnow()
    db.commit()
    return BriefShareOut(
        brief_id=brief.id,
        status="proposed",
        token=raw_token,
        share_path=f"/brief-approval/{raw_token}",
        expires_at=brief.expires_at,
    )


def publish_project_brief(
    db: Session, user_id: int, project_id: int, brief_id: int, expires_in_days: int
) -> BriefShareOut:
    brief = _get_brief_for_user(db, user_id, project_id, brief_id)
    if brief.status == "approved":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This brief is already approved.")
    share = _issue_brief_token(db, brief, expires_in_days)
    _record_audit(db, brief.id, "published", "freelancer", {"expires_in_days": expires_in_days})
    db.commit()
    return share


def regenerate_brief_link(
    db: Session, user_id: int, project_id: int, brief_id: int, expires_in_days: int
) -> BriefShareOut:
    brief = _get_brief_for_user(db, user_id, project_id, brief_id)
    if brief.status == "approved":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Approved briefs cannot be republished.")
    share = _issue_brief_token(db, brief, expires_in_days)
    _record_audit(db, brief.id, "link_regenerated", "freelancer", {"expires_in_days": expires_in_days})
    db.commit()
    return share


def revoke_project_brief(
    db: Session, user_id: int, project_id: int, brief_id: int
) -> ProjectBriefDetailOut:
    brief = _get_brief_for_user(db, user_id, project_id, brief_id)
    brief.is_revoked = True
    brief.token_hash = None
    if brief.status != "approved":
        brief.status = "revoked"
    _record_audit(db, brief.id, "revoked", "freelancer")
    db.commit()
    return _serialize_detail(_load_brief(db, brief.id))


# === PUBLIC CLIENT BRIEF APPROVAL ===

def _resolve_public_brief(db: Session, raw_token: str) -> ProjectBrief:
    if not raw_token or len(raw_token) < 16:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This brief link is invalid.")
    brief = db.scalars(
        select(ProjectBrief)
        .options(joinedload(ProjectBrief.project))
        .where(ProjectBrief.token_hash == hash_token(raw_token))
    ).unique().first()
    if not brief or brief.status == "draft":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This brief link is invalid.")
    if brief.is_revoked or brief.status == "revoked":
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="This brief link has been revoked.")
    if brief.status not in {"approved", "superseded"} and brief.expires_at and _as_utc(brief.expires_at) <= _utcnow():
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="This brief link has expired.")
    return brief


def _serialize_public_brief(brief: ProjectBrief) -> PublicBriefOut:
    return PublicBriefOut(
        project_name=brief.project.project_name,
        title=brief.title,
        brief_version=brief.brief_version,
        status=brief.status,
        sections=brief.sections_json or {},
        expires_at=brief.expires_at,
        approved_at=brief.approved_at,
        approver_name=brief.approver_name,
        change_request_comment=brief.change_request_comment,
    )


def get_public_brief(db: Session, raw_token: str) -> PublicBriefOut:
    return _serialize_public_brief(_resolve_public_brief(db, raw_token))


def approve_public_brief(
    db: Session, raw_token: str, approver_name: str, approval_note: str | None
) -> PublicBriefOut:
    brief = _resolve_public_brief(db, raw_token)
    if brief.status == "approved":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This brief version is already approved.")
    if brief.status == "superseded":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This brief version has been superseded by a newer approved version and cannot be approved.",
        )

    # Mark any previously approved brief versions on this project as superseded
    prior_approved = list(
        db.scalars(
            select(ProjectBrief).where(
                ProjectBrief.project_id == brief.project_id,
                ProjectBrief.status == "approved",
                ProjectBrief.id != brief.id,
            )
        ).all()
    )
    for old in prior_approved:
        old.status = "superseded"
        _record_audit(db, old.id, "superseded", "client", {"superseded_by_version": brief.brief_version})

    brief.status = "approved"
    brief.approved_at = _utcnow()
    brief.approver_name = approver_name.strip()
    brief.approval_note = approval_note.strip() if approval_note else None
    brief.project.status = "Brief Approved"
    _record_audit(db, brief.id, "approved", "client", {"approver_name": brief.approver_name})
    db.commit()
    return _serialize_public_brief(_load_brief(db, brief.id))


def request_changes_public_brief(db: Session, raw_token: str, comment: str) -> PublicBriefOut:
    brief = _resolve_public_brief(db, raw_token)
    if brief.status in {"approved", "superseded"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Approved or superseded brief versions cannot be modified.",
        )
    brief.status = "changes_requested"
    brief.change_request_comment = comment.strip()
    brief.project.status = "Changes Requested"
    _record_audit(db, brief.id, "changes_requested", "client", {"comment_length": len(comment.strip())})
    db.commit()
    return _serialize_public_brief(_load_brief(db, brief.id))


def _render_html_list(items: list, empty_text: str = "Not specified yet.") -> str:
    if not items:
        return f"<li><em>{html.escape(empty_text)}</em></li>"
    out = []
    for item in items:
        if isinstance(item, str):
            out.append(f"<li>{html.escape(item)}</li>")
        elif isinstance(item, dict):
            head = item.get("title") or item.get("name") or item.get("question") or ""
            tail = (
                item.get("description")
                or item.get("purpose")
                or item.get("answer")
                or item.get("reason")
                or item.get("suggested_question")
                or ""
            )
            if head and tail:
                out.append(f"<li><strong>{html.escape(str(head))}</strong>: {html.escape(str(tail))}</li>")
            else:
                out.append(f"<li>{html.escape(str(head or tail))}</li>")
        else:
            out.append(f"<li>{html.escape(str(item))}</li>")
    return "".join(out)


def render_brief_export_html(db: Session, user_id: int, project_id: int, brief_id: int) -> str:
    brief = _get_brief_for_user(db, user_id, project_id, brief_id)
    s = brief.sections_json or {}
    ov = s.get("overview", {})
    sc = s.get("scope", {})
    resp = s.get("responsibilities", {})
    tl = s.get("timeline", {})
    bg = s.get("budget", {})
    open_sec = s.get("open_decisions_and_assumptions", {})

    confirmed_li = _render_html_list(sc.get("confirmed_requirements", []), "None confirmed yet.")
    reconciled_li = _render_html_list(sc.get("reconciled_decisions", []), "None reconciled yet.")
    excluded_li = _render_html_list(sc.get("explicitly_excluded", []), "None explicitly excluded.")
    roles_li = _render_html_list(s.get("users_and_roles", []))
    pages_li = _render_html_list(s.get("pages_and_areas", []))
    journeys_li = _render_html_list(s.get("user_journeys", []))
    deliv_li = _render_html_list(s.get("deliverables", []))
    fl_resp_li = _render_html_list(resp.get("freelancer", []))
    cl_resp_li = _render_html_list(resp.get("client", []))
    ac_li = _render_html_list(s.get("acceptance_criteria", []), "Not defined yet.")
    assumptions_li = _render_html_list(open_sec.get("assumptions", []), "None recorded.")
    unresolved_combined = list(open_sec.get("unresolved_decisions", [])) + list(
        open_sec.get("missing_information", [])
    )
    unresolved_li = _render_html_list(unresolved_combined, "All items resolved.")
    deps = ", ".join(str(d) for d in tl.get("pending_dependencies", [])) or "None"
    pay_ms = ", ".join(str(p) for p in bg.get("payment_milestones", [])) or "Not specified"
    summary_text = html.escape(str(ov.get("project_summary") or ""))

    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>{html.escape(brief.title)}</title>
<style>
  body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #141418; max-width: 860px; margin: 40px auto; padding: 0 24px; line-height: 1.6; font-size: 14px; }}
  .badge {{ display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; background: #EEF0FB; color: #312E81; }}
  h1 {{ margin: 8px 0 4px; font-size: 28px; }}
  h2 {{ margin-top: 26px; border-bottom: 1px solid #E5E2DB; padding-bottom: 5px; font-size: 15px; text-transform: uppercase; letter-spacing: .04em; color: #3730A3; }}
  h3 {{ margin: 14px 0 4px; font-size: 13px; }}
  .meta {{ color: #667085; font-size: 13px; }}
  .quote {{ background: #FAF9F6; border-left: 3px solid #3730A3; padding: 10px 14px; white-space: pre-wrap; margin: 8px 0; }}
  .grid {{ display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }}
  .note {{ margin-top: 28px; padding: 12px 16px; background: #F4F2EE; border-radius: 8px; font-size: 12px; color: #3D4450; }}
  .open {{ border: 1px dashed #8B5CF6; background: #F5F3FF; padding: 12px 16px; border-radius: 8px; margin-top: 16px; }}
  @media print {{ body {{ margin: 0; padding: 16px; }} }}
</style>
</head>
<body>
  <span class="badge">BriefReady · Version v{brief.brief_version} · {html.escape(brief.status.upper())}</span>
  <h1>{html.escape(brief.title)}</h1>
  <p class="meta">Project: {html.escape(brief.project.project_name)} · Not automatically a legal contract</p>

  <h2>A. Project Overview</h2>
  <p><strong>Objective:</strong> {html.escape(str(ov.get('project_objective', 'Not specified yet')))}</p>
  <p><strong>Project Type:</strong> {html.escape(str(ov.get('project_type', 'Not specified yet')))} · <strong>Target Audience:</strong> {html.escape(str(ov.get('target_audience', 'Not specified yet')))}</p>
  <div class="quote">{summary_text}</div>

  <h2>B. Project Scope</h2>
  <h3>Confirmed Requirements</h3>
  <ul>{confirmed_li}</ul>
  <h3>Reconciled Client Decisions</h3>
  <ul>{reconciled_li}</ul>
  <h3>Explicitly Excluded Scope</h3>
  <ul>{excluded_li}</ul>

  <div class="grid">
    <div>
      <h2>C. Users &amp; Roles</h2>
      <ul>{roles_li}</ul>
    </div>
    <div>
      <h2>D. Pages &amp; Functional Areas (Proposed)</h2>
      <ul>{pages_li}</ul>
    </div>
  </div>

  <h2>E. User Journeys (Proposed)</h2>
  <ul>{journeys_li}</ul>

  <h2>F. Deliverables</h2>
  <ul>{deliv_li}</ul>

  <div class="grid">
    <div>
      <h2>G. Freelancer Responsibilities</h2>
      <ul>{fl_resp_li}</ul>
    </div>
    <div>
      <h2>G. Client Responsibilities</h2>
      <ul>{cl_resp_li}</ul>
    </div>
  </div>

  <div class="grid">
    <div>
      <h2>H. Timeline &amp; Milestones</h2>
      <p><strong>Target date:</strong> {html.escape(str(tl.get('target_completion_date') or 'Not specified'))}</p>
      <p><strong>Start date:</strong> {html.escape(str(tl.get('start_date') or 'Not specified'))}</p>
      <p><strong>Pending dependencies:</strong> {html.escape(deps)}</p>
    </div>
    <div>
      <h2>I. Budget &amp; Commercial Info</h2>
      <p><strong>Agreed budget:</strong> {html.escape(str(bg.get('agreed_budget') or 'Not specified'))}</p>
      <p><strong>Payment milestones:</strong> {html.escape(pay_ms)}</p>
    </div>
  </div>

  <h2>J. Acceptance Criteria</h2>
  <ul>{ac_li}</ul>

  <div class="open">
    <h2>K. Open Decisions &amp; Working Assumptions</h2>
    <h3>Working Assumptions</h3>
    <ul>{assumptions_li}</ul>
    <h3>Unresolved Decisions &amp; Missing Information</h3>
    <ul>{unresolved_li}</ul>
  </div>

  <div class="note">Generated by BriefReady. Print this page to Save as PDF.{' Approved by ' + html.escape(brief.approver_name) + '.' if brief.approver_name else ''}</div>
</body>
</html>"""
