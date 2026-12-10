"""Edge cases and robustness tests for the API (Phase 9).

Reuses the real-model fixtures from test_api.py.
"""

import json
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import pandas as pd
import pytest

from tests.fakes import CLASSES, GENES
from tests.fakes import sample as _sample


@pytest.fixture
def rng():
    return np.random.default_rng(7)


def _post_raw(client, body: str):
    return client.post("/api/v1/predict", content=body,
                       headers={"Content-Type": "application/json"})


@pytest.mark.parametrize("token", ["NaN", "Infinity", "-Infinity"])
def test_non_finite_json_values_rejected(client, token):
    body = '{"expression": {"G0": ' + token + ', "G1": 1.0}}'
    r = _post_raw(client, body)
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "VALIDATION_ERROR"


def test_malformed_json_rejected(client):
    r = _post_raw(client, '{"expression": {"G0": 1.0')
    assert r.status_code == 422


def test_too_many_genes_rejected(client):
    payload = {"expression": {f"X{i}": 1.0 for i in range(25_001)}}
    r = client.post("/api/v1/predict", json=payload)
    assert r.status_code == 422


def test_numeric_strings_and_negative_values_accepted(client, rng):
    s = _sample(1, rng)
    s["G5"] = -3.2  # batch-corrected data legitimately contains small negatives
    payload = json.loads(json.dumps({"expression": s}))
    payload["expression"]["G6"] = str(payload["expression"]["G6"])  # "5.13" -> 5.13
    r = client.post("/api/v1/predict", json=payload)
    assert r.status_code == 200
    assert r.json()["predicted_class"] == CLASSES[1]


def test_extreme_values_give_valid_probabilities(client, rng):
    s = {g: 1e6 for g in GENES}
    body = client.post("/api/v1/predict", json={"expression": s}).json()
    probs = list(body["probabilities"].values())
    assert all(np.isfinite(probs)) and sum(probs) == pytest.approx(1.0, abs=1e-4)


def test_prediction_is_deterministic(client, rng):
    s = _sample(2, rng)
    a = client.post("/api/v1/predict", json={"expression": s}).json()
    b = client.post("/api/v1/predict", json={"expression": s}).json()
    assert a["probabilities"] == b["probabilities"]


def test_batch_with_non_numeric_cells_treats_them_as_missing(client, rng):
    df = pd.DataFrame([_sample(0, rng)], index=["s1"])
    df = df.astype(object)
    df.iloc[0, 10] = "n/a"  # one bad cell -> treated as missing and imputed
    r = client.post("/api/v1/predict/batch",
                    files={"file": ("x.csv", df.to_csv().encode(), "text/csv")})
    assert r.status_code == 200
    res = r.json()[0]["result"]
    assert res["predicted_class"] == CLASSES[0]


def test_batch_binary_garbage_rejected(client):
    r = client.post("/api/v1/predict/batch",
                    files={"file": ("x.csv", bytes(range(256)) * 10, "text/csv")})
    assert r.status_code in (400, 422)
    assert "error" in r.json()


def test_batch_missing_file_field(client):
    r = client.post("/api/v1/predict/batch")
    assert r.status_code == 422


def test_explain_top_k_bounds(client, rng):
    s = _sample(0, rng)
    assert client.post("/api/v1/explain", json={"expression": s, "top_k": 0}).status_code == 422
    body = client.post("/api/v1/explain", json={"expression": s, "top_k": 100}).json()
    assert len(body["top_genes"]) == 10  # capped by the number of model genes


def test_unknown_route_and_method(client):
    assert client.get("/api/v1/nope").status_code == 404
    assert client.get("/api/v1/predict").status_code == 405


def test_concurrent_requests_are_correct(client):
    """20 parallel requests (the server runs inference in a thread pool)."""
    rng = np.random.default_rng(123)
    jobs = [(i % 3, _sample(i % 3, rng)) for i in range(20)]

    def call(job):
        cls, s = job
        r = client.post("/api/v1/predict", json={"expression": s})
        return cls, r.status_code, r.json()["predicted_class"]

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(call, jobs))
    assert all(status == 200 for _, status, _ in results)
    assert all(pred == CLASSES[cls] for cls, _, pred in results)


def test_request_id_is_propagated(client):
    r = client.get("/api/v1/health", headers={"X-Request-ID": "trace-123"})
    assert r.headers["X-Request-ID"] == "trace-123"
