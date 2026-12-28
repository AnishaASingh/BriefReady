from fastapi import HTTPException, status
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session, joinedload

from app.models.project import Project
from app.models.requirement import Requirement, RequirementAnalysis
from app.models.understanding import ProjectBlueprint, ProjectRisk
from app.models.validation import ScopeItem
from app.schemas.understanding import (
    BlueprintRole,
    BlueprintScreen,
    BlueprintSection,
    FunctionalArea,
    JourneyStep,
    ProjectBlueprintOut,
    RiskCreate,
    RiskOut,
    RiskUpdate,
    UnderstandingOverviewOut,
    UnderstandingSummaryCounts,
    UserJourney,
)
from app.services.project_service import get_project_for_user


def compute_risk_score(impact: int, uncertainty: int, dependency: int) -> tuple[int, str]:
    score = impact * uncertainty * dependency
    if score >= 60:
        return score, "critical"
    if score >= 30:
        return score, "high"
    if score >= 15:
        return score, "medium"
    return score, "low"


def _detect_project_type(project: Project, analysis: RequirementAnalysis | None) -> str:
    if analysis and analysis.project_type:
        return analysis.project_type
    blob = f"{project.category} {project.project_name} {project.original_request}".lower()
    if any(k in blob for k in ("e-commerce", "ecommerce", "online store", "shop", "cart", "checkout", "ई-कॉमर्स", "ऑनलाइन स्टोर", "दुकान", "कार्ट")):
        return "E-commerce"
    if any(k in blob for k in ("book", "appointment", "schedul", "clinic", "reservation", "बुकिंग", "अपॉइंटमेंट", "क्लिनिक", "आरक्षण")):
        return "Booking platform"
    if any(k in blob for k in ("portfolio", "showcase", "पोर्टफोलियो")):
        return "Portfolio website"
    if any(k in blob for k in ("course", "lms", "student", "education", "learning", "कोर्स", "शिक्षा", "छात्र", "शिक्षण")):
        return "Educational platform"
    if any(k in blob for k in ("inventory", "erp", "crm", "management system", "portal", "इन्वेंटरी", "पोर्टल", "व्यवस्थापन")):
        return "Management system"
    if any(k in blob for k in ("company website", "business website", "agency website")):
        return "Business website"
    return "Custom web application"


def _match_reqs(requirements: list[Requirement], keywords: tuple[str, ...]) -> list[Requirement]:
    matched = []
    for req in requirements:
        blob = f"{req.title} {req.description} {req.category} {req.source_phrase or ''}".lower()
        if any(kw in blob for kw in keywords):
            matched.append(req)
    return matched


def _screen_status(matched_reqs: list[Requirement], fallback: str = "proposed") -> str:
    if not matched_reqs:
        return fallback
    if any(r.classification in {"unclear", "missing", "review"} for r in matched_reqs):
        return "needs_clarification"
    if any(r.classification == "confirmed" for r in matched_reqs):
        return "confirmed"
    return fallback


def _is_excluded(scope_items: list[ScopeItem], keywords: tuple[str, ...]) -> bool:
    for item in scope_items:
        if item.boundary != "explicitly_excluded":
            continue
        blob = f"{item.title} {item.description} {item.source_phrase or ''}".lower()
        if any(kw in blob for kw in keywords):
            return True
    return False


