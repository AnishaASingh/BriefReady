from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.database.connection import get_db
from app.models.user import User
from app.schemas.validation import (
    RequirementReviewCreate,
    RequirementReviewOut,
    ScopeAuditOut,
    ScopeItemCreate,
    ScopeItemOut,
    ScopeItemUpdate,
    ValidationOverviewOut,
)
from app.services import validation_service

router = APIRouter(prefix="/projects/{project_id}", tags=["Validation & Scope"])


@router.get("/validation", response_model=ValidationOverviewOut)
def get_validation_overview(
    project_id: int,
    version: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return validation_service.get_validation_overview(db, current_user.id, project_id, version=version)


@router.post(
    "/validation/requirements/{requirement_id}/review",
    response_model=RequirementReviewOut,
    status_code=status.HTTP_201_CREATED,
)
def review_requirement(
    project_id: int,
    requirement_id: int,
    payload: RequirementReviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return validation_service.submit_requirement_review(
        db, current_user.id, project_id, requirement_id, payload
    )


@router.get(
    "/validation/requirements/{requirement_id}/reviews",
    response_model=list[RequirementReviewOut],
)
def get_requirement_reviews(
    project_id: int,
    requirement_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = validation_service.list_requirement_reviews(
        db, current_user.id, project_id, requirement_id
    )
    return [RequirementReviewOut.model_validate(r) for r in rows]


@router.post("/scope-items", response_model=ScopeItemOut, status_code=status.HTTP_201_CREATED)
def create_scope_item(
    project_id: int,
    payload: ScopeItemCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return validation_service.create_scope_item(db, current_user.id, project_id, payload)


@router.patch("/scope-items/{item_id}", response_model=ScopeItemOut)
def update_scope_item(
    project_id: int,
    item_id: int,
    payload: ScopeItemUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return validation_service.update_scope_item(db, current_user.id, project_id, item_id, payload)


@router.delete("/scope-items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_scope_item(
    project_id: int,
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    validation_service.delete_scope_item(db, current_user.id, project_id, item_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/validation/audit", response_model=list[ScopeAuditOut])
def get_validation_audit(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = validation_service.list_audit_history(db, current_user.id, project_id)
    return [ScopeAuditOut.model_validate(r) for r in rows]
