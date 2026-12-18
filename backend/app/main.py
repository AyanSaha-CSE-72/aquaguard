from __future__ import annotations

import io
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID

import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import ValidationError

from .bayesian import infer_risk, network_definition
from .schemas import (
    AssessmentInput,
    AssessmentRecord,
    AssessmentResult,
    DashboardSummary,
    NetworkResponse,
    SimulationInput,
    SimulationResult,
)

DATA_DIR = Path(__file__).resolve().parents[1] / "data"
DATABASE_PATH = DATA_DIR / "aquaguard.sqlite3"

LIMITATIONS = [
    "AquaGuard is an educational preliminary screening tool, not a certified test or a determination of potability.",
    "The network probabilities are illustrative assumptions and are not calibrated against a validated local dataset.",
    "pH, turbidity, conductivity, and TDS do not independently establish microbiological safety.",
    "TDS is recorded as contextual information but does not update the current Bayesian posterior.",
    "A negative or unavailable E. coli result cannot guarantee that water is safe.",
]

app = FastAPI(
    title="AquaGuard API",
    description="Uncertainty-aware water-risk screening with an illustrative Bayesian network.",
    version="0.1.0",
)
frontend_url = os.getenv("FRONTEND_URL")
if frontend_url and "://" not in frontend_url:
    frontend_url = f"https://{frontend_url}"
if frontend_url:
    frontend_url = frontend_url.rstrip("/")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        *([frontend_url] if frontend_url else []),
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _connect() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def _initialize_database() -> None:
    with _connect() as connection:
        connection.execute(
            """CREATE TABLE IF NOT EXISTS assessments (
                id TEXT PRIMARY KEY,
                created_at TEXT NOT NULL,
                risk_probability REAL NOT NULL,
                risk_category TEXT NOT NULL,
                inputs_json TEXT NOT NULL,
                result_json TEXT NOT NULL
            )"""
        )


_initialize_database()


def _risk_category(probability: float) -> str:
    if probability < 0.15:
        return "low"
    if probability < 0.35:
        return "moderate"
    if probability < 0.65:
        return "elevated"
    return "high"


