import csv
from datetime import datetime, timezone
import io
from sqlalchemy import desc, select
from sqlalchemy.orm import Session, joinedload

from app.models.brief import ProjectBrief, ProjectBriefAudit
from app.models.client_review import (
    ClientReview,
    ClientReviewAudit,
    ClientReviewDecision,
    ClientReviewResponse,
)
from app.models.project import Project
from app.models.estimation import ProjectEstimation
from app.models.notification import NotificationLog
from app.models.requirement import RequirementAnalysis
from app.models.scope_change import ScopeChangeAudit, ScopeChangeRequest
from app.models.understanding import ProjectBlueprint, ProjectRisk
from app.models.validation import RequirementReview, ScopeAuditHistory, ScopeItem
from app.schemas.monitoring import (
    ActivityEventOut,
    BriefApprovalStatusOut,
    DecisionStatusOut,
    ProjectMonitoringOut,
    ProjectOverviewOut,
    ProjectReadinessOut,
    ProjectReportOut,
    ReadinessCriterionOut,
    RequirementHealthOut,
    RiskOverviewOut,
    RiskSnapshotOut,
    ScopeChangeOverviewOut,
)
from app.services.project_service import get_project_for_user

READINESS_DISCLAIMER = (
    "Project-definition readiness measures specification clarity only — it does NOT track "
    "actual development progress or guarantee project success. AI analysis alone never marks "
    "a project ready."
)

REPORT_DISCLAIMER = (
    "Generated strictly from saved BriefReady database records. No budgets, deadlines, "
    "development completion percentages, or approval statuses are invented."
)

_PENDING_CHANGE_STATUSES = {
    "draft",
    "analyzed",
    "reviewed",
    "estimated",
    "published",
    "clarification_requested",
}
_AWAITING_FREELANCER_SC_STATUSES = {"draft", "analyzed", "reviewed", "estimated", "clarification_requested"}


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(dt: datetime | None) -> datetime:
    if dt is None:
        return datetime.min.replace(tzinfo=timezone.utc)
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def _csv_safe(val: object) -> str:
    s = "" if val is None else str(val)
    if s and s[0] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{s}"
    return s


# === DATA LOADERS (read-only aggregation — zero duplication) ===

def _load_project_snapshot(db: Session, user_id: int, project_id: int) -> dict:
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

    all_analyses = list(
        db.scalars(
            select(RequirementAnalysis)
            .where(RequirementAnalysis.project_id == project.id)
            .order_by(desc(RequirementAnalysis.analysis_version))
        ).all()
    )

    scope_items = list(
        db.scalars(
            select(ScopeItem)
            .where(ScopeItem.project_id == project.id)
            .order_by(ScopeItem.id)
        ).all()
    )

    req_reviews = list(
        db.scalars(
            select(RequirementReview)
            .where(RequirementReview.project_id == project.id)
            .order_by(desc(RequirementReview.created_at))
        ).all()
    )

    scope_audits = list(
        db.scalars(
            select(ScopeAuditHistory)
            .where(ScopeAuditHistory.project_id == project.id)
            .order_by(desc(ScopeAuditHistory.created_at))
        ).all()
    )

    blueprints = list(
        db.scalars(
            select(ProjectBlueprint)
            .where(ProjectBlueprint.project_id == project.id)
            .order_by(desc(ProjectBlueprint.version))
        ).all()
    )

    risks = list(
        db.scalars(
            select(ProjectRisk)
            .where(ProjectRisk.project_id == project.id)
            .order_by(desc(ProjectRisk.priority_score), ProjectRisk.id)
        ).all()
    )

    reviews = list(
        db.scalars(
            select(ClientReview)
            .options(
                joinedload(ClientReview.decisions).joinedload(ClientReviewDecision.response),
                joinedload(ClientReview.audit_events),
            )
            .where(ClientReview.project_id == project.id)
            .order_by(desc(ClientReview.review_version))
        ).unique().all()
    )

    briefs = list(
        db.scalars(
            select(ProjectBrief)
            .options(joinedload(ProjectBrief.audit_events))
            .where(ProjectBrief.project_id == project.id)
            .order_by(desc(ProjectBrief.brief_version))
        ).unique().all()
    )

    scope_changes = list(
        db.scalars(
            select(ScopeChangeRequest)
            .options(
                joinedload(ScopeChangeRequest.items),
                joinedload(ScopeChangeRequest.audit_events),
                joinedload(ScopeChangeRequest.estimate),
            )
            .where(ScopeChangeRequest.project_id == project.id)
            .order_by(desc(ScopeChangeRequest.created_at), desc(ScopeChangeRequest.id))
        ).unique().all()
    )

    estimations = list(
        db.scalars(
            select(ProjectEstimation)
            .where(ProjectEstimation.project_id == project.id)
            .order_by(desc(ProjectEstimation.estimation_version))
        ).all()
    )

    notifications = list(
        db.scalars(
            select(NotificationLog)
            .where(NotificationLog.project_id == project.id)
            .order_by(desc(NotificationLog.created_at), desc(NotificationLog.id))
            .limit(100)
        ).all()
    )

    return {
        "project": project,
        "analysis": analysis,
        "all_analyses": all_analyses,
        "scope_items": scope_items,
        "req_reviews": req_reviews,
        "scope_audits": scope_audits,
        "blueprints": blueprints,
        "risks": risks,
        "reviews": reviews,
        "briefs": briefs,
        "scope_changes": scope_changes,
        "estimations": estimations,
        "notifications": notifications,
    }