def _build_screens(
    project: Project,
    project_type: str,
    requirements: list[Requirement],
    missing_items: list,
    scope_items: list[ScopeItem],
) -> list[BlueprintScreen]:
    blob = f"{project.original_request} {project_type}".lower()
    screens: list[BlueprintScreen] = []
    missing_titles = [m.title for m in missing_items[:4]]

    is_ecom = "commerce" in project_type.lower() or any(
        k in blob for k in ("e-commerce", "ecommerce", "online store", "shop", "ई-कॉमर्स", "ऑनलाइन स्टोर", "दुकान")
    )
    is_booking = "booking" in project_type.lower() or any(
        k in blob for k in ("booking", "appointment", "time slot", "बुकिंग", "अपॉइंटमेंट", "स्लॉट")
    )

    # Home / Entry screen (always proposed as entry point unless explicitly excluded)
    home_reqs = _match_reqs(requirements, ("home", "landing", "website", "portal", "e-commerce"))
    screens.append(
        BlueprintScreen(
            id="scr-home",
            name="Home Page" if is_ecom or "website" in project_type.lower() else "Entry Overview",
            template="home",
            purpose="Primary entry point introducing the offering and guiding users into the core workflow.",
            functionality=["Navigation bar", "Primary value proposition", "Call to action to core flow"],
            sections=[
                BlueprintSection(label="Header & navigation", status="proposed"),
                BlueprintSection(label="Hero introduction", status="proposed"),
                BlueprintSection(label="Key highlights", status="proposed"),
                BlueprintSection(label="Footer", status="proposed"),
            ],
            interactions=["Navigate to main workflow", "Open sign-in if enabled"],
            related_requirement_ids=[r.id for r in home_reqs[:3]],
            evidence_or_reasoning=(
                f"Proposed entry screen for {project_type}. Specific layout and copy are not approved by the client."
            ),
            unresolved_questions=[q for q in missing_titles if "page" in q.lower() or "design" in q.lower()],
            status="proposed",
        )
    )

    if is_ecom:
        listing_reqs = _match_reqs(requirements, ("product", "catalog", "browse", "e-commerce", "store"))
        screens.append(
            BlueprintScreen(
                id="scr-listing",
                name="Product Listing",
                template="listing",
                purpose="Allow visitors to browse, search, and filter available products.",
                functionality=["Search & filter bar", "Product grid", "Basic sorting"],
                sections=[
                    BlueprintSection(label="Search & category filters", status="proposed"),
                    BlueprintSection(label="Product grid cards", status="proposed"),
                    BlueprintSection(label="Pagination controls", status="proposed"),
                ],
                interactions=["Filter by category", "Open product detail"],
                related_requirement_ids=[r.id for r in listing_reqs[:3]],
                evidence_or_reasoning="Proposed supporting screen derived from e-commerce project objective.",
                unresolved_questions=["Which product categories and filter attributes are required?"],
                status="proposed",
            )
        )
        screens.append(
            BlueprintScreen(
                id="scr-detail",
                name="Product Detail",
                template="detail",
                purpose="Present product images, description, price, and purchase action.",
                functionality=["Product image gallery", "Description & price", "Add to cart button"],
                sections=[
                    BlueprintSection(label="Image preview area", status="proposed"),
                    BlueprintSection(label="Description & pricing", status="proposed"),
                    BlueprintSection(label="Primary action button", status="proposed"),
                ],
                interactions=["Select variant if applicable", "Add item to cart"],
                related_requirement_ids=[r.id for r in listing_reqs[:2]],
                evidence_or_reasoning="Proposed standard e-commerce screen — individual features require client confirmation.",
                unresolved_questions=["Are product variants (size/color) or stock counts needed?"],
                status="proposed",
            )
        )

    if is_booking:
        book_reqs = _match_reqs(requirements, ("book", "appointment", "slot", "clinic", "dentist"))
        screens.append(
            BlueprintScreen(
                id="scr-booking",
                name="Booking Flow",
                template="booking",
                purpose="Guide users through selecting service, provider/location, and time slot.",
                functionality=["Step-by-step selection", "Available slot picker", "Contact confirmation"],
                sections=[
                    BlueprintSection(label="Selection steps", status="confirmed" if book_reqs else "proposed"),
                    BlueprintSection(label="Date & time slot picker", status="proposed"),
                    BlueprintSection(label="Summary & confirm button", status="proposed"),
                ],
                interactions=["Pick location/service", "Select available slot", "Submit booking"],
                related_requirement_ids=[r.id for r in book_reqs[:4]],
                evidence_or_reasoning="Derived from booking/appointment requirements in the client request.",
                unresolved_questions=["What are the appointment durations and cancellation notice rules?"],
                status=_screen_status(book_reqs, "proposed"),
            )
        )

    auth_reqs = _match_reqs(requirements, ("login", "auth", "account", "sign in", "register", "लॉगिन", "खाता", "साइन इन"))
    if auth_reqs or any(k in blob for k in ("login", "account", "लॉगिन", "खाता")):
        screens.append(
            BlueprintScreen(
                id="scr-auth",
                name="Login & Registration",
                template="auth",
                purpose="Allow authorized users to sign in securely to protected functionality.",
                functionality=["Email & password login", "Account registration", "Password reset (proposed)"],
                sections=[
                    BlueprintSection(label="Login form", status="confirmed" if auth_reqs else "proposed"),
                    BlueprintSection(label="Registration option", status="proposed"),
                    BlueprintSection(label="Forgot password link", status="proposed"),
                ],
                interactions=["Submit credentials", "Switch to create account"],
                related_requirement_ids=[r.id for r in auth_reqs[:3]],
                evidence_or_reasoning="Proposed authentication screen supporting requested user login functionality.",
                unresolved_questions=["Should users self-register or be invite-only? Is social login needed?"],
                status=_screen_status(auth_reqs, "proposed"),
            )
        )

    pay_reqs = _match_reqs(requirements, ("payment", "checkout", "pay", "invoice", "stripe", "razorpay", "पेमेंट", "भुगतान", "चेकआउट"))
    if (pay_reqs or is_ecom) and not _is_excluded(scope_items, ("online payment", "payment checkout", "payments")):
        screens.append(
            BlueprintScreen(
                id="scr-cart-checkout",
                name="Cart & Checkout" if is_ecom else "Payment & Confirmation",
                template="checkout",
                purpose="Summarize selected items and complete payment flow with the chosen provider.",
                functionality=["Order summary", "Customer details", "Payment provider step"],
                sections=[
                    BlueprintSection(label="Order summary", status="proposed"),
                    BlueprintSection(label="Billing details form", status="proposed"),
                    BlueprintSection(
                        label="Payment options step",
                        status="needs_clarification" if any(r.classification in {"unclear", "missing"} for r in pay_reqs) else "proposed",
                    ),
                ],
                interactions=["Update quantities", "Confirm payment method", "Place order"],
                related_requirement_ids=[r.id for r in pay_reqs[:4]],
                evidence_or_reasoning=(
                    "Proposed screen justified by payment/e-commerce requirement; exact checkout fields and provider remain unconfirmed."
                ),
                unresolved_questions=["Which payment provider should be integrated? Are taxes/coupons required?"],
                status="needs_clarification" if pay_reqs else "proposed",
            )
        )

    admin_reqs = _match_reqs(requirements, ("admin", "dashboard", "panel", "receptionist", "manage", "staff", "एडमिन", "अॅडमिन", "पॅनेल", "पैनल", "डैशबोर्ड"))
    if admin_reqs or any(k in blob for k in ("admin", "एडमिन", "अॅडमिन")):
        screens.append(
            BlueprintScreen(
                id="scr-admin",
                name="Admin Panel",
                template="admin",
                purpose="Operational console for authorized staff to manage project records.",
                functionality=["Overview metrics", "Manage core records (scope TBD)", "Role-protected access"],
                sections=[
                    BlueprintSection(label="Admin navigation rail", status="proposed"),
                    BlueprintSection(label="Summary overview", status="proposed"),
                    BlueprintSection(label="Management table (features TBD)", status="needs_clarification"),
                ],
                interactions=["Review records", "Update statuses"],
                related_requirement_ids=[r.id for r in admin_reqs[:4]],
                evidence_or_reasoning=(
                    "Admin panel mentioned without defining exact modules. Never assumes inventory, analytics, or employee management."
                ),
                unresolved_questions=["What specific data and actions should admins manage in Phase 1?"],
                status="needs_clarification",
            )
        )

    return screens