def _assess(payload: AssessmentInput) -> AssessmentResult:
    values = payload.model_dump()
    exact, approximate, evidence = infer_risk(values)
    probability = exact
    category = _risk_category(probability)
    missing: list[str] = []
    if payload.source_type == "unknown":
        missing.append("Water source type")
    if payload.ph is None:
        missing.append("pH")
    if payload.turbidity_ntu is None:
        missing.append("Turbidity")
    if payload.conductivity_us_cm is None:
        missing.append("Electrical conductivity")
    if payload.ecoli_result == "not_tested":
        missing.append("E. coli test")
    if payload.recent_rainfall == "unknown":
        missing.append("Recent rainfall")
    if payload.sanitation_risk == "unknown":
        missing.append("Nearby sanitation risk")

    evidence_summary: list[dict[str, str]] = []
    explanations: list[str] = []
    if payload.turbidity_ntu is not None:
        state = "elevated" if payload.turbidity_ntu > 5 else "within screening range"
        evidence_summary.append(
            {"label": "Turbidity", "value": f"{payload.turbidity_ntu:g} NTU · {state}"}
        )
        if payload.turbidity_ntu > 5:
            explanations.append(
                "Elevated turbidity contributes a physical-quality signal in this model; it does not identify a contaminant by itself."
            )
    if payload.ph is not None:
        state = "outside screening range" if evidence.get("PH") == "out_of_range" else "within screening range"
        evidence_summary.append({"label": "pH", "value": f"{payload.ph:g} · {state}"})
        if evidence.get("PH") == "out_of_range":
            explanations.append("The reported pH is outside the model's 6.5–8.5 screening range.")
    if payload.conductivity_us_cm is not None:
        state = "elevated indicator" if evidence.get("Conductivity") == "elevated" else "not elevated"
        evidence_summary.append(
            {"label": "Conductivity", "value": f"{payload.conductivity_us_cm:g} µS/cm · {state}"}
        )
        if evidence.get("Conductivity") == "elevated":
            explanations.append(
                "Elevated conductivity can reflect dissolved ions but does not identify which substances are present."
            )
    if payload.tds_mg_l is not None:
        evidence_summary.append({"label": "TDS", "value": f"{payload.tds_mg_l:g} mg/L"})
    if payload.ecoli_result != "not_tested":
        evidence_summary.append({"label": "E. coli", "value": payload.ecoli_result.capitalize()})
        if payload.ecoli_result == "positive":
            explanations.append(
                "A positive E. coli result is strong microbiological evidence in the model and warrants prompt confirmatory testing and public-health guidance."
            )
        else:
            explanations.append(
                "The reported negative E. coli result lowers the model's microbial-risk estimate but does not establish that water is safe."
            )
    if payload.recent_rainfall != "unknown":
        evidence_summary.append({"label": "Recent rainfall", "value": payload.recent_rainfall.capitalize()})
        if payload.recent_rainfall == "yes":
            explanations.append("Recent rainfall raises the environmental-risk estimate in this model.")
    if payload.sanitation_risk != "unknown":
        evidence_summary.append(
            {"label": "Nearby sanitation risk", "value": payload.sanitation_risk.capitalize()}
        )
        if payload.sanitation_risk == "yes":
            explanations.append("Reported nearby sanitation risk contributes to the environmental-risk estimate.")
    if payload.source_type != "unknown":
        evidence_summary.append(
            {"label": "Source type", "value": payload.source_type.replace("_", " ").capitalize()}
        )
    if not explanations:
        explanations.append(
            "No strong positive indicator was submitted; missing or indirect evidence means this should not be interpreted as a safety clearance."
        )
    explanations.append(
        f"The posterior is {probability:.1%} under the current illustrative model and the evidence entered."
    )

    recommendations = [
        "Arrange appropriate laboratory testing, including microbiological testing where relevant.",
        "Do not infer safety from clear appearance, pH, turbidity, conductivity, or TDS alone.",
    ]
    if payload.ecoli_result == "positive" or category in {"elevated", "high"}:
        recommendations.insert(
            0,
            "Treat the result as a reason for prompt follow-up; consider an alternative verified source and follow local public-health guidance.",
        )
    elif missing:
        recommendations.insert(
            0,
            "Collect the missing measurements or test results to reduce uncertainty; prioritize a certified microbiological test.",
        )
    if payload.notes:
        evidence_summary.append({"label": "Observation", "value": payload.notes})

    observed_count = len(evidence)
    uncertainty = (
        "High — few independent observations are available."
        if observed_count < 3
        else "Moderate — the estimate still depends on uncalibrated model assumptions."
    )
    return AssessmentResult(
        source_type=payload.source_type,
        risk_probability=probability,
        risk_category=category,
        evidence_count=observed_count,
        missing_evidence=missing,
        evidence_summary=evidence_summary,
        explanations=explanations,
        recommendations=recommendations,
        uncertainty=uncertainty,
        exact_probability=exact,
        approximate_probability=approximate,
        approximate_samples=8000,
        limitations=LIMITATIONS,
    )