# === AGGREGATION HELPERS ===

def _build_requirement_health(analysis: RequirementAnalysis | None) -> RequirementHealthOut:
    if not analysis:
        return RequirementHealthOut(has_analysis=False)

    reqs = list(analysis.requirements or [])
    confirmed = sum(1 for r in reqs if r.classification == "confirmed")
    unclear = sum(1 for r in reqs if r.classification == "unclear")
    missing_reqs = sum(1 for r in reqs if r.classification == "missing")
    review_reqs = sum(1 for r in reqs if r.classification == "review")
    pending_review = sum(1 for r in reqs if r.review_status == "pending_review")

    missing_items = list(analysis.missing_information or [])
    open_critical_missing = sum(
        1 for m in missing_items if m.priority == "critical" and m.status == "open"
    )

    return RequirementHealthOut(
        has_analysis=True,
        latest_analysis_version=analysis.analysis_version,
        total_requirements=len(reqs),
        confirmed_requirements=confirmed,
        unclear_requirements=unclear,
        missing_requirements=missing_reqs,
        missing_information_items=len(missing_items),
        open_critical_missing=open_critical_missing,
        review_requirements=review_reqs,
        pending_freelancer_review=pending_review,
    )


def _build_decision_status(reviews: list[ClientReview]) -> DecisionStatusOut:
    total_decisions = 0
    pending = 0
    accepted = 0
    changed = 0
    deferred = 0
    published = 0
    submitted = 0

    now = _utcnow()
    for rev in reviews:
        is_expired = rev.expires_at is not None and _as_utc(rev.expires_at) <= now
        if rev.status == "published" and not rev.is_revoked and not is_expired:
            published += 1
        elif rev.status == "submitted":
            submitted += 1

        for dec in rev.decisions or []:
            total_decisions += 1
            resp = dec.response
            if not resp:
                pending += 1
            elif resp.response_type == "accepted":
                accepted += 1
            elif resp.response_type == "changed":
                changed += 1
            elif resp.response_type == "deferred":
                deferred += 1
            else:
                pending += 1

    return DecisionStatusOut(
        total_reviews=len(reviews),
        published_reviews=published,
        submitted_reviews=submitted,
        total_decisions=total_decisions,
        pending_decisions=pending,
        accepted_decisions=accepted,
        changed_decisions=changed,
        deferred_decisions=deferred,
    )


def _build_brief_status(briefs: list[ProjectBrief]) -> BriefApprovalStatusOut:
    now = _utcnow()
    draft = sum(1 for b in briefs if b.status == "draft")
    published = sum(
        1
        for b in briefs
        if b.status == "proposed"
        and not b.is_revoked
        and (b.expires_at is None or _as_utc(b.expires_at) > now)
    )
    approved = sum(1 for b in briefs if b.status == "approved")
    superseded = sum(1 for b in briefs if b.status == "superseded")
    changes_req = sum(1 for b in briefs if b.status == "changes_requested")

    latest_approved = next((b for b in briefs if b.status == "approved"), None)
    return BriefApprovalStatusOut(
        total_versions=len(briefs),
        draft_versions=draft,
        published_versions=published,
        approved_versions=approved,
        superseded_versions=superseded,
        changes_requested_versions=changes_req,
        latest_approved_version=latest_approved.brief_version if latest_approved else None,
        latest_approved_at=latest_approved.approved_at if latest_approved else None,
        latest_approved_by=latest_approved.approver_name if latest_approved else None,
        pending_client_approval=published > 0,
    )


