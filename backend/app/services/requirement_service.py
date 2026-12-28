from fastapi import HTTPException, status
from sqlalchemy import desc, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.models.project import Project
from app.models.requirement import (
    Ambiguity,
    ImportantDecision,
    MissingInformation,
    Requirement,
    RequirementAnalysis,
)
from app.schemas.requirement import (
    AmbiguityUpdate,
    ClassificationSummary,
    ImportantDecisionUpdate,
    MissingInformationUpdate,
    RequirementAnalysisOut,
    RequirementAnalysisSummary,
    RequirementOut,
    RequirementUpdate,
)
from app.services.ai import (
    AIConfigurationError,
    AIInvalidResponseError,
    AIProviderError,
    AIRateLimitError,
    AITimeoutError,
    BaseAIProvider,
    extract_requirements,
)
from app.services.project_service import get_project_for_user


def _compute_counts(requirements: list[Requirement]) -> ClassificationSummary:
    counts = {"confirmed": 0, "unclear": 0, "missing": 0, "review": 0}
    for req in requirements:
        if req.classification in counts:
            counts[req.classification] += 1
    return ClassificationSummary(**counts)


def _serialize_analysis(analysis: RequirementAnalysis, project: Project) -> RequirementAnalysisOut:
    return RequirementAnalysisOut(
        id=analysis.id,
        project_id=analysis.project_id,
        project_code=project.project_code,
        project_name=project.project_name,
        original_request=project.original_request,
        analysis_version=analysis.analysis_version,
        project_objective=analysis.project_objective,
        project_type=analysis.project_type,
        timeline_value=analysis.timeline_value,
        timeline_status=analysis.timeline_status,
        budget_value=analysis.budget_value,
        budget_status=analysis.budget_status,
        required_pages=analysis.required_pages_json or [],
        user_roles=analysis.user_roles_json or [],
        design_preferences=analysis.design_preferences_json or [],
        technical_requirements=analysis.technical_requirements_json or [],
        deliverables=analysis.deliverables_json or [],
        client_responsibilities=analysis.client_responsibilities_json or [],
        freelancer_responsibilities=analysis.freelancer_responsibilities_json or [],
        acceptance_criteria=analysis.acceptance_criteria_json or [],
        constraints=analysis.constraints_json or [],
        analysis_status=analysis.analysis_status,
        analysis_language=analysis.analysis_language or "en",
        ai_provider=analysis.ai_provider,
        model_name=analysis.model_name,
        counts=_compute_counts(analysis.requirements),
        requirements=analysis.requirements,
        ambiguities=analysis.ambiguities,
        missing_information=analysis.missing_information,
        important_decisions=analysis.important_decisions,
        created_at=analysis.created_at,
        updated_at=analysis.updated_at,
    )


def _load_analysis_with_children(db: Session, analysis_id: int) -> RequirementAnalysis:
    return db.scalar(
        select(RequirementAnalysis)
        .options(
            joinedload(RequirementAnalysis.requirements),
            joinedload(RequirementAnalysis.ambiguities),
            joinedload(RequirementAnalysis.missing_information),
            joinedload(RequirementAnalysis.important_decisions),
        )
        .where(RequirementAnalysis.id == analysis_id)
    )


def _get_latest_analysis_entity(
    db: Session, project_id: int, version: int | None = None
) -> RequirementAnalysis | None:
    stmt = (
        select(RequirementAnalysis)
        .options(
            joinedload(RequirementAnalysis.requirements),
            joinedload(RequirementAnalysis.ambiguities),
            joinedload(RequirementAnalysis.missing_information),
            joinedload(RequirementAnalysis.important_decisions),
        )
        .where(RequirementAnalysis.project_id == project_id)
    )
    if version is not None:
        stmt = stmt.where(RequirementAnalysis.analysis_version == version)
    else:
        stmt = stmt.order_by(desc(RequirementAnalysis.analysis_version))
    return db.scalars(stmt).unique().first()