def _build_roles(
    project: Project,
    analysis: RequirementAnalysis | None,
    requirements: list[Requirement],
) -> list[BlueprintRole]:
    roles: list[BlueprintRole] = []
    seen: set[str] = set()
    req_blob = f"{project.original_request} {' '.join(r.title + ' ' + (r.source_phrase or '') for r in requirements)}".lower()

    if analysis and analysis.user_roles_json:
        for role_name in analysis.user_roles_json:
            clean = str(role_name).strip()
            if not clean or clean.lower() in seen:
                continue
            seen.add(clean.lower())
            explicit = clean.lower() in req_blob
            roles.append(
                BlueprintRole(
                    name=clean,
                    origin="explicitly_requested" if explicit else "proposed",
                    description=(
                        f"Role referenced in project analysis ({'matched in request wording' if explicit else 'proposed by analysis'})."
                    ),
                    evidence_note="Matched client wording" if explicit else "Requires confirmation before final brief",
                )
            )

    # Sensible clearly-labeled proposed roles only if none already listed
    if "guest" not in seen and "visitor" not in seen:
        roles.append(
            BlueprintRole(
                name="Guest / Visitor",
                origin="proposed",
                description="Unauthenticated visitor browsing public screens.",
                evidence_note="Proposed default role — confirm if site is private/invite-only.",
            )
        )
        seen.add("guest / visitor")

    if any(k in req_blob for k in ("login", "user", "customer", "patient", "account")) and not any(
        k in s for s in seen for k in ("user", "customer", "patient")
    ):
        explicit = any(k in project.original_request.lower() for k in ("user login", "customer", "patient"))
        roles.append(
            BlueprintRole(
                name="Registered User",
                origin="explicitly_requested" if explicit else "proposed",
                description="Authenticated user accessing account-specific features.",
                evidence_note="Derived from login/user requirement" if explicit else "Proposed role",
            )
        )

    if any(k in req_blob for k in ("admin", "staff", "receptionist")) and not any(
        "admin" in s or "staff" in s for s in seen
    ):
        explicit = any(k in project.original_request.lower() for k in ("admin", "receptionist"))
        roles.append(
            BlueprintRole(
                name="Administrator",
                origin="explicitly_requested" if explicit else "proposed",
                description="Internal operator managing application data (exact permissions TBD).",
                evidence_note="Mentioned in request — permissions need clarification" if explicit else "Proposed role",
            )
        )

    return roles


