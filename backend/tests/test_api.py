"""End-to-end API tests (fixtures with a real small model live in conftest.py)."""

import io

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app.core.settings import Settings
from app.main import create_app
from tests.fakes import CLASSES
from tests.fakes import sample as _sample


@pytest.fixture
def rng():
    return np.random.default_rng(42)


def test_health(client):
    r = client.get("/api/v1/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok", "model_loaded": True, "api_version": "1.0.0"}
    assert "X-Request-ID" in r.headers


def test_model_info_and_genes(client):
    info = client.get("/api/v1/model/info").json()
    assert info["classes"] == CLASSES and info["n_model_genes"] == 10
    assert info["n_input_genes"] == 30
    genes = client.get("/api/v1/model/genes").json()
    assert genes["n_genes"] == 10 and {"G0", "G1", "G2"} <= set(genes["genes"])


@pytest.mark.parametrize("cls", [0, 1, 2])
def test_predict_correct_class_and_valid_probabilities(client, rng, cls):
    r = client.post("/api/v1/predict", json={"expression": _sample(cls, rng), "top_k": 3})
    assert r.status_code == 200
    body = r.json()
    assert body["predicted_class"] == CLASSES[cls]
    assert sum(body["probabilities"].values()) == pytest.approx(1.0, abs=1e-4)
    assert len(body["top_predictions"]) == 3
    assert body["genes_imputed"] == 0 and body["warnings"] == []
    assert "not a medical diagnosis" in body["disclaimer"]


def test_predict_imputes_few_missing_and_reports_unknown(client, rng):
    s = _sample(0, rng)
    model_genes = client.get("/api/v1/model/genes").json()["genes"]
    s.pop(next(g for g in model_genes if g not in ("G0", "G1", "G2")))  # 1 of 10 = 10 %
    s["NOT_A_GENE"] = 1.0
    body = client.post("/api/v1/predict", json={"expression": s}).json()
    assert body["genes_imputed"] == 1 and body["genes_ignored"] == 1
    assert len(body["warnings"]) == 2


def test_predict_rejects_too_many_missing_genes(client):
    r = client.post("/api/v1/predict", json={"expression": {"G0": 10.0}})
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "TOO_MANY_MISSING_GENES"


@pytest.mark.parametrize("payload", [{"expression": {}}, {"expression": {"G0": "high"}},
                                     {"expression": {"G0": 1.0}, "top_k": 0}, {}])
def test_predict_validation_errors(client, payload):
    r = client.post("/api/v1/predict", json=payload)
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "VALIDATION_ERROR"


def test_batch_csv(client, rng):
    df = pd.DataFrame([_sample(0, rng), _sample(2, rng)], index=["s1", "s2"])
    csv = df.to_csv().encode()
    r = client.post("/api/v1/predict/batch", files={"file": ("x.csv", csv, "text/csv")})
    assert r.status_code == 200
    out = r.json()
    assert [o["sample_id"] for o in out] == ["s1", "s2"]
    assert [o["result"]["predicted_class"] for o in out] == [CLASSES[0], CLASSES[2]]


def test_batch_rejects_bad_input(client):
    r = client.post("/api/v1/predict/batch", files={"file": ("x.csv", b"", "text/csv")})
    assert r.status_code == 400 and r.json()["error"]["code"] == "INVALID_CSV"
    big = pd.DataFrame(np.ones((101, 3)), columns=["G0", "G1", "G2"]).to_csv().encode()
    r = client.post("/api/v1/predict/batch", files={"file": ("x.csv", io.BytesIO(big))})
    assert r.status_code == 413


def test_explain(client, rng):
    s = _sample(2, rng)
    body = client.post("/api/v1/explain", json={"expression": s, "top_k": 3}).json()
    assert body["target_class"] == CLASSES[2]
    assert body["top_genes"][0]["gene"] == "G2"  # the marker gene drives the prediction
    assert body["top_genes"][0]["direction"] == "supports"
    r = client.post("/api/v1/explain", json={"expression": s, "target_class": "nope"})
    assert r.status_code == 422 and r.json()["error"]["code"] == "UNKNOWN_CLASS"


def test_reports_and_examples(client):
    assert client.get("/api/v1/dataset/info").json()["raw"]["n_samples"] == 180
    assert client.get("/api/v1/model/performance").json()["test_set"]["mlp"]["macro_f1"] == 0.99
    assert "caveat" in client.get("/api/v1/explain/global").json()
    assert client.get("/api/v1/examples").json() == [{"id": "ex-1", "true_label": CLASSES[1]}]
    ex = client.get("/api/v1/examples/ex-1").json()
    pred = client.post("/api/v1/predict", json={"expression": ex["expression"]}).json()
    assert pred["predicted_class"] == CLASSES[1]
    assert client.get("/api/v1/examples/zzz").status_code == 404


def test_cors_allows_configured_frontend(client):
    r = client.options("/api/v1/health", headers={
        "Origin": "http://localhost:5173", "Access-Control-Request-Method": "GET"})
    assert r.headers["access-control-allow-origin"] == "http://localhost:5173"


def test_openapi_documents_all_endpoints(client):
    paths = client.get("/openapi.json").json()["paths"]
    for p in ["/api/v1/health", "/api/v1/predict", "/api/v1/predict/batch", "/api/v1/explain",
              "/api/v1/model/info", "/api/v1/model/performance", "/api/v1/dataset/info"]:
        assert p in paths


def test_app_without_model_reports_degraded(tmp_path):
    app = create_app(Settings(artifacts_dir=tmp_path, results_dir=tmp_path))
    with TestClient(app) as c:
        assert c.get("/api/v1/health").json()["status"] == "degraded"
        r = c.post("/api/v1/predict", json={"expression": {"G0": 1.0}})
        assert r.status_code == 503 and r.json()["error"]["code"] == "MODEL_NOT_LOADED"


def test_performance_includes_training_curves(artifacts, client):
    art, res, _ = artifacts
    (res / "experiments").mkdir(exist_ok=True)
    (res / "experiments" / "runs.jsonl").write_text(
        '{"experiment": "test", "seed": null, "history": {"loss": [1.0, 0.5]}}\n')
    body = client.get("/api/v1/model/performance").json()
    assert body["training_curves"] == {"loss": [1.0, 0.5]}
