from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.database.connection import get_db
from app.models.user import User
from app.schemas.notification import (
    NotificationLogOut,
    NotificationProviderStatusOut,
    SendNotificationRequest,
    SendNotificationResponse,
)
from app.services import notification_service

router = APIRouter(tags=["Notifications (Email & WhatsApp)"])


@router.get("/notifications/status", response_model=NotificationProviderStatusOut)
def get_notification_status(_current_user: User = Depends(get_current_user)):
    return notification_service.get_notification_provider_status()


@router.get(
    "/projects/{project_id}/notifications",
    response_model=list[NotificationLogOut],
)
def list_notifications(
    project_id: int,
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = notification_service.list_project_notifications(db, current_user.id, project_id, limit)
    return [NotificationLogOut.model_validate(r) for r in rows]


@router.post(
    "/projects/{project_id}/notifications/send",
    response_model=SendNotificationResponse,
)
def send_notification(
    project_id: int,
    payload: SendNotificationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return notification_service.send_project_notification(db, current_user.id, project_id, payload)