def _build_functional_areas(
    requirements: list[Requirement], scope_items: list[ScopeItem]
) -> list[FunctionalArea]:
    grouped: dict[str, list[Requirement]] = {}
    for req in requirements:
        cat = (req.category or "General").strip()
        grouped.setdefault(cat, []).append(req)

    areas: list[FunctionalArea] = []
    for name, items in grouped.items():
        if any(r.classification in {"unclear", "missing", "review"} for r in items):
            status_val = "needs_clarification"
        elif any(r.classification == "confirmed" for r in items):
            status_val = "confirmed"
        else:
            status_val = "proposed"
        areas.append(
            FunctionalArea(
                name=name,
                status=status_val,
                requirement_ids=[r.id for r in items],
                requirement_titles=[r.title for r in items],
                note=f"{len(items)} linked requirement(s)",
            )
        )

    if not areas and scope_items:
        areas.append(
            FunctionalArea(
                name="Working Scope Items",
                status="proposed",
                requirement_ids=[],
                requirement_titles=[s.title for s in scope_items[:6]],
                note="Derived from manually entered scope items (no requirement analysis yet).",
            )
        )
    return areas


def _build_journeys(
    project_type: str,
    screens: list[BlueprintScreen],
    missing_items: list,
) -> list[UserJourney]:
    screen_ids = {s.id for s in screens}
    journeys: list[UserJourney] = []
    missing_hint = missing_items[0].title if missing_items else None

    if "scr-listing" in screen_ids and "scr-detail" in screen_ids:
        steps = [
            JourneyStep(step_number=1, title="Visit Homepage", explanation="Land on entry page and view featured categories.", status="proposed"),
            JourneyStep(step_number=2, title="Browse Products", explanation="Search and filter product catalog.", status="proposed"),
            JourneyStep(step_number=3, title="View Product Detail", explanation="Inspect description, imagery, and pricing.", status="proposed"),
        ]
        if "scr-auth" in screen_ids:
            steps.append(JourneyStep(step_number=4, title="Login / Register", explanation="Sign in before checkout or order tracking.", status="confirmed"))
        if "scr-cart-checkout" in screen_ids:
            steps.append(JourneyStep(step_number=len(steps) + 1, title="Checkout & Payment", explanation="Complete order using chosen payment provider.", status="needs_clarification", unresolved_decision=missing_hint or "Payment provider not specified yet"))
        journeys.append(
            UserJourney(
                id="jrn-buyer",
                name="Customer Purchase Flow",
                role="Guest → Customer",
                status="needs_clarification" if "scr-cart-checkout" in screen_ids else "proposed",
                steps=steps,
            )
        )
    elif "scr-booking" in screen_ids:
        steps = [
            JourneyStep(step_number=1, title="Open Portal", explanation="Land on entry page and choose booking action.", status="proposed"),
            JourneyStep(step_number=2, title="Select Options & Slot", explanation="Pick service/provider and available date/time.", status="needs_clarification", unresolved_decision="Service durations and availability rules"),
            JourneyStep(step_number=3, title="Enter Details & Confirm", explanation="Submit contact details and receive confirmation.", status="needs_clarification", unresolved_decision=missing_hint or "Confirmation channel (Email vs SMS)"),
        ]
        journeys.append(
            UserJourney(
                id="jrn-booking",
                name="Core Booking Flow",
                role="Guest / Visitor",
                status="needs_clarification",
                steps=steps,
            )
        )
    else:
        steps = [
            JourneyStep(step_number=1, title="Visit Application", explanation=f"Enter the {project_type} main screen.", status="proposed"),
        ]
        if "scr-auth" in screen_ids:
            steps.append(JourneyStep(step_number=2, title="Sign In", explanation="Authenticate to access protected screens.", status="confirmed"))
        steps.append(
            JourneyStep(
                step_number=len(steps) + 1,
                title="Complete Core Workflow",
                explanation="Execute primary project task once detailed requirements are clarified.",
                status="needs_clarification",
                unresolved_decision=missing_hint or "Define detailed acceptance criteria",
            )
        )
        journeys.append(
            UserJourney(
                id="jrn-core",
                name="Primary User Flow",
                role="End User",
                status="proposed",
                steps=steps,
            )
        )

    if "scr-admin" in screen_ids:
        journeys.append(
            UserJourney(
                id="jrn-admin",
                name="Admin Management Flow",
                role="Administrator",
                status="needs_clarification",
                steps=[
                    JourneyStep(step_number=1, title="Admin Sign-In", explanation="Authenticate with authorized staff credentials.", status="proposed"),
                    JourneyStep(step_number=2, title="Open Admin Panel", explanation="Inspect operational overview.", status="needs_clarification", unresolved_decision="Exact admin modules & permissions not defined"),
                    JourneyStep(step_number=3, title="Perform Action", explanation="Manage records once Phase 1 admin scope is agreed.", status="needs_clarification", unresolved_decision="CRUD actions and reporting scope"),
                ],
            )
        )

    return journeys


