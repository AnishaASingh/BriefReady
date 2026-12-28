"""
Transparent, deterministic project estimation engine derived from real saved
requirements and scope items. Never invents guaranteed prices or timelines;
missing information is excluded from baseline hours and flagged explicitly.
"""
import csv
import io
import math
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP

from fastapi import HTTPException, status
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session, joinedload

from app.models.estimation import ProjectEstimation
from app.models.requirement import RequirementAnalysis
from app.models.validation import ScopeItem
from app.schemas.estimation import (
    AdjustEstimationRequest,
    EstimationItemOut,
    EstimationModuleOut,
    EstimationOut,
    EstimationSummaryOut,
)
from app.services.project_service import get_project_for_user

ALLOWED_CURRENCIES = {"USD", "EUR", "GBP", "INR", "CAD", "AUD"}

# Transparent keyword-based complexity rubric (EN + HI + MR; hours = expected baseline dev effort)
_VERY_HIGH_KW = (
    "marketplace", "multi-vendor", "real-time", "realtime", "video", "streaming",
    "ai ", "machine learning", "ml ", "blockchain", "erp", "billing engine", "encryption",
    "multilingual", "multi-language", "recommendation", "websocket", "chat",
    "मार्केटप्लेस", "रीयल-टाइम", "लाइव चैट", "मल्टी-लैंग्वेज", "बहुभाषिक", "वीडियो", "व्हिडिओ", "एआई",
)
_HIGH_KW = (
    "payment", "checkout", "gateway", "admin panel", "dashboard", "analytics",
    "integration", "api", "webhook", "notification", "whatsapp", "email", "otp",
    "inventory", "report", "export", "booking", "scheduling", "calendar", "oauth",
    "role", "permission", "workflow", "tracking", "subscription",
    "पेमेंट", "भुगतान", "चेकआउट", "एडमिन", "अॅडमिन", "डॅशबोर्ड", "डैशबोर्ड", "बुकिंग", "अपॉइंटमेंट",
    "व्हाट्सएप", "ईमेल", "ओटीपी", "नोटिफिकेशन", "रिपोर्ट", "ट्रैकिंग", "ट्रॅकिंग", "इन्वेंटरी", "सब्सक्रिप्शन",
)
_MEDIUM_KW = (
    "login", "auth", "register", "signup", "profile", "account", "search", "filter",
    "cart", "order", "review", "rating", "upload", "catalog", "product", "crud",
    "form", "settings", "cms", "blog", "email template",
    "लॉगिन", "साइनअप", "खाता", "प्रोफाइल", "खोज", "शोध", "कार्ट", "ऑर्डर", "उत्पाद", "प्रोडक्ट",
    "समीक्षा", "रेटिंग", "अपलोड", "फॉर्म", "सेटिंग",
)


