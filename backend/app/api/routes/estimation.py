from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.database.connection import get_db
from app.models.user import User
from app.schemas.estimation import (
    AdjustEstimationRequest,
    EstimationOut,
    EstimationSummaryOut,
    GenerateEstimationRequest,
)
from app.services import estimation_service

router = APIRouter(prefix="/projects/{project_id}/estimations", tags=["Project Estimation"])


@router.post("/generate", response_model=EstimationOut, status_code=status.HTTP_201_CREATED)
def generate_project_estimation(
    project_id: int,
    payload: GenerateEstimationRequest = GenerateEstimationRequest(),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return estimation_service.generate_estimation(
        db,
        current_user.id,
        project_id,
        hourly_rate=payload.hourly_rate,
        currency=payload.currency,
        hours_per_day=payload.hours_per_day,
        contingency_percent=payload.contingency_percent,
    )


@router.get("", response_model=list[EstimationSummaryOut])
def list_project_estimations(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return estimation_service.list_estimations(db, current_user.id, project_id)


@router.get("/latest", response_model=EstimationOut | None)
def get_latest_project_estimation(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return estimation_service.get_latest_estimation(db, current_user.id, project_id)


@router.get("/{estimation_id}", response_model=EstimationOut)
def get_project_estimation(
    project_id: int,
    estimation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return estimation_service.get_estimation(db, current_user.id, project_id, estimation_id)


@router.patch("/{estimation_id}", response_model=EstimationOut)
def adjust_project_estimation(
    project_id: int,
    estimation_id: int,
    payload: AdjustEstimationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return estimation_service.adjust_estimation(
        db, current_user.id, project_id, estimation_id, payload
    )


@router.get("/{estimation_id}/export-csv")
def export_project_estimation_csv(
    project_id: int,
    estimation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    filename, content = estimation_service.export_estimation_csv(
        db, current_user.id, project_id, estimation_id
    )
    return Response(
        content=content,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.delete("/{estimation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project_estimation(
    project_id: int,
    estimation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    estimation_service.delete_estimation(db, current_user.id, project_id, estimation_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
