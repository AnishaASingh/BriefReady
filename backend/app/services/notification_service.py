import logging
import re
import smtplib
from email.message import EmailMessage
from urllib.parse import urlparse

import httpx
from fastapi import HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.notification import NotificationLog
from app.schemas.notification import (
    ChannelStatusOut,
    NotificationLogOut,
    NotificationProviderStatusOut,
    SendNotificationRequest,
    SendNotificationResponse,
)
from app.services.project_service import get_project_for_user

logger = logging.getLogger("briefready.notifications")

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_PHONE_RE = re.compile(r"^\+?[1-9]\d{7,14}$")

EVENT_TITLES = {
    "client_review_invite": "Project Decision Review Invitation",
    "clarification_request": "Clarification Needed on Your Project",
    "brief_approval": "Project Brief Ready for Approval",
    "scope_change": "Scope Change Proposal Ready for Review",
}


def _is_set(value: str | None) -> bool:
    if not value:
        return False
    cleaned = value.strip()
    return bool(cleaned and "YOUR_" not in cleaned and "CHANGE_ME" not in cleaned)


def get_notification_provider_status() -> NotificationProviderStatusOut:
    settings = get_settings()

    # Email check
    email_provider = (settings.email_provider or "smtp").strip().lower()
    email_missing: list[str] = []
    if email_provider == "resend":
        if not _is_set(settings.resend_api_key):
            email_missing.append("RESEND_API_KEY")
        if not _is_set(settings.email_from):
            email_missing.append("EMAIL_FROM")
    else:
        email_provider = "smtp"
        if not _is_set(settings.smtp_host):
            email_missing.append("SMTP_HOST")
        if not _is_set(settings.smtp_user):
            email_missing.append("SMTP_USER")
        if not _is_set(settings.smtp_password):
            email_missing.append("SMTP_PASSWORD")
        if not _is_set(settings.email_from):
            email_missing.append("EMAIL_FROM")

    # WhatsApp check
    wa_provider = (settings.whatsapp_provider or "meta").strip().lower()
    wa_missing: list[str] = []
    if wa_provider == "twilio":
        if not _is_set(settings.twilio_account_sid):
            wa_missing.append("TWILIO_ACCOUNT_SID")
        if not _is_set(settings.twilio_auth_token):
            wa_missing.append("TWILIO_AUTH_TOKEN")
        if not _is_set(settings.twilio_whatsapp_from):
            wa_missing.append("TWILIO_WHATSAPP_FROM")
    else:
        wa_provider = "meta"
        if not _is_set(settings.whatsapp_api_token):
            wa_missing.append("WHATSAPP_API_TOKEN")
        if not _is_set(settings.whatsapp_phone_number_id):
            wa_missing.append("WHATSAPP_PHONE_NUMBER_ID")

    return NotificationProviderStatusOut(
        email=ChannelStatusOut(
            configured=len(email_missing) == 0,
            provider=email_provider,
            missing_fields=email_missing,
        ),
        whatsapp=ChannelStatusOut(
            configured=len(wa_missing) == 0,
            provider=wa_provider,
            missing_fields=wa_missing,
        ),
    )


def _validate_recipient(channel: str, recipient: str) -> str:
    cleaned = recipient.strip()
    if channel == "email":
        if not _EMAIL_RE.match(cleaned):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Enter a valid recipient email address.",
            )
        return cleaned.lower()

    # Normalize WhatsApp phone number: remove spaces/dashes/parens
    digits_only = re.sub(r"[\s\-()]", "", cleaned)
    if not _PHONE_RE.match(digits_only):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Enter a valid WhatsApp phone number in international format (e.g., +919876543210).",
        )
    return digits_only if digits_only.startswith("+") else f"+{digits_only}"


def _sanitize_action_url(raw_url: str | None) -> str | None:
    if not raw_url:
        return None
    cleaned = raw_url.strip()
    if cleaned.startswith("/"):
        base = get_settings().frontend_base_url.rstrip("/")
        return f"{base}{cleaned}"
    parsed = urlparse(cleaned)
    if parsed.scheme in {"http", "https"} and parsed.netloc:
        return cleaned
    return None