def run_project_analysis(
    db: Session,
    user_id: int,
    project_id: int,
    language: str = "en",
    provider: BaseAIProvider | None = None,
) -> RequirementAnalysisOut:
    project = get_project_for_user(db, user_id, project_id)

    try:
        result = extract_requirements(
            project_name=project.project_name,
            category=project.category,
            original_request=project.original_request,
            language=language,
            provider=provider,
        )
    except AIConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except AIRateLimitError as exc:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=str(exc),
        ) from exc
    except AITimeoutError as exc:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail=str(exc),
        ) from exc
    except AIInvalidResponseError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc
    except AIProviderError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc

    max_version = db.scalar(
        select(func.max(RequirementAnalysis.analysis_version)).where(
            RequirementAnalysis.project_id == project.id
        )
    )
    next_version = (max_version or 0) + 1

    payload = result.payload
    analysis = RequirementAnalysis(
        project_id=project.id,
        analysis_version=next_version,
        project_objective=payload.project_objective,
        project_type=payload.project_type,
        timeline_value=payload.timeline.value,
        timeline_status=payload.timeline.status,
        budget_value=payload.budget.value,
        budget_status=payload.budget.status,
        required_pages_json=payload.required_pages,
        user_roles_json=payload.user_roles,
        design_preferences_json=payload.design_preferences,
        technical_requirements_json=payload.technical_requirements,
        deliverables_json=payload.deliverables,
        client_responsibilities_json=payload.client_responsibilities,
        freelancer_responsibilities_json=payload.freelancer_responsibilities,
        acceptance_criteria_json=payload.acceptance_criteria,
        constraints_json=payload.constraints,
        analysis_status="completed",
        analysis_language=result.analysis_language,
        ai_provider=result.provider_name,
        model_name=result.model_name,
    )
    db.add(analysis)
    db.flush()

    req_by_title: dict[str, Requirement] = {}
    for item in payload.requirements:
        req = Requirement(
            analysis_id=analysis.id,
            title=item.title.strip(),
            description=item.description.strip(),
            category=item.category.strip(),
            classification=item.status,
            source_phrase=item.source_phrase.strip() if item.source_phrase else None,
            reason=item.reason.strip(),
            # AI-generated requirements always start unapproved and reviewable
            review_status="pending_review",
        )
        db.add(req)
        db.flush()
        req_by_title[req.title.lower()] = req

    for amb in payload.ambiguities:
        linked_req = None
        if amb.related_requirement_title:
            linked_req = req_by_title.get(amb.related_requirement_title.strip().lower())
        db.add(
            Ambiguity(
                analysis_id=analysis.id,
                requirement_id=linked_req.id if linked_req else None,
                original_phrase=amb.original_phrase.strip(),
                context=amb.context.strip() if amb.context else None,
                explanation=amb.explanation.strip(),
                clarification_needed=amb.clarification_needed.strip(),
                priority=amb.priority,
                status="open",
            )
        )

    for mis in payload.missing_information:
        db.add(
            MissingInformation(
                analysis_id=analysis.id,
                title=mis.title.strip(),
                description=mis.description.strip(),
                category=mis.category.strip(),
                priority=mis.priority,
                suggested_question=mis.suggested_question.strip(),
                status="open",
            )
        )

    for dec in payload.important_decisions:
        db.add(
            ImportantDecision(
                analysis_id=analysis.id,
                title=dec.title.strip(),
                description=dec.description.strip(),
                reason=dec.reason.strip(),
                priority=dec.priority,
                status="pending",
            )
        )

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Another analysis is already being saved for this project. Please refresh or retry.",
        ) from exc
    saved = _load_analysis_with_children(db, analysis.id)
    return _serialize_analysis(saved, project)


def get_project_analysis(
    db: Session,
    user_id: int,
    project_id: int,
    version: int | None = None,
) -> RequirementAnalysisOut | None:
    project = get_project_for_user(db, user_id, project_id)
    analysis = _get_latest_analysis_entity(db, project.id, version=version)
    if not analysis:
        return None
    return _serialize_analysis(analysis, project)


def get_analysis_history(
    db: Session, user_id: int, project_id: int
) -> list[RequirementAnalysisSummary]:
    project = get_project_for_user(db, user_id, project_id)
    rows = db.scalars(
        select(RequirementAnalysis)
        .options(joinedload(RequirementAnalysis.requirements))
        .where(RequirementAnalysis.project_id == project.id)
        .order_by(desc(RequirementAnalysis.analysis_version))
    ).unique().all()

    return [
        RequirementAnalysisSummary(
            id=row.id,
            project_id=row.project_id,
            analysis_version=row.analysis_version,
            project_objective=row.project_objective,
            project_type=row.project_type,
            analysis_status=row.analysis_status,
            analysis_language=row.analysis_language or "en",
            ai_provider=row.ai_provider,
            model_name=row.model_name,
            counts=_compute_counts(row.requirements),
            created_at=row.created_at,
            updated_at=row.updated_at,
        )
        for row in rows
    ]