def _q2(val: Decimal | float) -> Decimal:
    return Decimal(str(val)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _classify_item(title: str, description: str, category: str) -> tuple[str, float, str]:
    blob = f" {title} {description} {category} ".lower()
    if any(k in blob for k in _VERY_HIGH_KW):
        return "Very High", 28.0, "High architectural/integration complexity keywords matched (28h baseline)."
    if any(k in blob for k in _HIGH_KW):
        return "High", 18.0, "Significant backend, external integration, or multi-state logic (18h baseline)."
    if any(k in blob for k in _MEDIUM_KW):
        return "Medium", 10.0, "Standard interactive feature with CRUD/validation (10h baseline)."
    return "Low", 6.0, "Focused UI or straightforward requirement (6h baseline)."


def _uncertainty_multipliers(classification: str) -> tuple[float, float]:
    if classification == "confirmed":
        return 0.90, 1.15
    if classification == "review":
        return 0.90, 1.30
    if classification == "unclear":
        return 0.85, 1.50
    return 0.85, 1.60


def _module_complexity(hours: float) -> str:
    if hours >= 45:
        return "Very High"
    if hours >= 24:
        return "High"
    if hours >= 12:
        return "Medium"
    return "Low"


def _overall_complexity(total_hours: float) -> str:
    if total_hours >= 260:
        return "Enterprise"
    if total_hours >= 140:
        return "Complex"
    if total_hours >= 60:
        return "Moderate"
    return "Simple"


def _serialize(row: ProjectEstimation) -> EstimationOut:
    return EstimationOut(
        id=row.id,
        project_id=row.project_id,
        analysis_id=row.analysis_id,
        estimation_version=row.estimation_version,
        currency=row.currency,
        hourly_rate=row.hourly_rate,
        hours_per_day=row.hours_per_day,
        contingency_percent=row.contingency_percent,
        total_hours_low=row.total_hours_low,
        total_hours_expected=row.total_hours_expected,
        total_hours_high=row.total_hours_high,
        duration_days_low=row.duration_days_low,
        duration_days_expected=row.duration_days_expected,
        duration_days_high=row.duration_days_high,
        cost_low=row.cost_low,
        cost_expected=row.cost_expected,
        cost_high=row.cost_high,
        overall_complexity=row.overall_complexity,
        uncertainty_level=row.uncertainty_level,
        modules=[EstimationModuleOut.model_validate(m) for m in (row.modules_json or [])],
        high_effort_items=[EstimationItemOut.model_validate(i) for i in (row.high_effort_items_json or [])],
        assumptions=row.assumptions_json or [],
        unconfirmed_warnings=row.unconfirmed_warnings_json or [],
        methodology_note=row.methodology_note,
        is_manually_adjusted=row.is_manually_adjusted,
        adjustment_note=row.adjustment_note,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def _recompute_totals(
    modules: list[dict],
    hourly_rate: Decimal | None,
    hours_per_day: Decimal,
    contingency_percent: Decimal,
) -> dict:
    base_low = sum(float(m["hours_low"]) for m in modules)
    base_exp = sum(float(m["hours_expected"]) for m in modules)
    base_high = sum(float(m["hours_high"]) for m in modules)

    mult = 1.0 + float(contingency_percent) / 100.0
    total_low = _q2(base_low)
    total_exp = _q2(base_exp * mult)
    total_high = _q2(base_high * mult)

    hpd = float(hours_per_day) if float(hours_per_day) > 0 else 6.0
    days_low = max(1, math.ceil(float(total_low) / hpd)) if float(total_low) > 0 else 0
    days_exp = max(1, math.ceil(float(total_exp) / hpd)) if float(total_exp) > 0 else 0
    days_high = max(1, math.ceil(float(total_high) / hpd)) if float(total_high) > 0 else 0

    cost_low = _q2(total_low * hourly_rate) if hourly_rate is not None else None
    cost_exp = _q2(total_exp * hourly_rate) if hourly_rate is not None else None
    cost_high = _q2(total_high * hourly_rate) if hourly_rate is not None else None

    for m in modules:
        m["cost_expected"] = (
            float(_q2(Decimal(str(m["hours_expected"])) * hourly_rate))
            if hourly_rate is not None
            else None
        )

    return {
        "total_hours_low": total_low,
        "total_hours_expected": total_exp,
        "total_hours_high": total_high,
        "duration_days_low": days_low,
        "duration_days_expected": days_exp,
        "duration_days_high": days_high,
        "cost_low": cost_low,
        "cost_expected": cost_exp,
        "cost_high": cost_high,
        "overall_complexity": _overall_complexity(float(total_exp)),
    }


def generate_estimation(
    db: Session,
    user_id: int,
    project_id: int,
    *,
    hourly_rate: Decimal | None = None,
    currency: str | None = None,
    hours_per_day: Decimal = Decimal("6.00"),
    contingency_percent: Decimal = Decimal("20.00"),
) -> EstimationOut:
    project = get_project_for_user(db, user_id, project_id)
    curr = (currency or project.currency or "USD").strip().upper()
    if curr not in ALLOWED_CURRENCIES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Currency must be one of: {', '.join(sorted(ALLOWED_CURRENCIES))}.",
        )

    analysis = (
        db.scalars(
            select(RequirementAnalysis)
            .options(
                joinedload(RequirementAnalysis.requirements),
                joinedload(RequirementAnalysis.ambiguities),
                joinedload(RequirementAnalysis.missing_information),
            )
            .where(RequirementAnalysis.project_id == project.id)
            .order_by(desc(RequirementAnalysis.analysis_version))
        )
        .unique()
        .first()
    )

    scope_items = list(
        db.scalars(
            select(ScopeItem).where(ScopeItem.project_id == project.id)
        ).all()
    )

    grouped: dict[str, list[dict]] = defaultdict(list)
    high_effort: list[dict] = []
    warnings: list[str] = []
    missing_count = 0
    unclear_count = 0

    if analysis:
        for req in analysis.requirements:
            if req.classification == "missing":
                missing_count += 1
                warnings.append(
                    f"Missing information excluded from baseline hours: \"{req.title}\" — confirm details before quoting."
                )
                continue
            if req.classification == "unclear":
                unclear_count += 1

            complexity, base_h, basis = _classify_item(req.title, req.description, req.category)
            lo_m, hi_m = _uncertainty_multipliers(req.classification)
            item = {
                "requirement_id": req.id,
                "title": req.title,
                "classification": req.classification,
                "complexity": complexity,
                "base_hours": base_h,
                "hours_low": round(base_h * lo_m, 1),
                "hours_expected": round(base_h, 1),
                "hours_high": round(base_h * hi_m, 1),
                "is_high_effort": base_h >= 18.0 or complexity in {"High", "Very High"},
                "basis": basis,
            }
            grouped[req.category or "General"].append(item)
            if item["is_high_effort"]:
                high_effort.append(item)

        open_amb = sum(1 for a in analysis.ambiguities if a.status == "open")
        open_missing = sum(1 for m in analysis.missing_information if m.status == "open")
        if open_amb > 0:
            warnings.append(f"{open_amb} open ambiguity flag(s) may widen delivery effort until clarified.")
        if open_missing > 0:
            warnings.append(f"{open_missing} open missing-information question(s) are NOT counted as confirmed scope.")
    else:
        warnings.append(
            "No Requirement Intelligence analysis saved yet. Estimate includes project setup baseline only; run Requirement Analysis for accurate module estimates."
        )

    # Include manually added valid ScopeItems (avoiding duplicates already linked to requirements)
    included_req_ids = {r.id for r in analysis.requirements} if analysis else set()
    included_titles = {
        r.title.strip().lower() for r in analysis.requirements
    } if analysis else set()
    for s in scope_items:
        if s.boundary == "explicitly_excluded":
            continue
        if s.boundary == "proposed_assumption":
            if s.status != "rejected":
                warnings.append(f"Proposed assumption \"{s.title}\" requires client confirmation before quoting.")
            continue
        if s.status == "rejected":
            continue
        if s.requirement_id and s.requirement_id in included_req_ids:
            continue
        if s.title.strip().lower() in included_titles:
            continue
        included_titles.add(s.title.strip().lower())
        complexity, base_h, basis = _classify_item(s.title, s.description, s.category)
        lo_m, hi_m = _uncertainty_multipliers("confirmed" if s.boundary == "confirmed_scope" else "unclear")
        item = {
            "requirement_id": s.requirement_id,
            "title": s.title,
            "classification": "confirmed" if s.boundary == "confirmed_scope" else "unclear",
            "complexity": complexity,
            "base_hours": base_h,
            "hours_low": round(base_h * lo_m, 1),
            "hours_expected": round(base_h, 1),
            "hours_high": round(base_h * hi_m, 1),
            "is_high_effort": base_h >= 18.0 or complexity in {"High", "Very High"},
            "basis": f"{basis} (From custom scope item.)",
        }
        grouped[s.category or "Custom Scope"].append(item)
        if item["is_high_effort"]:
            high_effort.append(item)

    # Add baseline Engineering Setup, QA & Deployment module
    grouped["Setup, QA & Deployment"] = [
        {
            "requirement_id": None,
            "title": "Architecture setup, database & environment",
            "classification": "confirmed",
            "complexity": "Low",
            "base_hours": 6.0,
            "hours_low": 5.0,
            "hours_expected": 6.0,
            "hours_high": 8.0,
            "is_high_effort": False,
            "basis": "Standard project foundation and MySQL/deployment setup allowance (6h).",
        },
        {
            "requirement_id": None,
            "title": "Testing, QA & deployment handoff",
            "classification": "confirmed",
            "complexity": "Medium",
            "base_hours": 8.0,
            "hours_low": 6.0,
            "hours_expected": 8.0,
            "hours_high": 12.0,
            "is_high_effort": False,
            "basis": "Standard end-to-end verification and production release allowance (8h).",
        },
    ]

    modules: list[dict] = []
    for mod_name, items in grouped.items():
        h_low = round(sum(i["hours_low"] for i in items), 1)
        h_exp = round(sum(i["hours_expected"] for i in items), 1)
        h_high = round(sum(i["hours_high"] for i in items), 1)
        modules.append(
            {
                "module_name": mod_name,
                "item_count": len(items),
                "complexity": _module_complexity(h_exp),
                "hours_low": h_low,
                "hours_expected": h_exp,
                "hours_high": h_high,
                "cost_expected": None,
                "is_manually_adjusted": False,
                "items": items,
            }
        )

    if unclear_count >= 3 or missing_count >= 3 or not analysis:
        uncertainty = "High"
    elif unclear_count >= 1 or missing_count >= 1:
        uncertainty = "Moderate"
    else:
        uncertainty = "Low"

    assumptions = [
        f"Working pace assumes {hours_per_day} productive engineering hours per working day.",
        f"Expected & High totals include a {contingency_percent}% contingency buffer for reviews, revisions, and edge cases.",
        "Estimates cover software development only; third-party SaaS fees, domains, hosting, and paid APIs are excluded.",
        "Missing information is never silently assumed into confirmed scope hours.",
    ]
    if hourly_rate is None:
        assumptions.append("No hourly rate entered — approximate cost is left blank rather than invented.")

    totals = _recompute_totals(modules, hourly_rate, hours_per_day, contingency_percent)

    max_ver = db.scalar(
        select(func.max(ProjectEstimation.estimation_version)).where(
            ProjectEstimation.project_id == project.id
        )
    )
    next_ver = (max_ver or 0) + 1

    methodology = (
        "Indicative bottom-up estimate derived deterministically from saved requirements using a transparent "
        "complexity rubric (Low: 6h, Medium: 10h, High: 18h, Very High: 28h), classification-based uncertainty "
        "bands (Confirmed: 0.90–1.15×, Review: 0.90–1.30×, Unclear: 0.85–1.50×), a standard Setup/QA module (14h), "
        "and a user-configurable contingency buffer."
    )

    row = ProjectEstimation(
        project_id=project.id,
        analysis_id=analysis.id if analysis else None,
        created_by_user_id=user_id,
        estimation_version=next_ver,
        currency=curr,
        hourly_rate=_q2(hourly_rate) if hourly_rate is not None else None,
        hours_per_day=_q2(hours_per_day),
        contingency_percent=_q2(contingency_percent),
        total_hours_low=totals["total_hours_low"],
        total_hours_expected=totals["total_hours_expected"],
        total_hours_high=totals["total_hours_high"],
        duration_days_low=totals["duration_days_low"],
        duration_days_expected=totals["duration_days_expected"],
        duration_days_high=totals["duration_days_high"],
        cost_low=totals["cost_low"],
        cost_expected=totals["cost_expected"],
        cost_high=totals["cost_high"],
        overall_complexity=totals["overall_complexity"],
        uncertainty_level=uncertainty,
        modules_json=modules,
        high_effort_items_json=high_effort,
        assumptions_json=assumptions,
        unconfirmed_warnings_json=warnings,
        methodology_note=methodology,
        is_manually_adjusted=False,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _serialize(row)


def list_estimations(
    db: Session, user_id: int, project_id: int
) -> list[EstimationSummaryOut]:
    project = get_project_for_user(db, user_id, project_id)
    rows = db.scalars(
        select(ProjectEstimation)
        .where(ProjectEstimation.project_id == project.id)
        .order_by(desc(ProjectEstimation.estimation_version))
    ).all()
    return [EstimationSummaryOut.model_validate(r) for r in rows]


def get_latest_estimation(
    db: Session, user_id: int, project_id: int
) -> EstimationOut | None:
    project = get_project_for_user(db, user_id, project_id)
    row = db.scalars(
        select(ProjectEstimation)
        .where(ProjectEstimation.project_id == project.id)
        .order_by(desc(ProjectEstimation.estimation_version))
    ).first()
    return _serialize(row) if row else None


def get_estimation(
    db: Session, user_id: int, project_id: int, estimation_id: int
) -> EstimationOut:
    project = get_project_for_user(db, user_id, project_id)
    row = db.scalar(
        select(ProjectEstimation).where(
            ProjectEstimation.id == estimation_id,
            ProjectEstimation.project_id == project.id,
        )
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Estimation not found.")
    return _serialize(row)


def adjust_estimation(
    db: Session,
    user_id: int,
    project_id: int,
    estimation_id: int,
    payload: AdjustEstimationRequest,
) -> EstimationOut:
    project = get_project_for_user(db, user_id, project_id)
    row = db.scalar(
        select(ProjectEstimation).where(
            ProjectEstimation.id == estimation_id,
            ProjectEstimation.project_id == project.id,
        )
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Estimation not found.")

    if payload.currency is not None:
        curr = payload.currency.strip().upper()
        if curr not in ALLOWED_CURRENCIES:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"Currency must be one of: {', '.join(sorted(ALLOWED_CURRENCIES))}.",
            )
        row.currency = curr

    fields_set = payload.model_fields_set
    if "hourly_rate" in fields_set:
        row.hourly_rate = _q2(payload.hourly_rate) if payload.hourly_rate is not None else None
    if payload.hours_per_day is not None:
        row.hours_per_day = _q2(payload.hours_per_day)
    if payload.contingency_percent is not None:
        row.contingency_percent = _q2(payload.contingency_percent)

    modules = [dict(m) for m in (row.modules_json or [])]
    if payload.module_adjustments:
        adj_map = {a.module_name.strip().lower(): float(a.hours_expected) for a in payload.module_adjustments}
        for m in modules:
            key = m["module_name"].strip().lower()
            if key in adj_map:
                new_exp = round(adj_map[key], 1)
                ratio_lo = (m["hours_low"] / m["hours_expected"]) if m["hours_expected"] else 0.9
                ratio_hi = (m["hours_high"] / m["hours_expected"]) if m["hours_expected"] else 1.25
                m["hours_expected"] = new_exp
                m["hours_low"] = round(new_exp * ratio_lo, 1)
                m["hours_high"] = round(new_exp * ratio_hi, 1)
                m["complexity"] = _module_complexity(new_exp)
                m["is_manually_adjusted"] = True

    totals = _recompute_totals(modules, row.hourly_rate, row.hours_per_day, row.contingency_percent)
    row.modules_json = modules
    row.total_hours_low = totals["total_hours_low"]
    row.total_hours_expected = totals["total_hours_expected"]
    row.total_hours_high = totals["total_hours_high"]
    row.duration_days_low = totals["duration_days_low"]
    row.duration_days_expected = totals["duration_days_expected"]
    row.duration_days_high = totals["duration_days_high"]
    row.cost_low = totals["cost_low"]
    row.cost_expected = totals["cost_expected"]
    row.cost_high = totals["cost_high"]
    row.overall_complexity = totals["overall_complexity"]
    row.is_manually_adjusted = True
    if payload.adjustment_note is not None:
        row.adjustment_note = payload.adjustment_note.strip() or None

    db.commit()
    db.refresh(row)
    return _serialize(row)


def _csv_safe(val: object) -> str:
    s = "" if val is None else str(val)
    if s and s[0] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{s}"
    return s


def export_estimation_csv(
    db: Session, user_id: int, project_id: int, estimation_id: int
) -> tuple[str, str]:
    project = get_project_for_user(db, user_id, project_id)
    est = get_estimation(db, user_id, project_id, estimation_id)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([
        "Module", "Requirement / Item", "Classification", "Complexity",
        "Hours Low", "Hours Expected", "Hours High", "High Effort", "Basis",
    ])
    for m in est.modules:
        for item in m.items:
            writer.writerow([
                _csv_safe(m.module_name),
                _csv_safe(item.title),
                _csv_safe(item.classification),
                _csv_safe(item.complexity),
                _csv_safe(item.hours_low),
                _csv_safe(item.hours_expected),
                _csv_safe(item.hours_high),
                _csv_safe("Yes" if item.is_high_effort else "No"),
                _csv_safe(item.basis),
            ])
    writer.writerow([])
    writer.writerow(["Summary (Indicative — Not a Guaranteed Quote)"])
    writer.writerow(["Total Hours Low", _csv_safe(est.total_hours_low)])
    writer.writerow(["Total Hours Expected (with contingency)", _csv_safe(est.total_hours_expected)])
    writer.writerow(["Total Hours High (with contingency)", _csv_safe(est.total_hours_high)])
    writer.writerow(["Duration Days Expected", _csv_safe(est.duration_days_expected)])
    writer.writerow(["Currency", _csv_safe(est.currency)])
    writer.writerow(["Hourly Rate", _csv_safe(est.hourly_rate if est.hourly_rate is not None else "Not set")])
    writer.writerow(["Approx. Cost Expected", _csv_safe(est.cost_expected if est.cost_expected is not None else "Not set")])
    writer.writerow(["Contingency %", _csv_safe(est.contingency_percent)])
    writer.writerow(["Overall Complexity", _csv_safe(est.overall_complexity)])
    writer.writerow(["Uncertainty Level", _csv_safe(est.uncertainty_level)])
    writer.writerow(["Manually Adjusted", _csv_safe("Yes" if est.is_manually_adjusted else "No")])

    filename = f"briefready-{project.project_code.lower()}-estimate-v{est.estimation_version}.csv"
    return filename, buf.getvalue()


def delete_estimation(
    db: Session, user_id: int, project_id: int, estimation_id: int
) -> None:
    project = get_project_for_user(db, user_id, project_id)
    row = db.scalar(
        select(ProjectEstimation).where(
            ProjectEstimation.id == estimation_id,
            ProjectEstimation.project_id == project.id,
        )
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Estimation not found.")
    db.delete(row)
    db.commit()
