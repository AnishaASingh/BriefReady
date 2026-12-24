from fastapi import APIRouter, Depends, Request, Response, status
from fastapi.responses import HTMLResponse
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.database.connection import get_db
from app.models.user import User
from app.schemas.brief import (
    BriefShareOut,
    GenerateBriefRequest,
    ProjectBriefDetailOut,
    ProjectBriefSummaryOut,
    PublicBriefApproveRequest,
    PublicBriefOut,
    PublicBriefRequestChangesRequest,
    PublishBriefRequest,
    ReconciliationItemOut,
    ReconciliationUpsertRequest,
    UpdateBriefRequest,
)
from app.services import brief_service
from app.utils.rate_limit import public_review_rate_limiter

router = APIRouter(prefix="/projects/{project_id}", tags=["Project Brief & Approval"])


@router.get("/reconciliation", response_model=list[ReconciliationItemOut])
def get_reconciliation(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return brief_service.list_reconciliation_items(db, current_user.id, project_id)


@router.put("/reconciliation/{response_id}", response_model=ReconciliationItemOut)
def reconcile_response(
    project_id: int,
    response_id: int,
    payload: ReconciliationUpsertRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return brief_service.upsert_reconciliation(db, current_user.id, project_id, response_id, payload)


@router.post("/briefs/generate", response_model=ProjectBriefDetailOut, status_code=status.HTTP_201_CREATED)
def generate_brief(
    project_id: int,
    payload: GenerateBriefRequest = GenerateBriefRequest(),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return brief_service.generate_project_brief(db, current_user.id, project_id, payload)


@router.get("/briefs", response_model=list[ProjectBriefSummaryOut])
def list_briefs(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return brief_service.list_project_briefs(db, current_user.id, project_id)


@router.get("/briefs/{brief_id}", response_model=ProjectBriefDetailOut)
def get_brief(
    project_id: int,
    brief_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return brief_service.get_project_brief_detail(db, current_user.id, project_id, brief_id)


@router.patch("/briefs/{brief_id}", response_model=ProjectBriefDetailOut)
def update_brief(
    project_id: int,
    brief_id: int,
    payload: UpdateBriefRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return brief_service.update_project_brief(db, current_user.id, project_id, brief_id, payload)


@router.post("/briefs/{brief_id}/publish", response_model=BriefShareOut)
def publish_brief(
    project_id: int,
    brief_id: int,
    payload: PublishBriefRequest = PublishBriefRequest(),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return brief_service.publish_project_brief(
        db, current_user.id, project_id, brief_id, payload.expires_in_days
    )


@router.post("/briefs/{brief_id}/regenerate-link", response_model=BriefShareOut)
def regenerate_brief_link(
    project_id: int,
    brief_id: int,
    payload: PublishBriefRequest = PublishBriefRequest(),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return brief_service.regenerate_brief_link(
        db, current_user.id, project_id, brief_id, payload.expires_in_days
    )


@router.post("/briefs/{brief_id}/revoke", response_model=ProjectBriefDetailOut)
def revoke_brief(
    project_id: int,
    brief_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return brief_service.revoke_project_brief(db, current_user.id, project_id, brief_id)


@router.get("/briefs/{brief_id}/export-html", response_class=HTMLResponse)
def export_brief_html(
    project_id: int,
    brief_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = brief_service.render_brief_export_html(db, current_user.id, project_id, brief_id)
    return Response(
        content=doc,
        media_type="text/html; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="briefready-brief-{brief_id}.html"'},
    )


# === Public Token-Authorized Brief Approval Routes ===
public_router = APIRouter(prefix="/public/briefs", tags=["Public Brief Approval"])


def _rate_limit(request: Request, token: str) -> None:
    ip = request.client.host if request.client else "unknown"
    public_review_rate_limiter.check(f"brief:{ip}:{token[:10]}")


@public_router.get("/{token}", response_model=PublicBriefOut)
def read_public_brief(token: str, request: Request, db: Session = Depends(get_db)):
    _rate_limit(request, token)
    return brief_service.get_public_brief(db, token)


@public_router.post("/{token}/approve", response_model=PublicBriefOut)
def approve_brief(
    token: str,
    payload: PublicBriefApproveRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    _rate_limit(request, token)
    return brief_service.approve_public_brief(
        db, token, payload.approver_name, payload.approval_note
    )


@public_router.post("/{token}/request-changes", response_model=PublicBriefOut)
def request_changes_brief(
    token: str,
    payload: PublicBriefRequestChangesRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    _rate_limit(request, token)
    return brief_service.request_changes_public_brief(db, token, payload.comment)
