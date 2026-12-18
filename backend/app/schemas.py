from datetime import datetime, timezone
from typing import Literal
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field, field_validator


SourceType = Literal["piped", "tube_well", "dug_well", "surface", "unknown"]
BinaryEvidence = Literal["yes", "no", "unknown"]
EColiResult = Literal["positive", "negative", "not_tested"]


class AssessmentInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    source_type: SourceType = "unknown"
    ph: float | None = Field(default=None, ge=0, le=14)
    turbidity_ntu: float | None = Field(default=None, ge=0, le=4000)
    conductivity_us_cm: float | None = Field(default=None, ge=0, le=200000)
    tds_mg_l: float | None = Field(default=None, ge=0, le=100000)
    ecoli_result: EColiResult = "not_tested"
    recent_rainfall: BinaryEvidence = "unknown"
    sanitation_risk: BinaryEvidence = "unknown"
    notes: str = Field(default="", max_length=1000)

    @field_validator("ph", "turbidity_ntu", "conductivity_us_cm", "tds_mg_l", mode="before")
    @classmethod
    def blank_as_unknown(cls, value):
        if value is None or value == "":
            return None
        return value

    @field_validator("source_type", mode="before")
    @classmethod
    def blank_source_as_unknown(cls, value):
        return "unknown" if value is None or value == "" else value

    @field_validator("ecoli_result", mode="before")
    @classmethod
    def blank_ecoli_as_not_tested(cls, value):
        return "not_tested" if value is None or value == "" else value

    @field_validator("recent_rainfall", "sanitation_risk", mode="before")
    @classmethod
    def blank_binary_as_unknown(cls, value):
        return "unknown" if value is None or value == "" else value

    @field_validator("notes", mode="before")
    @classmethod
    def blank_notes_as_empty(cls, value):
        return "" if value is None else value


class AssessmentResult(BaseModel):
    id: UUID = Field(default_factory=uuid4)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    source_type: SourceType
    risk_probability: float
    risk_category: str
    evidence_count: int
    missing_evidence: list[str]
    evidence_summary: list[dict[str, str]]
    explanations: list[str]
    recommendations: list[str]
    uncertainty: str
    exact_probability: float
    approximate_probability: float
    approximate_samples: int
    limitations: list[str]


class AssessmentRecord(AssessmentResult):
    inputs: AssessmentInput


class DashboardSummary(BaseModel):
    total_assessments: int
    average_risk: float | None
    risk_distribution: dict[str, int]
    missing_evidence_rate: float | None
    recent_assessments: list[AssessmentRecord]


class SimulationInput(BaseModel):
    baseline: AssessmentInput
    changes: dict[str, object] = Field(default_factory=dict)


class SimulationResult(BaseModel):
    baseline_probability: float
    changed_probability: float
    delta: float
    changed_assessment: AssessmentResult


class NetworkNode(BaseModel):
    id: str
    label: str
    group: str
    description: str


class NetworkEdge(BaseModel):
    source: str
    target: str


class NetworkResponse(BaseModel):
    nodes: list[NetworkNode]
    edges: list[NetworkEdge]
    model_note: str
