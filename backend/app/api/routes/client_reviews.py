from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.database.connection import get_db
from app.models.user import User
from app.schemas.client_review import (
    ClientReviewDetailOut,
    ClientReviewShareOut,
    ClientReviewSummaryOut,
    ClientReviewUpdateRequest,
    GenerateReviewRequest,
    PublicClientReviewOut,
    PublishReviewRequest,
    ReviewAuditOut,
    ReviewDecisionOut,
    SavePublicResponsesRequest,
    SubmitPublicReviewOut,
    SubmitPublicReviewRequest,
)
from app.services import client_review_service
from app.utils.rate_limit import public_review_rate_limiter

# === Authenticated Freelancer Routes ===
router = APIRouter(prefix="/projects/{project_id}/client-reviews", tags=["Client Reviews"])


@router.post("/generate", response_model=ClientReviewDetailOut, status_code=status.HTTP_201_CREATED)
def generate_review(
    project_id: int,
    payload: GenerateReviewRequest = GenerateReviewRequest(),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return client_review_service.generate_client_review(db, current_user.id, project_id, payload)


@router.get("", response_model=list[ClientReviewSummaryOut])
def list_reviews(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return client_review_service.list_client_reviews(db, current_user.id, project_id)


@router.get("/{review_id}", response_model=ClientReviewDetailOut)
def get_review(
    project_id: int,
    review_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return client_review_service.get_client_review_detail(db, current_user.id, project_id, review_id)


@router.patch("/{review_id}", response_model=ClientReviewDetailOut)
def update_review(
    project_id: int,
    review_id: int,
    payload: ClientReviewUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return client_review_service.update_client_review(
        db, current_user.id, project_id, review_id, payload
    )


@router.post("/{review_id}/publish", response_model=ClientReviewShareOut)
def publish_review(
    project_id: int,
    review_id: int,
    payload: PublishReviewRequest = PublishReviewRequest(),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return client_review_service.publish_client_review(
        db, current_user.id, project_id, review_id, payload.expires_in_days
    )


@router.post("/{review_id}/revoke", response_model=ClientReviewDetailOut)
def revoke_review(
    project_id: int,
    review_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return client_review_service.revoke_client_review(db, current_user.id, project_id, review_id)


@router.post("/{review_id}/regenerate-link", response_model=ClientReviewShareOut)
def regenerate_link(
    project_id: int,
    review_id: int,
    payload: PublishReviewRequest = PublishReviewRequest(),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return client_review_service.regenerate_client_review_link(
        db, current_user.id, project_id, review_id, payload.expires_in_days
    )


@router.get("/{review_id}/responses", response_model=list[ReviewDecisionOut])
def get_review_responses(
    project_id: int,
    review_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    detail = client_review_service.get_client_review_detail(db, current_user.id, project_id, review_id)
    return detail.decisions


@router.get("/{review_id}/audit", response_model=list[ReviewAuditOut])
def get_review_audit(
    project_id: int,
    review_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    detail = client_review_service.get_client_review_detail(db, current_user.id, project_id, review_id)
    return detail.audit_events


# === Public Token-Authorized Client Routes (No JWT required) ===
public_router = APIRouter(prefix="/public/client-reviews", tags=["Public Client Review"])


def _rate_limit(request: Request, token: str) -> None:
    ip = request.client.host if request.client else "unknown"
    public_review_rate_limiter.check(f"{ip}:{token[:10]}")


@public_router.get("/{token}", response_model=PublicClientReviewOut)
def read_public_review(
    token: str,
    request: Request,
    db: Session = Depends(get_db),
):
    _rate_limit(request, token)
    return client_review_service.get_public_review(db, token)


@public_router.put("/{token}/responses", response_model=PublicClientReviewOut)
def save_public_review_responses(
    token: str,
    payload: SavePublicResponsesRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    _rate_limit(request, token)
    return client_review_service.save_public_responses(db, token, payload.responses)


@public_router.post("/{token}/submit", response_model=SubmitPublicReviewOut)
def submit_public_review(
    token: str,
    payload: SubmitPublicReviewRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    _rate_limit(request, token)
    return client_review_service.submit_public_review(db, token, payload.responses)