def _build_scope_change_overview(changes: list[ScopeChangeRequest]) -> ScopeChangeOverviewOut:
    now = _utcnow()
    pending_fl = 0
    awaiting_cl = 0
    fully = 0
    partial = 0
    rejected = 0
    clarify = 0

    for ch in changes:
        eff = ch.status
        if ch.is_revoked or ch.status == "revoked":
            eff = "revoked"
        elif ch.status == "published" and ch.expires_at and _as_utc(ch.expires_at) <= now:
            eff = "expired"

        if eff in _AWAITING_FREELANCER_SC_STATUSES:
            pending_fl += 1
        elif eff == "published":
            awaiting_cl += 1
        elif eff == "approved":
            fully += 1
        elif eff == "partially_approved":
            partial += 1
        elif eff == "rejected":
            rejected += 1

        if eff == "clarification_requested":
            clarify += 1

    return ScopeChangeOverviewOut(
        total_requests=len(changes),
        pending_freelancer_review=pending_fl,
        awaiting_client_decision=awaiting_cl,
        fully_approved=fully,
        partially_approved=partial,
        rejected=rejected,
        clarification_requested=clarify,
    )


def _build_risk_overview(risks: list[ProjectRisk]) -> RiskOverviewOut:
    active = [r for r in risks if r.status != "resolved"]
    critical = sum(1 for r in active if r.severity == "critical")
    high = sum(1 for r in active if r.severity == "high")
    medium = sum(1 for r in active if r.severity == "medium")
    low = sum(1 for r in active if r.severity == "low")

    top_unresolved = [
        RiskSnapshotOut(
            id=r.id,
            title=r.title,
            category=r.category,
            impact=r.impact,
            uncertainty=r.uncertainty,
            dependency=r.dependency,
            priority_score=r.priority_score,
            severity=r.severity,
            status=r.status,
            mitigation=r.mitigation,
        )
        for r in active[:5]
    ]

    return RiskOverviewOut(
        total_active_risks=len(active),
        critical_risks=critical,
        high_risks=high,
        high_priority_total=critical + high,
        medium_priority_risks=medium,
        low_priority_risks=low,
        highest_unresolved_risks=top_unresolved,
    )


# === TRANSPARENT, DETERMINISTIC READINESS CALCULATION (100 pts) ===

