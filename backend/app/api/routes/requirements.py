from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.database.connection import get_db
from app.models.user import User
from app.schemas.requirement import (
    AmbiguityOut,
    AmbiguityUpdate,
    AnalyzeRequest,
    ImportantDecisionOut,
    ImportantDecisionUpdate,
    MissingInformationOut,
    MissingInformationUpdate,
    RequirementAnalysisOut,
    RequirementAnalysisSummary,
    RequirementOut,
    RequirementUpdate,
)
from app.services import requirement_service

router = APIRouter(prefix="/projects/{project_id}", tags=["Requirement Intelligence"])


@router.post(
    "/requirements/analyze",
    response_model=RequirementAnalysisOut,
    status_code=status.HTTP_201_CREATED,
)
def analyze_project_requirements(
    project_id: int,
    payload: AnalyzeRequest | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    language = payload.language if payload else "en"
    return requirement_service.run_project_analysis(
        db, current_user.id, project_id, language=language
    )


@router.get("/requirements", response_model=RequirementAnalysisOut | None)
def get_latest_requirements_analysis(
    project_id: int,
    version: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return requirement_service.get_project_analysis(db, current_user.id, project_id, version=version)


@router.get("/requirements/history", response_model=list[RequirementAnalysisSummary])
def get_requirements_history(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return requirement_service.get_analysis_history(db, current_user.id, project_id)


@router.get("/requirements/{requirement_id}", response_model=RequirementOut)
def get_requirement(
    project_id: int,
    requirement_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    req = requirement_service.get_single_requirement(db, current_user.id, project_id, requirement_id)
    return RequirementOut.model_validate(req)


@router.patch("/requirements/{requirement_id}", response_model=RequirementOut)
def patch_requirement(
    project_id: int,
    requirement_id: int,
    payload: RequirementUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return requirement_service.update_requirement(
        db, current_user.id, project_id, requirement_id, payload
    )


@router.get("/ambiguities", response_model=list[AmbiguityOut])
def get_ambiguities(
    project_id: int,
    version: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = requirement_service.list_ambiguities(db, current_user.id, project_id, version=version)
    return [AmbiguityOut.model_validate(r) for r in rows]


@router.patch("/ambiguities/{ambiguity_id}", response_model=AmbiguityOut)
def patch_ambiguity(
    project_id: int,
    ambiguity_id: int,
    payload: AmbiguityUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = requirement_service.update_ambiguity(db, current_user.id, project_id, ambiguity_id, payload)
    return AmbiguityOut.model_validate(row)


@router.get("/missing-information", response_model=list[MissingInformationOut])
def get_missing_information(
    project_id: int,
    version: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = requirement_service.list_missing_information(
        db, current_user.id, project_id, version=version
    )
    return [MissingInformationOut.model_validate(r) for r in rows]


@router.patch("/missing-information/{item_id}", response_model=MissingInformationOut)
def patch_missing_information(
    project_id: int,
    item_id: int,
    payload: MissingInformationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = requirement_service.update_missing_information(
        db, current_user.id, project_id, item_id, payload
    )
    return MissingInformationOut.model_validate(row)


@router.get("/important-decisions", response_model=list[ImportantDecisionOut])
def get_important_decisions(
    project_id: int,
    version: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = requirement_service.list_important_decisions(
        db, current_user.id, project_id, version=version
    )
    return [ImportantDecisionOut.model_validate(r) for r in rows]


@router.patch("/important-decisions/{decision_id}", response_model=ImportantDecisionOut)
def patch_important_decision(
    project_id: int,
    decision_id: int,
    payload: ImportantDecisionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = requirement_service.update_important_decision(
        db, current_user.id, project_id, decision_id, payload
    )
    return ImportantDecisionOut.model_validate(row)