def _compose_message(project_name: str, payload: SendNotificationRequest) -> tuple[str, str]:
    default_subject = f"[BriefReady] {EVENT_TITLES[payload.event_type]} — {project_name}"
    subject = (payload.subject or "").strip() or default_subject

    lines = [
        f"Hello,",
        "",
        f"Project: {project_name}",
        f"Update: {EVENT_TITLES[payload.event_type]}",
    ]
    if payload.custom_message and payload.custom_message.strip():
        lines.extend(["", payload.custom_message.strip()])

    safe_url = _sanitize_action_url(payload.action_url)
    if safe_url:
        lines.extend(["", f"Open securely in BriefReady: {safe_url}"])

    lines.extend(["", "Sent via BriefReady — From Vague Requests to Verified Project Clarity."])
    return subject, "\n".join(lines)


def _send_via_smtp(recipient: str, subject: str, body: str) -> tuple[bool, str | None, str | None]:
    settings = get_settings()
    msg = EmailMessage()
    msg["From"] = settings.email_from
    msg["To"] = recipient
    msg["Subject"] = subject
    msg.set_content(body)

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
            if settings.smtp_use_tls:
                server.starttls()
            server.login(settings.smtp_user, settings.smtp_password)
            server.send_message(msg)
        return True, None, None
    except Exception as exc:
        logger.warning("SMTP email delivery failed: %s", type(exc).__name__)
        return False, None, f"SMTP delivery failed ({type(exc).__name__}). Verify SMTP credentials and host."


def _send_via_resend(recipient: str, subject: str, body: str) -> tuple[bool, str | None, str | None]:
    settings = get_settings()
    try:
        with httpx.Client(timeout=15.0) as client:
            res = client.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {settings.resend_api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": settings.email_from,
                    "to": [recipient],
                    "subject": subject,
                    "text": body,
                },
            )
        if res.status_code >= 400:
            logger.warning("Resend API returned HTTP %s", res.status_code)
            return False, None, f"Email provider returned HTTP {res.status_code}."
        data = res.json()
        return True, str(data.get("id")) if data.get("id") else None, None
    except httpx.TimeoutException:
        return False, None, "Email provider request timed out."
    except httpx.RequestError as exc:
        return False, None, f"Unable to reach email provider ({type(exc).__name__})."


def _send_via_meta_whatsapp(recipient: str, body: str) -> tuple[bool, str | None, str | None]:
    settings = get_settings()
    phone_digits = recipient.lstrip("+")
    url = f"https://graph.facebook.com/v21.0/{settings.whatsapp_phone_number_id}/messages"
    try:
        with httpx.Client(timeout=15.0) as client:
            res = client.post(
                url,
                headers={
                    "Authorization": f"Bearer {settings.whatsapp_api_token}",
                    "Content-Type": "application/json",
                },
                json={
                    "messaging_product": "whatsapp",
                    "to": phone_digits,
                    "type": "text",
                    "text": {"preview_url": True, "body": body},
                },
            )
        if res.status_code >= 400:
            logger.warning("Meta WhatsApp API returned HTTP %s", res.status_code)
            return False, None, f"WhatsApp provider returned HTTP {res.status_code}."
        data = res.json()
        msgs = data.get("messages") or []
        msg_id = msgs[0].get("id") if msgs and isinstance(msgs[0], dict) else None
        return True, str(msg_id) if msg_id else None, None
    except httpx.TimeoutException:
        return False, None, "WhatsApp provider request timed out."
    except httpx.RequestError as exc:
        return False, None, f"Unable to reach WhatsApp provider ({type(exc).__name__})."


