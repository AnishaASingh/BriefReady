from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.core.config import get_settings
from app.database.connection import get_db
from app.models.user import User
from app.schemas.auth import AuthResponse, DemoInfoResponse, LoginRequest, MessageResponse, RegisterRequest
from app.schemas.user import UserOut
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=settings.refresh_cookie_name,
        value=refresh_token,
        httponly=True,
        secure=settings.cookie_secure or settings.is_production,
        samesite=settings.cookie_samesite,
        max_age=settings.refresh_token_expire_days * 24 * 60 * 60,
        path="/api/auth",
    )


def _clear_refresh_cookie(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(
        key=settings.refresh_cookie_name,
        path="/api/auth",
        httponly=True,
        secure=settings.cookie_secure or settings.is_production,
        samesite=settings.cookie_samesite,
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, response: Response, db: Session = Depends(get_db)):
    user, access_token, refresh_token, expires_in = auth_service.register_user(db, payload)
    _set_refresh_cookie(response, refresh_token)
    return AuthResponse(
        access_token=access_token,
        expires_in=expires_in,
        user=UserOut.model_validate(user),
    )


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, response: Response, db: Session = Depends(get_db)):
    user, access_token, refresh_token, expires_in = auth_service.authenticate_user(db, payload)
    _set_refresh_cookie(response, refresh_token)
    return AuthResponse(
        access_token=access_token,
        expires_in=expires_in,
        user=UserOut.model_validate(user),
    )


@router.post("/refresh", response_model=AuthResponse)
def refresh(request: Request, response: Response, db: Session = Depends(get_db)):
    settings = get_settings()
    raw_refresh = request.cookies.get(settings.refresh_cookie_name)
    if not raw_refresh:
        _clear_refresh_cookie(response)
        from fastapi import HTTPException

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No active refresh session.",
        )

    try:
        user, access_token, new_refresh_token, expires_in = auth_service.rotate_refresh_token(
            db, raw_refresh
        )
    except Exception:
        _clear_refresh_cookie(response)
        raise

    _set_refresh_cookie(response, new_refresh_token)
    return AuthResponse(
        access_token=access_token,
        expires_in=expires_in,
        user=UserOut.model_validate(user),
    )


@router.post("/logout", response_model=MessageResponse)
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    settings = get_settings()
    raw_refresh = request.cookies.get(settings.refresh_cookie_name)
    auth_service.revoke_refresh_token(db, raw_refresh)
    _clear_refresh_cookie(response)
    return MessageResponse(message="Signed out successfully.")


@router.get("/demo-info", response_model=DemoInfoResponse)
def get_demo_info():
    settings = get_settings()
    if not settings.demo_account_enabled:
        return DemoInfoResponse(enabled=False, note="Demo access is disabled.")
    return DemoInfoResponse(
        enabled=True,
        email=settings.demo_account_email,
        password=settings.demo_account_password,
        full_name=settings.demo_account_name,
        note="Isolated judge evaluation workspace. Cannot view or modify other users' projects.",
    )


@router.post("/demo-login", response_model=AuthResponse)
def demo_login(response: Response, db: Session = Depends(get_db)):
    user, access_token, refresh_token, expires_in = auth_service.authenticate_demo_user(db)
    _set_refresh_cookie(response, refresh_token)
    return AuthResponse(
        access_token=access_token,
        expires_in=expires_in,
        user=UserOut.model_validate(user),
    )


@router.get("/me", response_model=UserOut)
def read_current_user(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)
