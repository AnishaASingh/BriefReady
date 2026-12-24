from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.database.connection import get_db
from app.models.user import User
from app.schemas.scope_change import (
    PublicApproveScopeChangeRequest,
    PublicClarifyScopeChangeRequest,
    PublicRejectScopeChangeRequest,
    PublicScopeChangeOut,
    PublishScopeChangeRequest,
    ScopeChangeAuditOut,
    ScopeChangeCreateRequest,
    ScopeChangeDetailOut,
    ScopeChangeEstimateRequest,
    ScopeChangeItemUpdate,
    ScopeChangeReviewRequest,
    ScopeChangeShareOut,
    ScopeChangeSummaryOut,
)
from app.services import scope_change_service
from app.utils.rate_limit import public_review_rate_limiter

router = APIRouter(prefix="/projects/{project_id}/scope-changes", tags=["Scope Changes"])


@router.post("", response_model=ScopeChangeDetailOut, status_code=status.HTTP_201_CREATED)
def create_scope_change(
    project_id: int,
    payload: ScopeChangeCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return scope_change_service.create_scope_change(db, current_user.id, project_id, payload)


@router.get("", response_model=list[ScopeChangeSummaryOut])
def list_scope_changes(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return scope_change_service.list_scope_changes(db, current_user.id, project_id)


@router.get("/{change_id}", response_model=ScopeChangeDetailOut)
def get_scope_change(
    project_id: int,
    change_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return scope_change_service.get_scope_change_detail(db, current_user.id, project_id, change_id)


@router.post("/{change_id}/analyze", response_model=ScopeChangeDetailOut)
def analyze_scope_change(
    project_id: int,
    change_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return scope_change_service.analyze_scope_change(db, current_user.id, project_id, change_id)


@router.patch("/{change_id}/items/{item_id}", response_model=ScopeChangeDetailOut)
def patch_scope_change_item(
    project_id: int,
    change_id: int,
    item_id: int,
    payload: ScopeChangeItemUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return scope_change_service.update_change_item(
        db, current_user.id, project_id, change_id, item_id, payload
    )


@router.post("/{change_id}/review", response_model=ScopeChangeDetailOut)
def review_scope_change(
    project_id: int,
    change_id: int,
    payload: ScopeChangeReviewRequest = ScopeChangeReviewRequest(),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return scope_change_service.complete_freelancer_review(
        db, current_user.id, project_id, change_id, payload.note
    )


@router.put("/{change_id}/estimate", response_model=ScopeChangeDetailOut)
def estimate_scope_change(
    project_id: int,
    change_id: int,
    payload: ScopeChangeEstimateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return scope_change_service.save_estimate(db, current_user.id, project_id, change_id, payload)


@router.post("/{change_id}/publish", response_model=ScopeChangeShareOut)
def publish_scope_change(
    project_id: int,
    change_id: int,
    payload: PublishScopeChangeRequest = PublishScopeChangeRequest(),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return scope_change_service.publish_scope_change(
        db, current_user.id, project_id, change_id, payload.expires_in_days
    )


@router.post("/{change_id}/revoke", response_model=ScopeChangeDetailOut)
def revoke_scope_change(
    project_id: int,
    change_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return scope_change_service.revoke_scope_change(db, current_user.id, project_id, change_id)


@router.get("/{change_id}/audit", response_model=list[ScopeChangeAuditOut])
def get_scope_change_audit(
    project_id: int,
    change_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    detail = scope_change_service.get_scope_change_detail(db, current_user.id, project_id, change_id)
    return detail.audit_events


# === Public Token-Authorized Client Change Approval Routes ===
public_router = APIRouter(prefix="/public/scope-change-reviews", tags=["Public Scope Change Review"])


def _rate_limit(request: Request, token: str) -> None:
    ip = request.client.host if request.client else "unknown"
    public_review_rate_limiter.check(f"sc:{ip}:{token[:10]}")


@public_router.get("/{token}", response_model=PublicScopeChangeOut)
def read_public_scope_change(token: str, request: Request, db: Session = Depends(get_db)):
    _rate_limit(request, token)
    return scope_change_service.get_public_scope_change(db, token)


@public_router.post("/{token}/approve", response_model=PublicScopeChangeOut)
def approve_public_scope_change(
    token: str,
    payload: PublicApproveScopeChangeRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    _rate_limit(request, token)
    return scope_change_service.approve_public_scope_change(
        db, token, payload.approver_name, payload.note, payload.approved_item_keys
    )


@public_router.post("/{token}/reject", response_model=PublicScopeChangeOut)
def reject_public_scope_change(
    token: str,
    payload: PublicRejectScopeChangeRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    _rate_limit(request, token)
    return scope_change_service.reject_public_scope_change(db, token, payload.reason)


@public_router.post("/{token}/request-clarification", response_model=PublicScopeChangeOut)
def clarify_public_scope_change(
    token: str,
    payload: PublicClarifyScopeChangeRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    _rate_limit(request, token)
    return scope_change_service.request_clarification_public_scope_change(
        db, token, payload.comment
    )