def _send_via_twilio_whatsapp(recipient: str, body: str) -> tuple[bool, str | None, str | None]:
    settings = get_settings()
    url = f"https://api.twilio.com/2010-04-01/Accounts/{settings.twilio_account_sid}/Messages.json"
    from_val = settings.twilio_whatsapp_from.strip()
    if not from_val.startswith("whatsapp:"):
        from_val = f"whatsapp:{from_val}"
    try:
        with httpx.Client(timeout=15.0) as client:
            res = client.post(
                url,
                auth=(settings.twilio_account_sid, settings.twilio_auth_token),
                data={
                    "From": from_val,
                    "To": f"whatsapp:{recipient}",
                    "Body": body,
                },
            )
        if res.status_code >= 400:
            logger.warning("Twilio WhatsApp API returned HTTP %s", res.status_code)
            return False, None, f"WhatsApp provider returned HTTP {res.status_code}."
        data = res.json()
        return True, str(data.get("sid")) if data.get("sid") else None, None
    except httpx.TimeoutException:
        return False, None, "WhatsApp provider request timed out."
    except httpx.RequestError as exc:
        return False, None, f"Unable to reach WhatsApp provider ({type(exc).__name__})."


def send_project_notification(
    db: Session,
    user_id: int,
    project_id: int,
    payload: SendNotificationRequest,
) -> SendNotificationResponse:
    project = get_project_for_user(db, user_id, project_id)
    recipient = _validate_recipient(payload.channel, payload.recipient)
    subject, body = _compose_message(project.project_name, payload)

    provider_status = get_notification_provider_status()
    chan_status = provider_status.email if payload.channel == "email" else provider_status.whatsapp

    if not chan_status.configured:
        missing_str = ", ".join(chan_status.missing_fields)
        msg = (
            f"{payload.channel.capitalize()} provider ({chan_status.provider}) is not configured. "
            f"No message was sent. Configure: {missing_str} in backend environment variables."
        )
        log = NotificationLog(
            project_id=project.id,
            user_id=user_id,
            channel=payload.channel,
            event_type=payload.event_type,
            recipient=recipient,
            subject=subject if payload.channel == "email" else None,
            related_entity_type=payload.related_entity_type,
            related_entity_id=payload.related_entity_id,
            provider=chan_status.provider,
            status="not_configured",
            error_message=msg,
        )
        db.add(log)
        db.commit()
        db.refresh(log)
        return SendNotificationResponse(
            delivered=False,
            status="not_configured",
            provider=chan_status.provider,
            message=msg,
            missing_fields=chan_status.missing_fields,
            log=NotificationLogOut.model_validate(log),
        )

    if payload.channel == "email":
        if chan_status.provider == "resend":
            ok, msg_id, err = _send_via_resend(recipient, subject, body)
        else:
            ok, msg_id, err = _send_via_smtp(recipient, subject, body)
    else:
        if chan_status.provider == "twilio":
            ok, msg_id, err = _send_via_twilio_whatsapp(recipient, body)
        else:
            ok, msg_id, err = _send_via_meta_whatsapp(recipient, body)

    log = NotificationLog(
        project_id=project.id,
        user_id=user_id,
        channel=payload.channel,
        event_type=payload.event_type,
        recipient=recipient,
        subject=subject if payload.channel == "email" else None,
        related_entity_type=payload.related_entity_type,
        related_entity_id=payload.related_entity_id,
        provider=chan_status.provider,
        status="sent" if ok else "failed",
        provider_message_id=msg_id,
        error_message=err,
    )
    db.add(log)
    db.commit()
    db.refresh(log)

    return SendNotificationResponse(
        delivered=ok,
        status="sent" if ok else "failed",
        provider=chan_status.provider,
        message=(
            f"{payload.channel.capitalize()} notification sent via {chan_status.provider}."
            if ok
            else (err or f"{payload.channel.capitalize()} delivery failed.")
        ),
        missing_fields=[],
        log=NotificationLogOut.model_validate(log),
    )


def list_project_notifications(
    db: Session, user_id: int, project_id: int, limit: int = 50
) -> list[NotificationLog]:
    project = get_project_for_user(db, user_id, project_id)
    stmt = (
        select(NotificationLog)
        .where(NotificationLog.project_id == project.id)
        .order_by(desc(NotificationLog.created_at), desc(NotificationLog.id))
        .limit(limit)
    )
    return list(db.scalars(stmt).all())
