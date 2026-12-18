import pytest
from pydantic import ValidationError

from app.bayesian import build_model, infer_risk
from app.schemas import AssessmentInput


def test_network_is_valid_and_has_expected_risk_states():
    model = build_model()
    assert model.check_model()
    assert "Risk" in model.nodes()


def test_positive_ecoli_evidence_increases_estimated_risk():
    base = AssessmentInput(
        source_type="tube_well",
        ph=7.1,
        turbidity_ntu=2,
        conductivity_us_cm=500,
    ).model_dump()
    positive = {**base, "ecoli_result": "positive"}

    baseline_probability, _, _ = infer_risk(base)
    positive_probability, _, _ = infer_risk(positive)

    assert 0 <= baseline_probability <= 1
    assert positive_probability > baseline_probability


def test_unknown_evidence_is_marginalized_and_inference_methods_are_close():
    values = AssessmentInput().model_dump()
    exact, approximate, evidence = infer_risk(values)

    assert evidence == {}
    assert 0 <= exact <= 1
    assert 0 <= approximate <= 1
    assert abs(exact - approximate) < 0.06


@pytest.mark.parametrize(
    "field,value",
    [("ph", 14.1), ("turbidity_ntu", -1), ("conductivity_us_cm", 200001)],
)
def test_measurement_bounds_are_validated(field, value):
    with pytest.raises(ValidationError):
        AssessmentInput.model_validate({field: value})
