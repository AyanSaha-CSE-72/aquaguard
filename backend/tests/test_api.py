import io

import pytest
from fastapi.testclient import TestClient

from app import main


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DATA_DIR", tmp_path)
    monkeypatch.setattr(main, "DATABASE_PATH", tmp_path / "test.sqlite3")
    main._initialize_database()
    return TestClient(main.app)


def test_assessment_is_persisted_and_used_in_dashboard(client):
    response = client.post(
        "/api/assess",
        json={
            "source_type": "tube_well",
            "ph": 7.2,
            "ecoli_result": "positive",
        },
    )

    assert response.status_code == 200
    assessment = response.json()
    assert assessment["risk_category"] == "high"
    assert assessment["risk_probability"] > 0
    assert assessment["inputs"]["ph"] == 7.2
    assert "Total dissolved solids" not in assessment["missing_evidence"]
    assert client.get("/api/assessment/" + assessment["id"]).status_code == 200

    dashboard = client.get("/api/dashboard").json()
    assert dashboard["total_assessments"] == 1
    assert dashboard["risk_distribution"]["high"] == 1


def test_invalid_measurement_returns_validation_error(client):
    response = client.post("/api/assess", json={"ph": 14.1})
    assert response.status_code == 422


def test_simulation_does_not_create_history_record(client):
    response = client.post(
        "/api/simulate",
        json={
            "baseline": {"source_type": "tube_well"},
            "changes": {"ecoli_result": "positive"},
        },
    )
    assert response.status_code == 200
    assert response.json()["changed_probability"] > response.json()["baseline_probability"]
    assert client.get("/api/history").json() == []


def test_csv_import_keeps_blank_fields_unknown_and_persists_valid_row(client):
    csv = b"source_type,ph,turbidity_ntu,notes\ntube_well,7.1,,\n"
    response = client.post(
        "/api/import-csv",
        files={"file": ("sample.csv", io.BytesIO(csv), "text/csv")},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["imported_count"] == 1
    assert body["errors"] == []
    assert body["assessments"][0]["inputs"]["turbidity_ntu"] is None
    assert body["assessments"][0]["inputs"]["notes"] == ""


def test_csv_rejects_unknown_columns(client):
    response = client.post(
        "/api/import-csv",
        files={"file": ("sample.csv", io.BytesIO(b"unexpected\nvalue\n"), "text/csv")},
    )
    assert response.status_code == 422