def _derive_initial_risks(
    db: Session,
    project: Project,
    analysis: RequirementAnalysis | None,
) -> None:
    if not analysis:
        return
    existing_keys = set(
        db.scalars(
            select(ProjectRisk.source_key).where(
                ProjectRisk.project_id == project.id,
                ProjectRisk.source_key.is_not(None),
            )
        ).all()
    )

    candidates = []
    for req in analysis.requirements:
        if req.classification in {"unclear", "missing", "review"}:
            key = f"req-{req.id}"
            imp, unc, dep = (4, 5, 3) if req.classification == "missing" else (3, 4, 3)
            candidates.append(
                {
                    "source_key": key,
                    "requirement_id": req.id,
                    "title": f"{req.title} ({req.classification})",
                    "category": req.category or "Scope",
                    "description": req.reason,
                    "source_note": f"Derived from Analysis v{analysis.analysis_version} requirement.",
                    "impact": imp,
                    "uncertainty": unc,
                    "dependency": dep,
                    "mitigation": "Clarify with client before locking brief baseline.",
                }
            )
    for amb in analysis.ambiguities[:4]:
        key = f"amb-{amb.id}"
        candidates.append(
            {
                "source_key": key,
                "requirement_id": amb.requirement_id,
                "title": f"Ambiguous term: \"{amb.original_phrase}\"",
                "category": "Ambiguity",
                "description": amb.explanation,
                "source_note": f"Suggested question: {amb.clarification_needed}",
                "impact": 4 if amb.priority == "critical" else 3,
                "uncertainty": 4,
                "dependency": 2,
                "mitigation": amb.clarification_needed,
            }
        )

    for c in candidates:
        if c["source_key"] in existing_keys:
            continue
        score, severity = compute_risk_score(c["impact"], c["uncertainty"], c["dependency"])
        db.add(
            ProjectRisk(
                project_id=project.id,
                analysis_id=analysis.id,
                requirement_id=c["requirement_id"],
                title=c["title"][:255],
                category=c["category"][:100],
                description=c["description"],
                source_note=c["source_note"],
                impact=c["impact"],
                uncertainty=c["uncertainty"],
                dependency=c["dependency"],
                priority_score=score,
                severity=severity,
                mitigation=c["mitigation"],
                status="open",
                origin="derived",
                source_key=c["source_key"],
            )
        )