def _store(payload: AssessmentInput, result: AssessmentResult) -> AssessmentRecord:
    created_at = datetime.now(timezone.utc)
    record = AssessmentRecord(
        **{
            **result.model_dump(),
            "created_at": created_at,
            "inputs": payload.model_dump(),
        }
    )
    with _connect() as connection:
        connection.execute(
            """INSERT INTO assessments
               (id, created_at, risk_probability, risk_category, inputs_json, result_json)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (
                str(record.id),
                record.created_at.isoformat(),
                record.risk_probability,
                record.risk_category,
                payload.model_dump_json(),
                record.model_dump_json(),
            ),
        )
    return record


def _record_from_row(row: sqlite3.Row) -> AssessmentRecord:
    return AssessmentRecord.model_validate_json(row["result_json"])


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "AquaGuard API"}


@app.get("/api/network", response_model=NetworkResponse)
def get_network() -> NetworkResponse:
    nodes, edges = network_definition()
    return NetworkResponse(
        nodes=nodes,
        edges=edges,
        model_note="Illustrative, uncalibrated probabilities for education and prototyping only.",
    )


@app.post("/api/assess", response_model=AssessmentRecord)
def create_assessment(payload: AssessmentInput) -> AssessmentRecord:
    return _store(payload, _assess(payload))


@app.post("/api/update-evidence", response_model=AssessmentRecord)
def update_evidence(payload: AssessmentInput) -> AssessmentRecord:
    return _store(payload, _assess(payload))


@app.post("/api/simulate", response_model=SimulationResult)
def simulate(payload: SimulationInput) -> SimulationResult:
    changed = payload.baseline.model_dump()
    unknown_fields = set(payload.changes) - set(AssessmentInput.model_fields)
    if unknown_fields:
        raise HTTPException(
            status_code=422,
            detail=f"Unsupported simulation field(s): {', '.join(sorted(unknown_fields))}",
        )
    changed.update(payload.changes)
    try:
        changed_input = AssessmentInput.model_validate(changed)
    except ValidationError as error:
        raise HTTPException(status_code=422, detail=error.errors()) from error
    baseline_result = _assess(payload.baseline)
    changed_result = _assess(changed_input)
    return SimulationResult(
        baseline_probability=baseline_result.risk_probability,
        changed_probability=changed_result.risk_probability,
        delta=changed_result.risk_probability - baseline_result.risk_probability,
        changed_assessment=changed_result,
    )


@app.get("/api/history", response_model=list[AssessmentRecord])
def assessment_history(limit: int = 50) -> list[AssessmentRecord]:
    if limit < 1 or limit > 200:
        raise HTTPException(status_code=422, detail="limit must be between 1 and 200")
    with _connect() as connection:
        rows = connection.execute(
            "SELECT result_json FROM assessments ORDER BY created_at DESC LIMIT ?", (limit,)
        ).fetchall()
    return [AssessmentRecord.model_validate_json(row["result_json"]) for row in rows]


@app.get("/api/dashboard", response_model=DashboardSummary)
def dashboard() -> DashboardSummary:
    with _connect() as connection:
        rows = connection.execute(
            "SELECT result_json FROM assessments ORDER BY created_at DESC"
        ).fetchall()
    records = [AssessmentRecord.model_validate_json(row["result_json"]) for row in rows]
    distribution = {"low": 0, "moderate": 0, "elevated": 0, "high": 0}
    for record in records:
        distribution[record.risk_category] += 1
    return DashboardSummary(
        total_assessments=len(records),
        average_risk=(
            sum(record.risk_probability for record in records) / len(records)
            if records
            else None
        ),
        risk_distribution=distribution,
        missing_evidence_rate=(
            sum(bool(record.missing_evidence) for record in records) / len(records)
            if records
            else None
        ),
        recent_assessments=records[:5],
    )


@app.get("/api/assessment/{assessment_id}", response_model=AssessmentRecord)
def get_assessment(assessment_id: UUID) -> AssessmentRecord:
    with _connect() as connection:
        row = connection.execute(
            "SELECT result_json FROM assessments WHERE id = ?", (str(assessment_id),)
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Assessment not found")
    return AssessmentRecord.model_validate_json(row["result_json"])


@app.post("/api/import-csv")
async def import_csv(file: UploadFile = File(...)) -> dict:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=415, detail="Upload a .csv file.")
    contents = await file.read()
    if len(contents) > 2_000_000:
        raise HTTPException(status_code=413, detail="CSV files must be 2 MB or smaller.")
    try:
        frame = pd.read_csv(io.BytesIO(contents))
        frame = frame.astype(object).where(pd.notna(frame), None)
    except (UnicodeDecodeError, pd.errors.ParserError, pd.errors.EmptyDataError) as error:
        raise HTTPException(status_code=400, detail=f"Could not parse CSV: {error}") from error
    if frame.empty:
        raise HTTPException(status_code=400, detail="The CSV has no data rows.")
    allowed = set(AssessmentInput.model_fields)
    unknown_columns = set(frame.columns) - allowed
    if unknown_columns:
        raise HTTPException(
            status_code=422,
            detail=f"Unsupported CSV column(s): {', '.join(sorted(unknown_columns))}",
        )
    imported, errors = [], []
    for index, row in enumerate(frame.to_dict(orient="records"), start=2):
        try:
            payload = AssessmentInput.model_validate(row)
            imported.append(_store(payload, _assess(payload)))
        except ValidationError as error:
            errors.append({"row": index, "errors": error.errors()})
    return {"imported_count": len(imported), "errors": errors, "assessments": imported}