def compute_project_readiness(
    analysis: RequirementAnalysis | None,
    req_health: RequirementHealthOut,
    dec_status: DecisionStatusOut,
    brief_status: BriefApprovalStatusOut,
    sc_overview: ScopeChangeOverviewOut,
    risk_overview: RiskOverviewOut,
    scope_changes: list[ScopeChangeRequest],
) -> ProjectReadinessOut:
    """
    Deterministic, transparent 100-point Project-Definition Readiness assessment.
    Missing data NEVER silently counts as completed.
    AI analysis alone can earn at most 15/100 (never marks a project Ready).
    Hard guardrail: cannot reach 'Ready for Development' unless an approved brief
    exists AND zero critical missing-info items remain open.
    """
    criteria: list[ReadinessCriterionOut] = []
    actions: list[str] = []

    # 1. Requirement analysis completed (15 pts)
    if analysis:
        criteria.append(
            ReadinessCriterionOut(
                key="requirements_analyzed",
                label="Requirement analysis saved",
                weight=15,
                earned=15,
                status="met",
                reason=f"Analysis v{analysis.analysis_version} saved with {req_health.total_requirements} requirement(s).",
            )
        )
    else:
        criteria.append(
            ReadinessCriterionOut(
                key="requirements_analyzed",
                label="Requirement analysis saved",
                weight=15,
                earned=0,
                status="missing_data",
                reason="No requirement analysis has been run yet.",
                action_needed="Run Requirement Intelligence analysis on the original client request.",
            )
        )
        actions.append("Run Requirement Intelligence analysis on the original client request.")

    # 2. Requirement validation (20 pts)
    if not analysis or req_health.total_requirements == 0:
        criteria.append(
            ReadinessCriterionOut(
                key="requirement_validation",
                label="Requirement validation & review",
                weight=20,
                earned=0,
                status="missing_data",
                reason="No extracted requirements available to validate yet.",
                action_needed="Extract and review project requirements in Validation & Scope.",
            )
        )
        actions.append("Extract and review project requirements in Validation & Scope.")
    else:
        reqs = list(analysis.requirements or [])
        validated = sum(
            1 for r in reqs if r.review_status != "pending_review"
        )
        ratio = validated / len(reqs)
        earned = round(20 * ratio)
        if validated == len(reqs):
            c_status = "met"
            reason = f"All {len(reqs)} requirement(s) reviewed by freelancer."
            act = None
        elif validated > 0:
            c_status = "partial"
            rem = len(reqs) - validated
            reason = f"{validated} of {len(reqs)} requirement(s) reviewed ({rem} pending)."
            act = f"Review the remaining {rem} requirement(s) in Validation & Scope."
            actions.append(act)
        else:
            c_status = "unmet"
            reason = f"0 of {len(reqs)} requirement(s) reviewed by freelancer."
            act = "Review extracted requirements and verify source evidence."
            actions.append(act)
        criteria.append(
            ReadinessCriterionOut(
                key="requirement_validation",
                label="Requirement validation & review",
                weight=20,
                earned=earned,
                status=c_status,
                reason=reason,
                action_needed=act,
            )
        )

    # 3. Critical missing information resolved (15 pts)
    if not analysis:
        criteria.append(
            ReadinessCriterionOut(
                key="missing_critical_info",
                label="Critical missing information resolved",
                weight=15,
                earned=0,
                status="missing_data",
                reason="Missing-information check cannot pass before analysis is saved.",
                action_needed="Complete requirement analysis to check for missing critical details.",
            )
        )
    else:
        critical_items = [
            m for m in (analysis.missing_information or []) if m.priority == "critical"
        ]
        open_crit = sum(1 for m in critical_items if m.status == "open")
        if open_crit == 0:
            criteria.append(
                ReadinessCriterionOut(
                    key="missing_critical_info",
                    label="Critical missing information resolved",
                    weight=15,
                    earned=15,
                    status="met",
                    reason="No open critical missing-information items remain."
                    if critical_items
                    else "No critical missing information flagged in the latest analysis.",
                )
            )
        else:
            resolved_crit = len(critical_items) - open_crit
            earned = round(15 * (resolved_crit / len(critical_items))) if critical_items else 0
            act = f"Resolve {open_crit} open critical missing-information item(s)."
            actions.append(act)
            criteria.append(
                ReadinessCriterionOut(
                    key="missing_critical_info",
                    label="Critical missing information resolved",
                    weight=15,
                    earned=earned,
                    status="partial" if resolved_crit > 0 else "unmet",
                    reason=f"{open_crit} of {len(critical_items)} critical missing-information item(s) remain open.",
                    action_needed=act,
                )
            )

    # 4. Important decisions resolved (15 pts)
    if not analysis:
        criteria.append(
            ReadinessCriterionOut(
                key="important_decisions_resolved",
                label="Important decisions resolved",
                weight=15,
                earned=0,
                status="missing_data",
                reason="No decision check possible before requirement analysis.",
                action_needed="Complete requirement analysis to identify important decisions.",
            )
        )
    else:
        imp_decs = [
            d for d in (analysis.important_decisions or []) if d.priority in {"critical", "important"}
        ]
        pending_imp = sum(1 for d in imp_decs if d.status != "resolved")
        if pending_imp == 0:
            criteria.append(
                ReadinessCriterionOut(
                    key="important_decisions_resolved",
                    label="Important decisions resolved",
                    weight=15,
                    earned=15,
                    status="met",
                    reason="All critical/important decisions are marked resolved."
                    if imp_decs
                    else "No unresolved critical or important decisions flagged.",
                )
            )
        else:
            resolved_cnt = len(imp_decs) - pending_imp
            earned = round(15 * (resolved_cnt / len(imp_decs))) if imp_decs else 0
            act = f"Resolve {pending_imp} pending important decision(s) with the client."
            actions.append(act)
            criteria.append(
                ReadinessCriterionOut(
                    key="important_decisions_resolved",
                    label="Important decisions resolved",
                    weight=15,
                    earned=earned,
                    status="partial" if resolved_cnt > 0 else "unmet",
                    reason=f"{pending_imp} of {len(imp_decs)} critical/important decision(s) remain unresolved.",
                    action_needed=act,
                )
            )

    # 5. Client review submitted (10 pts)
    if dec_status.submitted_reviews > 0:
        criteria.append(
            ReadinessCriterionOut(
                key="client_review_submitted",
                label="Client review submitted",
                weight=10,
                earned=10,
                status="met",
                reason=f"{dec_status.submitted_reviews} client review(s) submitted.",
            )
        )
    elif dec_status.published_reviews > 0:
        act = "Follow up with the client to submit the published Decision Inbox review."
        actions.append(act)
        criteria.append(
            ReadinessCriterionOut(
                key="client_review_submitted",
                label="Client review submitted",
                weight=10,
                earned=5,
                status="partial",
                reason=f"{dec_status.published_reviews} review(s) published and awaiting client submission.",
                action_needed=act,
            )
        )
    else:
        act = "Generate and publish a Client Decision Inbox review."
        actions.append(act)
        criteria.append(
            ReadinessCriterionOut(
                key="client_review_submitted",
                label="Client review submitted",
                weight=10,
                earned=0,
                status="missing_data" if dec_status.total_reviews == 0 else "unmet",
                reason="No client review has been submitted yet.",
                action_needed=act,
            )
        )

    # 6. Approved project brief (15 pts)
    if brief_status.approved_versions > 0:
        criteria.append(
            ReadinessCriterionOut(
                key="approved_project_brief",
                label="Approved project brief baseline",
                weight=15,
                earned=15,
                status="met",
                reason=f"Brief v{brief_status.latest_approved_version} approved"
                + (f" by {brief_status.latest_approved_by}." if brief_status.latest_approved_by else "."),
            )
        )
    elif brief_status.published_versions > 0:
        act = "Await client approval of the published project brief."
        actions.append(act)
        criteria.append(
            ReadinessCriterionOut(
                key="approved_project_brief",
                label="Approved project brief baseline",
                weight=15,
                earned=7,
                status="partial",
                reason="Project brief has been sent for approval, pending client sign-off.",
                action_needed=act,
            )
        )
    elif brief_status.draft_versions > 0 or brief_status.changes_requested_versions > 0:
        act = "Finalize and publish the draft project brief for client approval."
        actions.append(act)
        criteria.append(
            ReadinessCriterionOut(
                key="approved_project_brief",
                label="Approved project brief baseline",
                weight=15,
                earned=4,
                status="partial",
                reason="Brief exists but has not yet been approved by the client.",
                action_needed=act,
            )
        )
    else:
        act = "Generate a Project Brief and obtain client approval."
        actions.append(act)
        criteria.append(
            ReadinessCriterionOut(
                key="approved_project_brief",
                label="Approved project brief baseline",
                weight=15,
                earned=0,
                status="missing_data",
                reason="No project brief has been created yet.",
                action_needed=act,
            )
        )

    # 7. High-priority risks & pending scope changes (10 pts = 5 + 5)
    risk_pts = 0
    sc_pts = 0
    sub_reasons = []
    sub_actions = []

    if not analysis:
        sub_reasons.append("Risks not assessed before requirement analysis.")
    elif risk_overview.high_priority_total == 0:
        risk_pts = 5
        sub_reasons.append("No unresolved high/critical risks.")
    else:
        sub_reasons.append(f"{risk_overview.high_priority_total} unresolved high/critical risk(s).")
        sub_actions.append(f"Mitigate or resolve {risk_overview.high_priority_total} high/critical risk(s) in Risk Radar.")

    pending_sc_count = sum(1 for c in scope_changes if c.status in _PENDING_CHANGE_STATUSES and not c.is_revoked)
    if pending_sc_count == 0:
        sc_pts = 5
        sub_reasons.append("No pending scope changes.")
    else:
        sub_reasons.append(f"{pending_sc_count} pending scope change request(s).")
        sub_actions.append(f"Resolve {pending_sc_count} pending scope change request(s).")

    earned_7 = risk_pts + sc_pts
    status_7 = "missing_data" if (not analysis and not scope_changes) else (
        "met" if earned_7 == 10 else ("partial" if earned_7 > 0 else "unmet")
    )
    act_7 = " ".join(sub_actions) if sub_actions else None
    actions.extend(sub_actions)
    criteria.append(
        ReadinessCriterionOut(
            key="risks_and_pending_changes",
            label="Unresolved risks & pending scope changes",
            weight=10,
            earned=earned_7,
            status=status_7,
            reason=" ".join(sub_reasons),
            action_needed=act_7,
        )
    )

    score = sum(c.earned for c in criteria)

    if score >= 85:
        level = "Ready for Development"
    elif score >= 65:
        level = "Almost Ready"
    elif score >= 35:
        level = "Needs Clarification"
    else:
        level = "Not Ready"

    capped = False
    guardrail_note = None
    if level == "Ready for Development":
        if brief_status.approved_versions == 0:
            level = "Almost Ready"
            capped = True
            guardrail_note = "Capped at 'Almost Ready' because no client-approved Project Brief exists yet."
        elif req_health.open_critical_missing > 0:
            level = "Almost Ready"
            capped = True
            guardrail_note = (
                f"Capped at 'Almost Ready' because {req_health.open_critical_missing} critical "
                "missing-information item(s) remain open."
            )

    return ProjectReadinessOut(
        score=score,
        level=level,
        capped_by_guardrail=capped,
        guardrail_note=guardrail_note,
        disclaimer=READINESS_DISCLAIMER,
        criteria=criteria,
        outstanding_actions=actions,
    )


