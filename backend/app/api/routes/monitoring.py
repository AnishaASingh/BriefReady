from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.database.connection import get_db
from app.models.user import User
from app.schemas.monitoring import (
    ActivityEventOut,
    ProjectMonitoringOut,
    ProjectReportOut,
    ReportType,
)
from app.services import monitoring_service

router = APIRouter(prefix="/projects/{project_id}", tags=["Monitoring & Reports"])


@router.get("/monitoring", response_model=ProjectMonitoringOut)
def get_project_monitoring(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return monitoring_service.get_project_monitoring(db, current_user.id, project_id)


@router.get("/monitoring/activity", response_model=list[ActivityEventOut])
def get_project_activity(
    project_id: int,
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return monitoring_service.get_project_activity(db, current_user.id, project_id, limit)


@router.get("/reports/{report_type}", response_model=ProjectReportOut)
def get_project_report(
    project_id: int,
    report_type: ReportType,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return monitoring_service.build_project_report(db, current_user.id, project_id, report_type)


@router.get("/reports/{report_type}/export-csv")
def export_project_report_csv(
    project_id: int,
    report_type: ReportType,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    filename, content = monitoring_service.export_report_csv(
        db, current_user.id, project_id, report_type
    )
    return Response(
        content=content,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