def _serialize_blueprint(bp: ProjectBlueprint) -> ProjectBlueprintOut:
    return ProjectBlueprintOut(
        id=bp.id,
        project_id=bp.project_id,
        analysis_id=bp.analysis_id,
        version=bp.version,
        project_objective=bp.project_objective,
        project_type=bp.project_type,
        screens=[BlueprintScreen(**s) for s in (bp.screens_json or [])],
        roles=[BlueprintRole(**r) for r in (bp.roles_json or [])],
        functional_areas=[FunctionalArea(**f) for f in (bp.functional_areas_json or [])],
        journeys=[UserJourney(**j) for j in (bp.journeys_json or [])],
        source_summary=bp.source_summary,
        created_at=bp.created_at,
        updated_at=bp.updated_at,
    )


def _latest_analysis(db: Session, project_id: int) -> RequirementAnalysis | None:
    return db.scalars(
        select(RequirementAnalysis)
        .options(
            joinedload(RequirementAnalysis.requirements),
            joinedload(RequirementAnalysis.ambiguities),
            joinedload(RequirementAnalysis.missing_information),
            joinedload(RequirementAnalysis.important_decisions),
        )
        .where(RequirementAnalysis.project_id == project_id)
        .order_by(desc(RequirementAnalysis.analysis_version))
    ).unique().first()


def get_understanding_overview(
    db: Session, user_id: int, project_id: int
) -> UnderstandingOverviewOut:
    project = get_project_for_user(db, user_id, project_id)
    analysis = _latest_analysis(db, project.id)
    bp = db.scalar(
        select(ProjectBlueprint)
        .where(ProjectBlueprint.project_id == project.id)
        .order_by(desc(ProjectBlueprint.version))
    )
    risks = list(
        db.scalars(
            select(ProjectRisk)
            .where(ProjectRisk.project_id == project.id)
            .order_by(desc(ProjectRisk.priority_score), desc(ProjectRisk.id))
        ).all()
    )

    bp_out = _serialize_blueprint(bp) if bp else None
    summary = UnderstandingSummaryCounts(
        total_screens=len(bp_out.screens) if bp_out else 0,
        confirmed_screens=sum(1 for s in bp_out.screens if s.status == "confirmed") if bp_out else 0,
        proposed_screens=sum(1 for s in bp_out.screens if s.status == "proposed") if bp_out else 0,
        clarification_screens=sum(1 for s in bp_out.screens if s.status == "needs_clarification") if bp_out else 0,
        explicit_roles=sum(1 for r in bp_out.roles if r.origin == "explicitly_requested") if bp_out else 0,
        proposed_roles=sum(1 for r in bp_out.roles if r.origin == "proposed") if bp_out else 0,
        total_risks=len(risks),
        critical_risks=sum(1 for r in risks if r.severity == "critical" and r.status == "open"),
        high_risks=sum(1 for r in risks if r.severity == "high" and r.status == "open"),
    )

    return UnderstandingOverviewOut(
        project_id=project.id,
        project_code=project.project_code,
        project_name=project.project_name,
        has_blueprint=bp_out is not None,
        has_analysis=analysis is not None,
        analysis_version=analysis.analysis_version if analysis else None,
        blueprint=bp_out,
        risks=[RiskOut.model_validate(r) for r in risks],
        summary=summary,
    )