def get_single_requirement(
    db: Session, user_id: int, project_id: int, requirement_id: int
) -> Requirement:
    project = get_project_for_user(db, user_id, project_id)
    req = db.scalar(
        select(Requirement)
        .join(RequirementAnalysis, Requirement.analysis_id == RequirementAnalysis.id)
        .where(
            Requirement.id == requirement_id,
            RequirementAnalysis.project_id == project.id,
        )
    )
    if not req:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Requirement not found.",
        )
    return req


def update_requirement(
    db: Session,
    user_id: int,
    project_id: int,
    requirement_id: int,
    payload: RequirementUpdate,
) -> RequirementOut:
    req = get_single_requirement(db, user_id, project_id, requirement_id)
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(req, field, value)
    db.commit()
    db.refresh(req)
    return RequirementOut.model_validate(req)


def list_ambiguities(db: Session, user_id: int, project_id: int, version: int | None = None) -> list[Ambiguity]:
    project = get_project_for_user(db, user_id, project_id)
    analysis = _get_latest_analysis_entity(db, project.id, version=version)
    return analysis.ambiguities if analysis else []


def update_ambiguity(
    db: Session,
    user_id: int,
    project_id: int,
    ambiguity_id: int,
    payload: AmbiguityUpdate,
) -> Ambiguity:
    project = get_project_for_user(db, user_id, project_id)
    amb = db.scalar(
        select(Ambiguity)
        .join(RequirementAnalysis, Ambiguity.analysis_id == RequirementAnalysis.id)
        .where(
            Ambiguity.id == ambiguity_id,
            RequirementAnalysis.project_id == project.id,
        )
    )
    if not amb:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ambiguity not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        if isinstance(value, str):
            value = value.strip()
        setattr(amb, field, value)
    db.commit()
    db.refresh(amb)
    return amb


def list_missing_information(
    db: Session, user_id: int, project_id: int, version: int | None = None
) -> list[MissingInformation]:
    project = get_project_for_user(db, user_id, project_id)
    analysis = _get_latest_analysis_entity(db, project.id, version=version)
    return analysis.missing_information if analysis else []


def update_missing_information(
    db: Session,
    user_id: int,
    project_id: int,
    item_id: int,
    payload: MissingInformationUpdate,
) -> MissingInformation:
    project = get_project_for_user(db, user_id, project_id)
    row = db.scalar(
        select(MissingInformation)
        .join(RequirementAnalysis, MissingInformation.analysis_id == RequirementAnalysis.id)
        .where(
            MissingInformation.id == item_id,
            RequirementAnalysis.project_id == project.id,
        )
    )
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Missing information item not found."
        )
    for field, value in payload.model_dump(exclude_unset=True).items():
        if isinstance(value, str):
            value = value.strip()
        setattr(row, field, value)
    db.commit()
    db.refresh(row)
    return row


def list_important_decisions(
    db: Session, user_id: int, project_id: int, version: int | None = None
) -> list[ImportantDecision]:
    project = get_project_for_user(db, user_id, project_id)
    analysis = _get_latest_analysis_entity(db, project.id, version=version)
    return analysis.important_decisions if analysis else []


def update_important_decision(
    db: Session,
    user_id: int,
    project_id: int,
    decision_id: int,
    payload: ImportantDecisionUpdate,
) -> ImportantDecision:
    project = get_project_for_user(db, user_id, project_id)
    row = db.scalar(
        select(ImportantDecision)
        .join(RequirementAnalysis, ImportantDecision.analysis_id == RequirementAnalysis.id)
        .where(
            ImportantDecision.id == decision_id,
            RequirementAnalysis.project_id == project.id,
        )
    )
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Important decision not found."
        )
    for field, value in payload.model_dump(exclude_unset=True).items():
        if isinstance(value, str):
            value = value.strip()
        setattr(row, field, value)
    db.commit()
    db.refresh(row)
    return row
