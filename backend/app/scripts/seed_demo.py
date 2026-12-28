"""
Idempotent seed script for BriefReady's dedicated Judge Demo Workspace.
Run safely multiple times:
    python -m app.scripts.seed_demo
Never touches admin accounts or other users' private projects.
"""
from datetime import date, timedelta
from decimal import Decimal
import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

logger = logging.getLogger("briefready.seed")

from app.core.config import get_settings
from app.core.security import hash_password
from app.database.connection import SessionLocal
from app.models.client import Client
from app.models.estimation import ProjectEstimation
from app.models.project import Project
from app.models.requirement import (
    Ambiguity,
    ImportantDecision,
    MissingInformation,
    Requirement,
    RequirementAnalysis,
)
from app.models.understanding import ProjectRisk
from app.models.user import User
from app.models.validation import ScopeItem
from app.services import estimation_service, understanding_service

DEMO_PROJECT_CODE = "DEMO-GLF01"

DEMO_REQUEST_TEXT = (
    "We need a modern e-commerce website for our organic grocery brand quickly. "
    "Customers should be able to browse products by category, add items to a cart, "
    "and pay with online payment options. We also want user login, order tracking, "
    "and an admin panel to manage things. A clean mobile-friendly design is important. "
    "Do not include a native mobile app in this phase."
)