# === DEDUPLICATED CHRONOLOGICAL ACTIVITY TIMELINE ===

def _build_activity_timeline(snap: dict) -> list[ActivityEventOut]:
    seen: set[str] = set()
    events: list[ActivityEventOut] = []

    def add(key: str, module: str, event_type: str, desc: str, actor: str, ts: datetime | None) -> None:
        if not ts or key in seen:
            return
        seen.add(key)
        events.append(
            ActivityEventOut(
                event_key=key,
                module=module,
                event_type=event_type,
                description=desc,
                actor_type=actor,
                timestamp=ts,
            )
        )

    project: Project = snap["project"]
    add(
        f"project:created:{project.id}",
        "Project Workspace",
        "project_created",
        f"Project '{project.project_name}' ({project.project_code}) created with original client request preserved verbatim.",
        "freelancer",
        project.created_at,
    )

    for a in snap["all_analyses"]:
        lang_tag = (a.analysis_language or "en").upper()
        add(
            f"analysis:created:{a.id}",
            "Requirement Intelligence",
            "requirements_analyzed",
            f"Requirement analysis v{a.analysis_version} saved ({a.ai_provider or 'provider'}, {lang_tag}).",
            "system",
            a.created_at,
        )

    for rr in snap["req_reviews"]:
        add(
            f"req_review:{rr.id}",
            "Validation & Scope",
            "requirement_reviewed",
            f"Requirement '{rr.original_ai_title}' reviewed: {rr.review_decision.replace('_', ' ')}.",
            "freelancer",
            rr.created_at,
        )

    for sa in snap["scope_audits"]:
        add(
            f"scope_audit:{sa.id}",
            "Validation & Scope",
            sa.action,
            sa.summary,
            "freelancer",
            sa.created_at,
        )

    for bp in snap["blueprints"]:
        add(
            f"blueprint:{bp.id}",
            "Project Understanding",
            "blueprint_generated",
            f"Proposed project blueprint v{bp.version} generated.",
            "system",
            bp.created_at,
        )

    for rk in snap["risks"]:
        add(
            f"risk:created:{rk.id}",
            "Risk Radar",
            "risk_created",
            f"Risk '{rk.title}' recorded (score {rk.priority_score}/125, {rk.severity}).",
            rk.origin,
            rk.created_at,
        )

    for rev in snap["reviews"]:
        for ev in rev.audit_events or []:
            add(
                f"client_review_audit:{ev.id}",
                "Client Decision Inbox",
                ev.action,
                f"Client review v{rev.review_version}: {ev.action.replace('_', ' ')}.",
                ev.actor_type,
                ev.created_at,
            )

    for brief in snap["briefs"]:
        for ev in brief.audit_events or []:
            add(
                f"brief_audit:{ev.id}",
                "Project Brief & Approval",
                ev.action,
                f"Project brief v{brief.brief_version}: {ev.action.replace('_', ' ')}.",
                ev.actor_type,
                ev.created_at,
            )

    for sc in snap["scope_changes"]:
        for ev in sc.audit_events or []:
            add(
                f"sc_audit:{ev.id}",
                "Scope Change Management",
                ev.action,
                f"{sc.change_code} ({sc.title}): {ev.action.replace('_', ' ')}.",
                ev.actor_type,
                ev.created_at,
            )

    for est in snap.get("estimations", []):
        adj_note = " (manually adjusted)" if est.is_manually_adjusted else ""
        add(
            f"estimation:{est.id}",
            "Project Estimation",
            "estimation_generated",
            f"Indicative estimate v{est.estimation_version} saved ({est.total_hours_expected}h, {est.duration_days_expected} days){adj_note}.",
            "freelancer",
            est.created_at,
        )

    for nl in snap.get("notifications", []):
        add(
            f"notification:{nl.id}",
            "Notifications",
            f"notification_{nl.status}",
            f"{nl.channel.capitalize()} ({nl.event_type.replace('_', ' ')}) to {nl.recipient}: {nl.status.replace('_', ' ')}.",
            "freelancer",
            nl.created_at,
        )

    events.sort(key=lambda e: _as_utc(e.timestamp), reverse=True)
    return events