def generate_understanding_blueprint(
    db: Session, user_id: int, project_id: int
) -> UnderstandingOverviewOut:
    project = get_project_for_user(db, user_id, project_id)
    analysis = _latest_analysis(db, project.id)
    scope_items = list(
        db.scalars(select(ScopeItem).where(ScopeItem.project_id == project.id)).all()
    )

    requirements = analysis.requirements if analysis else []
    missing_items = analysis.missing_information if analysis else []

    project_type = _detect_project_type(project, analysis)
    objective = (
        analysis.project_objective
        if analysis and analysis.project_objective
        else f"Deliver {project.project_name} based on the client's preserved original request."
    )

    screens = _build_screens(project, project_type, requirements, missing_items, scope_items)
    roles = _build_roles(project, analysis, requirements)
    areas = _build_functional_areas(requirements, scope_items)
    journeys = _build_journeys(project_type, screens, missing_items)

    max_ver = db.scalar(
        select(func.max(ProjectBlueprint.version)).where(ProjectBlueprint.project_id == project.id)
    )
    next_ver = (max_ver or 0) + 1

    bp = ProjectBlueprint(
        project_id=project.id,
        analysis_id=analysis.id if analysis else None,
        version=next_ver,
        project_objective=objective,
        project_type=project_type,
        screens_json=[s.model_dump() for s in screens],
        roles_json=[r.model_dump() for r in roles],
        functional_areas_json=[a.model_dump() for a in areas],
        journeys_json=[j.model_dump() for j in journeys],
        source_summary=(
            f"Generated from Analysis v{analysis.analysis_version} and {len(scope_items)} scope item(s)."
            if analysis
            else "Generated from original client request only (no Requirement Intelligence analysis run yet)."
        ),
    )
    db.add(bp)
    _derive_initial_risks(db, project, analysis)
    db.commit()
    return get_understanding_overview(db, user_id, project.id)


def create_risk(db: Session, user_id: int, project_id: int, payload: RiskCreate) -> RiskOut:
    project = get_project_for_user(db, user_id, project_id)
    score, severity = compute_risk_score(payload.impact, payload.uncertainty, payload.dependency)
    risk = ProjectRisk(
        project_id=project.id,
        requirement_id=payload.requirement_id,
        title=payload.title,
        category=payload.category,
        description=payload.description,
        source_note=payload.source_note.strip() if payload.source_note else "Added manually by freelancer",
        impact=payload.impact,
        uncertainty=payload.uncertainty,
        dependency=payload.dependency,
        priority_score=score,
        severity=severity,
        mitigation=payload.mitigation.strip() if payload.mitigation else None,
        status="open",
        origin="freelancer",
    )
    db.add(risk)
    db.commit()
    db.refresh(risk)
    return RiskOut.model_validate(risk)


def update_risk(
    db: Session, user_id: int, project_id: int, risk_id: int, payload: RiskUpdate
) -> RiskOut:
    project = get_project_for_user(db, user_id, project_id)
    risk = db.scalar(
        select(ProjectRisk).where(ProjectRisk.id == risk_id, ProjectRisk.project_id == project.id)
    )
    if not risk:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Risk not found.")

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(risk, field, value)

    risk.priority_score, risk.severity = compute_risk_score(
        risk.impact, risk.uncertainty, risk.dependency
    )
    db.commit()
    db.refresh(risk)
    return RiskOut.model_validate(risk)


def delete_risk(db: Session, user_id: int, project_id: int, risk_id: int) -> None:
    project = get_project_for_user(db, user_id, project_id)
    risk = db.scalar(
        select(ProjectRisk).where(ProjectRisk.id == risk_id, ProjectRisk.project_id == project.id)
    )
    if not risk:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Risk not found.")
    db.delete(risk)
    db.commit()
