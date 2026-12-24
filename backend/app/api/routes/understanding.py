from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.database.connection import get_db
from app.models.user import User
from app.schemas.understanding import (
    RiskCreate,
    RiskOut,
    RiskUpdate,
    UnderstandingOverviewOut,
)
from app.services import understanding_service

router = APIRouter(prefix="/projects/{project_id}", tags=["Project Understanding & Risk Radar"])


@router.get("/understanding", response_model=UnderstandingOverviewOut)
def get_understanding(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return understanding_service.get_understanding_overview(db, current_user.id, project_id)


@router.post(
    "/understanding/generate",
    response_model=UnderstandingOverviewOut,
    status_code=status.HTTP_201_CREATED,
)
def generate_understanding(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return understanding_service.generate_understanding_blueprint(db, current_user.id, project_id)


@router.post("/risks", response_model=RiskOut, status_code=status.HTTP_201_CREATED)
def create_risk(
    project_id: int,
    payload: RiskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return understanding_service.create_risk(db, current_user.id, project_id, payload)


@router.patch("/risks/{risk_id}", response_model=RiskOut)
def update_risk(
    project_id: int,
    risk_id: int,
    payload: RiskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return understanding_service.update_risk(db, current_user.id, project_id, risk_id, payload)


@router.delete("/risks/{risk_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_risk(
    project_id: int,
    risk_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    understanding_service.delete_risk(db, current_user.id, project_id, risk_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