def ensure_demo_user(db: Session) -> User:
    settings = get_settings()
    email = settings.demo_account_email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if user:
        if not user.is_demo:
            # Never hijack an existing non-demo user's account
            return user
        if not user.is_active:
            user.is_active = True
            db.commit()
            db.refresh(user)
        return user

    user = User(
        full_name=settings.demo_account_name,
        email=email,
        password_hash=hash_password(settings.demo_account_password),
        role="demo",
        is_active=True,
        is_demo=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def ensure_demo_sample_project(db: Session, demo_user: User) -> Project | None:
    """Seeds one clearly labeled sample project only if the demo workspace has none yet."""
    existing_any = db.scalar(select(Project.id).where(Project.user_id == demo_user.id))
    if existing_any:
        return db.scalar(select(Project).where(Project.user_id == demo_user.id).limit(1))

    # Avoid code collision if somehow used elsewhere
    code = DEMO_PROJECT_CODE
    if db.scalar(select(Project.id).where(Project.project_code == code)):
        code = f"DEMO-{demo_user.id:04d}"

    client = Client(
        user_id=demo_user.id,
        client_name="GreenLeaf Organics (Sample Client)",
        client_email="sample-client@greenleaf.example",
        client_phone="+919876543210",
    )
    db.add(client)
    db.flush()

    project = Project(
        project_code=code,
        user_id=demo_user.id,
        client_id=client.id,
        project_name="GreenLeaf Organic Storefront (Sample)",
        category="E-Commerce",
        original_request=DEMO_REQUEST_TEXT,
        deadline=date.today() + timedelta(days=45),
        estimated_budget=None,
        currency="INR",
        additional_notes="Sample demo workspace project seeded so judges can inspect all 8 modules immediately.",
        status="Intake Captured",
    )
    db.add(project)
    db.flush()

    analysis = RequirementAnalysis(
        project_id=project.id,
        analysis_version=1,
        project_objective="Launch an online storefront for organic groceries with customer checkout, login, order tracking, and basic admin management.",
        project_type="E-Commerce Web Application",
        timeline_value=None,
        timeline_status="missing",
        budget_value=None,
        budget_status="missing",
        required_pages_json=["Product catalogue by category", "Shopping cart & checkout", "Customer account / login", "Order tracking page", "Admin panel"],
        user_roles_json=["Customer", "Admin"],
        design_preferences_json=["Modern design", "Clean mobile-friendly design"],
        technical_requirements_json=["Online payment options"],
        deliverables_json=["Responsive e-commerce web application"],
        client_responsibilities_json=[],
        freelancer_responsibilities_json=[],
        acceptance_criteria_json=[],
        constraints_json=["No native mobile app in this phase"],
        analysis_status="completed",
        analysis_language="en",
        ai_provider="seeded_sample",
        model_name="demo-seed-v1",
    )
    db.add(analysis)
    db.flush()

    req_rows = [
        Requirement(
            analysis_id=analysis.id,
            title="Product browsing by category",
            description="Customers can browse organic grocery products grouped by category.",
            category="Catalog & Discovery",
            classification="confirmed",
            source_phrase="browse products by category",
            reason="Explicitly stated in the original client request.",
            review_status="approved",
        ),
        Requirement(
            analysis_id=analysis.id,
            title="Shopping cart functionality",
            description="Customers can add selected products to a shopping cart before checkout.",
            category="Checkout & Cart",
            classification="confirmed",
            source_phrase="add items to a cart",
            reason="Explicitly stated in the original client request.",
            review_status="pending_review",
        ),
        Requirement(
            analysis_id=analysis.id,
            title="Online payment options",
            description="Support online payment processing during checkout (provider not specified yet).",
            category="Payments & Billing",
            classification="confirmed",
            source_phrase="online payment options",
            reason="Explicitly requested; specific gateway remains a missing detail.",
            review_status="pending_review",
        ),
        Requirement(
            analysis_id=analysis.id,
            title="User authentication & login",
            description="Allow customers to log in to manage their account and view orders.",
            category="Authentication & Roles",
            classification="confirmed",
            source_phrase="user login",
            reason="Explicitly stated in the original client request.",
            review_status="pending_review",
        ),
        Requirement(
            analysis_id=analysis.id,
            title="Order tracking",
            description="Customers can track the status of placed orders.",
            category="Orders & Fulfillment",
            classification="confirmed",
            source_phrase="order tracking",
            reason="Explicitly stated in the original client request.",
            review_status="pending_review",
        ),
        Requirement(
            analysis_id=analysis.id,
            title="Admin panel management",
            description="Provide an admin panel, though exact capabilities (inventory, coupons, reports) are unspecified.",
            category="Admin Panel",
            classification="unclear",
            source_phrase="admin panel to manage things",
            reason="Mentioned verbatim, but 'manage things' does not define specific admin modules.",
            review_status="needs_clarification",
        ),
        Requirement(
            analysis_id=analysis.id,
            title="Payment gateway provider & methods",
            description="Specific gateway (e.g., Razorpay, Stripe) and supported methods (UPI, cards, COD) are missing.",
            category="Payments & Billing",
            classification="missing",
            source_phrase=None,
            reason="Not mentioned in the original request; cannot be assumed.",
            review_status="pending_review",
        ),
        Requirement(
            analysis_id=analysis.id,
            title="Delivery zones & shipping rules",
            description="No details on serviceable pin codes, delivery charges, or courier integration.",
            category="Orders & Fulfillment",
            classification="missing",
            source_phrase=None,
            reason="Not mentioned in the original request; needed for accurate quote.",
            review_status="pending_review",
        ),
    ]
    db.add_all(req_rows)
    db.flush()

    db.add_all([
        Ambiguity(
            analysis_id=analysis.id,
            requirement_id=req_rows[5].id,
            original_phrase="admin panel to manage things",
            context="and an admin panel to manage things",
            explanation="'Manage things' is vague and could mean products only, or inventory, delivery boys, coupons, and analytics.",
            clarification_needed="Which exact actions must admins perform in phase 1?",
            priority="critical",
            status="open",
        ),
        Ambiguity(
            analysis_id=analysis.id,
            original_phrase="quickly",
            context="for our organic grocery brand quickly",
            explanation="'Quickly' is subjective and not a measurable launch deadline.",
            clarification_needed="What target launch date or week count do you expect?",
            priority="critical",
            status="open",
        ),
        Ambiguity(
            analysis_id=analysis.id,
            original_phrase="modern e-commerce website",
            context="We need a modern e-commerce website",
            explanation="Visual expectations vary widely unless reference sites or brand guidelines are shared.",
            clarification_needed="Can you share 2–3 reference storefronts whose style you like?",
            priority="important",
            status="open",
        ),
    ])

    db.add_all([
        MissingInformation(
            analysis_id=analysis.id,
            title="Payment gateway selection",
            description="Gateway account, transaction fees, UPI/card/COD preferences are unspecified.",
            category="Payments",
            priority="critical",
            suggested_question="Which payment gateway and payment methods (UPI, cards, Cash on Delivery) do you want in phase 1?",
            status="open",
        ),
        MissingInformation(
            analysis_id=analysis.id,
            title="Product catalog size & content owner",
            description="Number of SKUs, product photos, descriptions, and who uploads initial catalog data are unknown.",
            category="Content",
            priority="important",
            suggested_question="Roughly how many products will you launch with, and will your team provide product photos and descriptions?",
            status="open",
        ),
    ])

    db.add_all([
        ImportantDecision(
            analysis_id=analysis.id,
            title="Confirm phase-1 admin capabilities",
            description="Decide whether admin panel covers products & orders only, or includes stock alerts and discount codes.",
            reason="Drives database schema complexity and 20–40% of development effort.",
            priority="critical",
            status="pending",
        ),
        ImportantDecision(
            analysis_id=analysis.id,
            title="Select authentication method",
            description="Decide between email/password login, phone OTP, or Google sign-in.",
            reason="OTP adds SMS provider costs and compliance steps.",
            priority="important",
            status="pending",
        ),
    ])

    db.add_all([
        ScopeItem(
            project_id=project.id,
            analysis_id=analysis.id,
            title="Product catalogue & cart checkout",
            description="Category browsing, cart, and order placement flow.",
            boundary="confirmed_scope",
            category="Core Storefront",
            source_phrase="browse products by category, add items to a cart",
            origin="client_request",
            status="accepted_working",
        ),
        ScopeItem(
            project_id=project.id,
            analysis_id=analysis.id,
            title="Admin panel scope",
            description="Exact admin features await client confirmation.",
            boundary="unclear_scope",
            category="Admin",
            source_phrase="admin panel to manage things",
            origin="client_request",
            status="needs_clarification",
        ),
        ScopeItem(
            project_id=project.id,
            analysis_id=analysis.id,
            title="Single-vendor phase 1 assumption",
            description="Assumes one organic brand store rather than a multi-vendor marketplace.",
            boundary="proposed_assumption",
            category="Architecture",
            origin="freelancer",
            status="pending_review",
        ),
        ScopeItem(
            project_id=project.id,
            analysis_id=analysis.id,
            title="Native iOS / Android mobile apps",
            description="Explicitly excluded from phase 1 per client message.",
            boundary="explicitly_excluded",
            category="Platforms",
            source_phrase="Do not include a native mobile app in this phase.",
            origin="client_request",
            status="accepted_working",
        ),
    ])

    db.commit()
    db.refresh(project)

    # Generate blueprint & risks deterministically using existing service
    try:
        understanding_service.generate_understanding_blueprint(db, demo_user.id, project.id)
    except Exception as exc:
        logger.warning("Demo blueprint seeding failed for project %s: %s", project.id, exc)

    # Add a clear sample estimation if none exists
    if not db.scalar(select(ProjectEstimation.id).where(ProjectEstimation.project_id == project.id)):
        try:
            estimation_service.generate_estimation(
                db,
                demo_user.id,
                project.id,
                hourly_rate=Decimal("1200.00"),
                currency="INR",
                hours_per_day=Decimal("6.00"),
                contingency_percent=Decimal("20.00"),
            )
        except Exception as exc:
            logger.warning("Demo estimation seeding failed for project %s: %s", project.id, exc)

    return project


def seed_demo_workspace(db: Session) -> tuple[User, Project | None]:
    user = ensure_demo_user(db)
    project = ensure_demo_sample_project(db, user)
    return user, project


if __name__ == "__main__":
    db = SessionLocal()
    try:
        user, proj = seed_demo_workspace(db)
        print(f"Demo user ready: {user.email} (id={user.id}, is_demo={user.is_demo})")
        if proj:
            print(f"Sample project ready: {proj.project_code} — {proj.project_name}")
    finally:
        db.close()
