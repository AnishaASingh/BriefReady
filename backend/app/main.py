import logging
from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import (
    auth,
    briefs,
    client_reviews,
    dashboard,
    estimation,
    monitoring,
    notifications,
    projects,
    requirements,
    scope_changes,
    understanding,
    validation,
)
from app.core.config import get_settings
from app.database.connection import check_database_connection

logger = logging.getLogger("briefready")
settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    description="BriefReady backend API — From Vague Requests to Verified Project Clarity.",
    version="0.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    clean_errors = [
        {
            "field": ".".join(str(part) for part in err.get("loc", []) if part != "body"),
            "message": err.get("msg", "Invalid value."),
        }
        for err in exc.errors()
    ]
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        content={"detail": "Validation failed.", "errors": clean_errors},
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    logger.exception("Unhandled API error: %s", type(exc).__name__)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An internal server error occurred."},
    )


@app.get("/api/health", tags=["Health"])
def health_check():
    db_ok = check_database_connection()
    return {
        "status": "ok" if db_ok else "degraded",
        "service": settings.app_name,
        "database": "connected" if db_ok else "unavailable",
    }


@app.get("/api/health/ready", tags=["Health"])
def readiness_check():
    """Container/orchestrator readiness probe: returns 503 when MySQL is unreachable."""
    db_ok = check_database_connection()
    if not db_ok:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "not_ready", "database": "unavailable"},
        )
    return {"status": "ready", "database": "connected"}


app.include_router(auth.router, prefix="/api")
app.include_router(projects.router, prefix="/api")
app.include_router(requirements.router, prefix="/api")
app.include_router(validation.router, prefix="/api")
app.include_router(understanding.router, prefix="/api")
app.include_router(client_reviews.router, prefix="/api")
app.include_router(client_reviews.public_router, prefix="/api")
app.include_router(briefs.router, prefix="/api")
app.include_router(briefs.public_router, prefix="/api")
app.include_router(scope_changes.router, prefix="/api")
app.include_router(scope_changes.public_router, prefix="/api")
app.include_router(monitoring.router, prefix="/api")
app.include_router(estimation.router, prefix="/api")
app.include_router(notifications.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")
