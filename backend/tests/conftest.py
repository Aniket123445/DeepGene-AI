"""Shared test fixtures: a small but REAL model + preprocessing pipeline.

The `artifacts` fixture trains a 3-class MLP on synthetic data with the production
code (make_preprocessor, build_mlp), saves it exactly like the real artifacts, and
`client` starts the API on it, so API tests exercise the true load/predict/explain path.
"""

import json

import joblib
import keras
import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app.core.settings import Settings
from app.main import create_app
from deepgene.models.mlp import MLPConfig, build_mlp
from deepgene.preprocessing.pipeline import make_preprocessor
from tests.fakes import CLASSES, GENES, sample


@pytest.fixture(scope="session")
def artifacts(tmp_path_factory):
    root = tmp_path_factory.mktemp("deepgene")
    art, res = root / "artifacts", root / "results"
    art.mkdir()
    rng = np.random.default_rng(0)
    y = np.repeat([0, 1, 2], 60)
    x = pd.DataFrame([sample(c, rng) for c in y], columns=GENES)
    pre = make_preprocessor(k_genes=10).fit(x, y)
    keras.utils.set_random_seed(0)
    model = build_mlp(10, 3, MLPConfig(hidden_units=[16], dropout=[0.0], learning_rate=1e-2))
    model.fit(pre.transform(x).to_numpy(np.float32), y, epochs=40, batch_size=16, verbose=0)
    model.save(art / "model.keras")
    joblib.dump(pre, art / "preprocessor.joblib")
    (art / "label_classes.json").write_text(json.dumps(CLASSES))
    (art / "best_experiment.json").write_text(json.dumps({"experiment": "test"}))
    (art / "examples.json").write_text(json.dumps(
        [{"id": "ex-1", "true_label": CLASSES[1], "expression": sample(1, rng)}]))

    for sub, name, content in [
        ("eda", "summary.json", {"expression": {"n_samples": 180}, "sample_types": {"01": 180},
                                 "missing": {"total_nan_fraction": 0},
                                 "primary_tumour": {"n_classes": 3}}),
        ("evaluation", "metrics.json", {"mlp": {"macro_f1": 0.99}}),
        ("explainability", "summary.json", {"top20_ig": {"G0": 0.1}}),
    ]:
        (res / sub).mkdir(parents=True, exist_ok=True)
        (res / sub / name).write_text(json.dumps(content))
    return art, res, rng


@pytest.fixture(scope="session")
def client(artifacts):
    art, res, _ = artifacts
    app = create_app(Settings(artifacts_dir=art, results_dir=res,
                              cors_origins=["http://localhost:5173"]))
    with TestClient(app) as c:  # context manager runs the startup (model loading)
        yield c