# === PUBLIC SERVICE FUNCTIONS ===

def get_project_monitoring(db: Session, user_id: int, project_id: int) -> ProjectMonitoringOut:
    snap = _load_project_snapshot(db, user_id, project_id)
    project: Project = snap["project"]
    analysis: RequirementAnalysis | None = snap["analysis"]

    req_health = _build_requirement_health(analysis)
    dec_status = _build_decision_status(snap["reviews"])
    brief_status = _build_brief_status(snap["briefs"])
    sc_overview = _build_scope_change_overview(snap["scope_changes"])
    risk_overview = _build_risk_overview(snap["risks"])
    readiness = compute_project_readiness(
        analysis, req_health, dec_status, brief_status, sc_overview, risk_overview, snap["scope_changes"]
    )
    timeline = _build_activity_timeline(snap)

    overview = ProjectOverviewOut(
        project_id=project.id,
        project_code=project.project_code,
        project_name=project.project_name,
        client_name=project.client.client_name if project.client else None,
        category=project.category,
        status=project.status,
        created_at=project.created_at,
        latest_approved_brief_version=brief_status.latest_approved_version,
        last_activity_at=timeline[0].timestamp if timeline else project.updated_at,
        readiness_level=readiness.level,
        readiness_score=readiness.score,
    )

    return ProjectMonitoringOut(
        overview=overview,
        requirement_health=req_health,
        decision_status=dec_status,
        brief_approval=brief_status,
        scope_changes=sc_overview,
        risk_overview=risk_overview,
        readiness=readiness,
        recent_activity=timeline[:15],
        generated_at=_utcnow(),
    )


