import secrets
from fastapi import HTTPException, status
from sqlalchemy import desc, func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.models.brief import ProjectBrief
from app.models.client import Client
from app.models.client_review import ClientReview
from app.models.project import Project
from app.models.scope_change import ScopeChangeRequest
from app.schemas.dashboard import ActivityEvent, DashboardSummary, StatusCount
from app.schemas.project import ProjectCreate, ProjectOut, ProjectUpdate


def _generate_project_code(db: Session) -> str:
    for _ in range(10):
        suffix = secrets.randbelow(90000) + 10000
        code = f"PRJ-{suffix}"
        exists = db.scalar(select(Project.id).where(Project.project_code == code))
        if not exists:
            return code
    return f"PRJ-{secrets.token_hex(4).upper()}"


def _get_or_create_client(
    db: Session,
    user_id: int,
    client_name: str,
    client_email: str | None,
    client_phone: str | None = None,
    *,
    update_email: bool = False,
    update_phone: bool = False,
) -> Client:
    existing = db.scalar(
        select(Client).where(
            Client.user_id == user_id,
            func.lower(Client.client_name) == client_name.strip().lower(),
        )
    )
    if existing:
        if update_email:
            existing.client_email = str(client_email).strip().lower() if client_email else None
        elif client_email:
            existing.client_email = str(client_email).strip().lower()
        if update_phone:
            existing.client_phone = client_phone.strip() if client_phone else None
        elif client_phone:
            existing.client_phone = client_phone.strip()
        return existing

    client = Client(
        user_id=user_id,
        client_name=client_name.strip(),
        client_email=str(client_email).strip().lower() if client_email else None,
        client_phone=client_phone.strip() if client_phone else None,
    )
    db.add(client)
    db.flush()
    return client


def create_project(db: Session, user_id: int, payload: ProjectCreate) -> Project:
    client = _get_or_create_client(
        db,
        user_id=user_id,
        client_name=payload.client_name,
        client_email=str(payload.client_email) if payload.client_email else None,
        client_phone=payload.client_phone,
    )
    project = Project(
        project_code=_generate_project_code(db),
        user_id=user_id,
        client_id=client.id,
        project_name=payload.project_name,
        category=payload.category,
        original_request=payload.original_request,
        deadline=payload.deadline,
        estimated_budget=payload.estimated_budget,
        currency=payload.currency,
        additional_notes=payload.additional_notes.strip() if payload.additional_notes else None,
        status="Intake Captured",
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return db.scalar(
        select(Project).options(joinedload(Project.client)).where(Project.id == project.id)
    )


def list_projects(
    db: Session,
    user_id: int,
    search: str | None = None,
    status_filter: str | None = None,
) -> list[Project]:
    stmt = (
        select(Project)
        .options(joinedload(Project.client))
        .where(Project.user_id == user_id)
    )
    if status_filter and status_filter != "All Statuses":
        stmt = stmt.where(Project.status == status_filter)
    if search and search.strip():
        like_term = f"%{search.strip()}%"
        stmt = stmt.outerjoin(Client, Project.client_id == Client.id).where(
            or_(
                Project.project_name.ilike(like_term),
                Project.project_code.ilike(like_term),
                Project.category.ilike(like_term),
                Client.client_name.ilike(like_term),
            )
        )
    stmt = stmt.order_by(desc(Project.updated_at), desc(Project.id))
    return list(db.scalars(stmt).unique().all())


def get_project_for_user(db: Session, user_id: int, project_id: int) -> Project:
    project = db.scalar(
        select(Project)
        .options(joinedload(Project.client))
        .where(Project.id == project_id, Project.user_id == user_id)
    )
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found.",
        )
    return project


