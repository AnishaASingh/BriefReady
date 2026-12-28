from datetime import datetime, timezone
import jwt
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.models.refresh_token import RefreshToken
from app.models.user import User
from app.schemas.auth import LoginRequest, RegisterRequest


def _issue_session_tokens(db: Session, user: User) -> tuple[str, str, int]:
    settings = get_settings()
    access_token = create_access_token(user.id, user.role)
    refresh_token, jti, expires_at = create_refresh_token(user.id)

    db_token = RefreshToken(
        user_id=user.id,
        token_jti=jti,
        token_hash=hash_token(refresh_token),
        expires_at=expires_at,
    )
    db.add(db_token)
    db.commit()

    return access_token, refresh_token, settings.access_token_expire_minutes * 60


def register_user(db: Session, payload: RegisterRequest) -> tuple[User, str, str, int]:
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        full_name=payload.full_name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        role="freelancer",
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    access_token, refresh_token, expires_in = _issue_session_tokens(db, user)
    return user, access_token, refresh_token, expires_in


def authenticate_user(db: Session, payload: LoginRequest) -> tuple[User, str, str, int]:
    user = db.scalar(select(User).where(User.email == payload.email))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated.",
        )

    access_token, refresh_token, expires_in = _issue_session_tokens(db, user)
    return user, access_token, refresh_token, expires_in


def rotate_refresh_token(db: Session, raw_refresh_token: str) -> tuple[User, str, str, int]:
    try:
        payload = decode_token(raw_refresh_token, expected_type="refresh")
        jti = payload["jti"]
        user_id = int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh session. Please sign in again.",
        )

    stored = db.scalar(select(RefreshToken).where(RefreshToken.token_jti == jti))
    if not stored or stored.revoked_at is not None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh session is no longer valid. Please sign in again.",
        )
    if stored.token_hash != hash_token(raw_refresh_token):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh session verification failed.",
        )

    expires_at = stored.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh session expired. Please sign in again.",
        )

    user = db.get(User, user_id)
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account not available.",
        )

    stored.revoked_at = datetime.now(timezone.utc)
    db.commit()

    access_token, new_refresh_token, expires_in = _issue_session_tokens(db, user)
    return user, access_token, new_refresh_token, expires_in


def revoke_refresh_token(db: Session, raw_refresh_token: str | None) -> None:
    if not raw_refresh_token:
        return
    try:
        payload = decode_token(raw_refresh_token, expected_type="refresh")
        jti = payload.get("jti")
    except jwt.PyJWTError:
        return
    if not jti:
        return
    stored = db.scalar(select(RefreshToken).where(RefreshToken.token_jti == jti))
    if stored and stored.revoked_at is None:
        stored.revoked_at = datetime.now(timezone.utc)
        db.commit()


def authenticate_demo_user(db: Session) -> tuple[User, str, str, int]:
    """
    Ensures the dedicated isolated demo account exists (idempotent) and
    issues a genuine JWT + HttpOnly refresh token session for it.
    """
    settings = get_settings()
    if not settings.demo_account_enabled:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo workspace access is disabled on this server.",
        )

    from app.scripts.seed_demo import seed_demo_workspace

    demo_user, _sample = seed_demo_workspace(db)
    if not demo_user.is_demo:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Configured demo email belongs to a non-demo account.",
        )
    if not demo_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo account is currently inactive.",
        )

    access_token, refresh_token, expires_in = _issue_session_tokens(db, demo_user)
    return demo_user, access_token, refresh_token, expires_in