def get_project_activity(
    db: Session, user_id: int, project_id: int, limit: int = 100
) -> list[ActivityEventOut]:
    snap = _load_project_snapshot(db, user_id, project_id)
    return _build_activity_timeline(snap)[:limit]


def build_project_report(
    db: Session, user_id: int, project_id: int, report_type: str
) -> ProjectReportOut:
    snap = _load_project_snapshot(db, user_id, project_id)
    project: Project = snap["project"]
    analysis: RequirementAnalysis | None = snap["analysis"]

    req_health = _build_requirement_health(analysis)
    dec_status = _build_decision_status(snap["reviews"])
    brief_status = _build_brief_status(snap["briefs"])
    sc_overview = _build_scope_change_overview(snap["scope_changes"])
    risk_overview = _build_risk_overview(snap["risks"])
    readiness = compute_project_readiness(
        analysis, req_health, dec_status, brief_status, sc_overview, risk_overview, snap["scope_changes"]
    )
    timeline = _build_activity_timeline(snap)

    if report_type == "clarity":
        title = "Project Clarity Report"
        reqs = list(analysis.requirements or []) if analysis else []
        sections = {
            "original_request": project.original_request,
            "summary": req_health.model_dump(),
            "confirmed_requirements": [
                {"title": r.title, "category": r.category, "source_phrase": r.source_phrase, "review_status": r.review_status}
                for r in reqs
                if r.classification == "confirmed"
            ],
            "unresolved_requirements": [
                {"title": r.title, "classification": r.classification, "reason": r.reason, "review_status": r.review_status}
                for r in reqs
                if r.classification in {"unclear", "missing", "review"}
            ],
            "missing_information": [
                {"title": m.title, "priority": m.priority, "status": m.status, "suggested_question": m.suggested_question}
                for m in (analysis.missing_information or [])
            ] if analysis else [],
            "important_decisions": [
                {"title": d.title, "priority": d.priority, "status": d.status, "reason": d.reason}
                for d in (analysis.important_decisions or [])
            ] if analysis else [],
            "validation_findings": [
                {"title": s.title, "boundary": s.boundary, "status": s.status, "evidence_status": s.evidence_status}
                for s in snap["scope_items"]
            ],
        }
    elif report_type == "scope_approval":
        title = "Scope & Approval Report"
        latest_approved = next((b for b in snap["briefs"] if b.status == "approved"), None)
        b_scope = (latest_approved.sections_json or {}).get("scope", {}) if latest_approved else {}
        sections = {
            "brief_status": brief_status.model_dump(mode="json"),
            "approved_baseline_version": latest_approved.brief_version if latest_approved else None,
            "approved_scope": b_scope.get("confirmed_requirements", []),
            "explicit_exclusions": [
                {"title": s.title, "description": s.description, "origin": s.origin}
                for s in snap["scope_items"]
                if s.boundary == "explicitly_excluded"
            ],
            "assumptions": [
                {"title": s.title, "status": s.status, "origin": s.origin}
                for s in snap["scope_items"]
                if s.boundary == "proposed_assumption"
            ],
            "scope_change_summary": sc_overview.model_dump(),
            "scope_change_history": [
                {
                    "change_code": c.change_code,
                    "title": c.title,
                    "status": c.status,
                    "baseline_brief_version": c.baseline_brief_version,
                    "resulting_brief_id": c.resulting_brief_id,
                    "client_approver_name": c.client_approver_name,
                    "total_estimate": str(c.estimate.total_estimate) if c.estimate and c.estimate.total_estimate is not None else None,
                    "currency": c.estimate.currency if c.estimate else None,
                    "additional_days": c.estimate.additional_days if c.estimate else None,
                }
                for c in snap["scope_changes"]
            ],
        }
    elif report_type == "risk_readiness":
        title = "Risk & Readiness Report"
        sections = {
            "readiness": readiness.model_dump(),
            "risk_overview": risk_overview.model_dump(),
            "all_risks": [
                {
                    "title": r.title,
                    "category": r.category,
                    "impact": r.impact,
                    "uncertainty": r.uncertainty,
                    "dependency": r.dependency,
                    "priority_score": r.priority_score,
                    "severity": r.severity,
                    "status": r.status,
                    "mitigation": r.mitigation,
                }
                for r in snap["risks"]
            ],
        }
    else:
        title = "Project Activity Report"
        sections = {
            "decision_status": dec_status.model_dump(),
            "brief_status": brief_status.model_dump(mode="json"),
            "scope_change_summary": sc_overview.model_dump(),
            "events": [e.model_dump(mode="json") for e in timeline],
        }

    return ProjectReportOut(
        report_type=report_type,
        title=title,
        generated_at=_utcnow(),
        project_id=project.id,
        project_code=project.project_code,
        project_name=project.project_name,
        client_name=project.client.client_name if project.client else None,
        project_status=project.status,
        disclaimer=REPORT_DISCLAIMER,
        sections=sections,
    )


