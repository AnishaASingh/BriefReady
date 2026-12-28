from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

NotificationChannel = Literal["email", "whatsapp"]
NotificationEventType = Literal[
    "client_review_invite",
    "clarification_request",
    "brief_approval",
    "scope_change",
]
NotificationStatus = Literal["sent", "failed", "not_configured"]


class ChannelStatusOut(BaseModel):
    configured: bool
    provider: str
    missing_fields: list[str] = Field(default_factory=list)


class NotificationProviderStatusOut(BaseModel):
    email: ChannelStatusOut
    whatsapp: ChannelStatusOut


class SendNotificationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    channel: NotificationChannel
    event_type: NotificationEventType
    recipient: str = Field(..., min_length=5, max_length=255)
    subject: str | None = Field(default=None, max_length=255)
    custom_message: str | None = Field(default=None, max_length=2000)
    action_url: str | None = Field(default=None, max_length=1000)
    related_entity_type: str | None = Field(default=None, max_length=50)
    related_entity_id: int | None = None


class NotificationLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_id: int
    channel: str
    event_type: str
    recipient: str
    subject: str | None
    related_entity_type: str | None
    related_entity_id: int | None
    provider: str | None
    status: NotificationStatus
    provider_message_id: str | None
    error_message: str | None
    created_at: datetime


class SendNotificationResponse(BaseModel):
    delivered: bool
    status: NotificationStatus
    provider: str
    message: str
    missing_fields: list[str] = Field(default_factory=list)
    log: NotificationLogOut
