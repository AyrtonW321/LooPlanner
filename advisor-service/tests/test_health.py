from fastapi.testclient import TestClient
from app.main import app, STATE


def test_health_reports_not_ready_when_models_absent():
    STATE["encoder"] = None
    STATE["index"] = None
    STATE["head"] = None
    client = TestClient(app)
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"ready": False, "indexTerm": None}