def export_report_csv(
    db: Session, user_id: int, project_id: int, report_type: str
) -> tuple[str, str]:
    report = build_project_report(db, user_id, project_id, report_type)
    buf = io.StringIO()
    writer = csv.writer(buf)

    if report_type == "clarity":
        writer.writerow(["Section", "Title", "Classification/Priority", "Status", "Detail"])
        for r in report.sections["confirmed_requirements"]:
            writer.writerow([_csv_safe("Confirmed Requirement"), _csv_safe(r["title"]), _csv_safe(r["category"]), _csv_safe(r["review_status"]), _csv_safe(r["source_phrase"])])
        for r in report.sections["unresolved_requirements"]:
            writer.writerow([_csv_safe("Unresolved Requirement"), _csv_safe(r["title"]), _csv_safe(r["classification"]), _csv_safe(r["review_status"]), _csv_safe(r["reason"])])
        for m in report.sections["missing_information"]:
            writer.writerow([_csv_safe("Missing Information"), _csv_safe(m["title"]), _csv_safe(m["priority"]), _csv_safe(m["status"]), _csv_safe(m["suggested_question"])])
    elif report_type == "scope_approval":
        writer.writerow(["Change Code", "Title", "Status", "Baseline Version", "Approver", "Estimate", "Currency", "Additional Days"])
        for c in report.sections["scope_change_history"]:
            writer.writerow([
                _csv_safe(c["change_code"]),
                _csv_safe(c["title"]),
                _csv_safe(c["status"]),
                _csv_safe(c["baseline_brief_version"]),
                _csv_safe(c["client_approver_name"]),
                _csv_safe(c["total_estimate"]),
                _csv_safe(c["currency"]),
                _csv_safe(c["additional_days"]),
            ])
    elif report_type == "risk_readiness":
        writer.writerow(["Title", "Category", "Impact", "Uncertainty", "Dependency", "Score (/125)", "Severity", "Status", "Mitigation"])
        for r in report.sections["all_risks"]:
            writer.writerow([
                _csv_safe(r["title"]),
                _csv_safe(r["category"]),
                _csv_safe(r["impact"]),
                _csv_safe(r["uncertainty"]),
                _csv_safe(r["dependency"]),
                _csv_safe(r["priority_score"]),
                _csv_safe(r["severity"]),
                _csv_safe(r["status"]),
                _csv_safe(r["mitigation"]),
            ])
    else:
        writer.writerow(["Timestamp", "Module", "Event Type", "Actor", "Description"])
        for e in report.sections["events"]:
            writer.writerow([
                _csv_safe(e["timestamp"]),
                _csv_safe(e["module"]),
                _csv_safe(e["event_type"]),
                _csv_safe(e["actor_type"]),
                _csv_safe(e["description"]),
            ])

    filename = f"briefready-{report.project_code.lower()}-{report_type}.csv"
    return filename, buf.getvalue()