def update_project(
    db: Session, user_id: int, project_id: int, payload: ProjectUpdate
) -> Project:
    project = get_project_for_user(db, user_id, project_id)
    data = payload.model_dump(exclude_unset=True)

    # Explicitly enforce immutability of original_request on ordinary updates
    data.pop("original_request", None)

    fields_set = payload.model_fields_set
    client_name = data.pop("client_name", None)
    client_email = data.pop("client_email", None)
    client_phone = data.pop("client_phone", None)
    has_email = "client_email" in fields_set
    has_phone = "client_phone" in fields_set
    if client_name is not None:
        client = _get_or_create_client(
            db,
            user_id=user_id,
            client_name=client_name,
            client_email=str(client_email) if client_email else None,
            client_phone=client_phone,
            update_email=has_email,
            update_phone=has_phone,
        )
        project.client_id = client.id
    elif project.client:
        if has_email:
            project.client.client_email = str(client_email).strip().lower() if client_email else None
        if has_phone:
            project.client.client_phone = client_phone.strip() if client_phone else None

    for field, value in data.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(project, field, value)

    db.commit()
    return get_project_for_user(db, user_id, project_id)


def delete_project(db: Session, user_id: int, project_id: int) -> None:
    project = get_project_for_user(db, user_id, project_id)
    db.delete(project)
    db.commit()


def build_dashboard_summary(db: Session, user_id: int) -> DashboardSummary:
    projects = list_projects(db, user_id=user_id)
    total = len(projects)
    completed = sum(1 for p in projects if p.status == "Completed")
    awaiting = sum(1 for p in projects if p.status == "Awaiting Client Review")
    active = sum(1 for p in projects if p.status not in {"Completed", "Archived"})

    counts: dict[str, int] = {}
    for p in projects:
        counts[p.status] = counts.get(p.status, 0) + 1
    breakdown = [StatusCount(status=k, count=v) for k, v in counts.items()]

    recent = [ProjectOut.model_validate(p) for p in projects[:6]]

    # Honest activity derived strictly from real database timestamps (no fabricated events)
    activity: list[ActivityEvent] = []
    for p in projects[:8]:
        is_updated = p.updated_at and p.created_at and (p.updated_at > p.created_at)
        activity.append(
            ActivityEvent(
                id=f"act-{p.id}-{'upd' if is_updated else 'crt'}",
                project_id=p.id,
                project_code=p.project_code,
                project_name=p.project_name,
                event=(
                    f"Project updated (current stage: {p.status})"
                    if is_updated
                    else "Project created and original client request preserved"
                ),
                timestamp=p.updated_at if is_updated else p.created_at,
            )
        )

    project_ids = [p.id for p in projects]
    pending_decisions_projects = 0
    pending_scope_changes_count = 0
    approved_briefs_count = 0
    clarification_project_ids: set[int] = {
        p.id for p in projects if p.status in {"Awaiting Client Review", "Changes Requested"}
    }
    if project_ids:
        pending_review_pids = db.scalars(
            select(func.distinct(ClientReview.project_id)).where(
                ClientReview.project_id.in_(project_ids),
                ClientReview.status.in_(["draft", "published"]),
            )
        ).all()
        pending_decisions_projects = len(pending_review_pids)
        clarification_project_ids.update(pending_review_pids)
        approved_briefs_count = (
            db.scalar(
                select(func.count(ProjectBrief.id)).where(
                    ProjectBrief.project_id.in_(project_ids),
                    ProjectBrief.status == "approved",
                )
            )
            or 0
        )
        pending_scope_changes_count = (
            db.scalar(
                select(func.count(ScopeChangeRequest.id)).where(
                    ScopeChangeRequest.project_id.in_(project_ids),
                    ScopeChangeRequest.status.in_(
                        ["draft", "analyzed", "reviewed", "estimated", "published", "clarification_requested"]
                    ),
                )
            )
            or 0
        )

    return DashboardSummary(
        total_projects=total,
        active_projects=active,
        completed_projects=completed,
        awaiting_client_review=awaiting,
        projects_requiring_clarification=len(clarification_project_ids),
        approved_briefs=approved_briefs_count,
        projects_with_pending_decisions=pending_decisions_projects,
        pending_scope_changes=pending_scope_changes_count,
        decisions_module_connected=True,
        scope_changes_module_connected=True,
        status_breakdown=breakdown,
        recently_updated_projects=recent,
        recent_activity=activity,
    )
