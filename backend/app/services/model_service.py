"""ModelService: loads the trained artifacts once and serves predictions/explanations.

Input contract
--------------
Clients send RAW expression values in the same units as the training data
(UCSC Xena TCGA PANCAN EB++ RNA-Seq, already log-scaled), keyed by gene symbol.
The saved Phase 4 pipeline (median imputation -> variance filter -> gene selection
-> standardisation) is applied unchanged, so training and serving cannot drift.

Missing genes
-------------
Only the model's selected genes matter. Missing ones are filled with the TRAINING
median (that is what the fitted imputer does). If more than
``max_missing_fraction`` of the model genes are missing, the request is rejected:
a prediction built mostly from imputed values would be meaningless.
"""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from pathlib import Path

import joblib
import keras
import numpy as np
import pandas as pd

from app.core.errors import APIError
from app.core.settings import Settings
from deepgene.config import DISCLAIMER
from deepgene.explainability.integrated_gradients import integrated_gradients
from deepgene.preprocessing.pipeline import selected_genes

logger = logging.getLogger("deepgene.api")


@dataclass
class Prepared:
    x: np.ndarray  # model-ready features (n, k)
    n_missing: list[int]
    n_unknown: list[int]


class ModelService:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        a = settings.artifacts_dir
        required = ["model.keras", "preprocessor.joblib", "label_classes.json"]
        missing = [f for f in required if not (a / f).exists()]
        if missing:
            raise FileNotFoundError(f"Missing artifacts in {a}: {missing}")

        self.model = keras.saving.load_model(a / "model.keras")
        self.preprocessor = joblib.load(a / "preprocessor.joblib")
        self.classes: list[str] = json.loads((a / "label_classes.json").read_text())
        self.input_genes: list[str] = [str(g) for g in self.preprocessor.feature_names_in_]
        self.model_genes: list[str] = selected_genes(self.preprocessor)
        self._model_gene_set = set(self.model_genes)
        self._input_gene_set = set(self.input_genes)
        self.best_experiment = self._read_json(a / "best_experiment.json")
        self.examples = self._read_json(a / "examples.json") or []
        logger.info("Model loaded: %d input genes, %d model genes, %d classes",
                    len(self.input_genes), len(self.model_genes), len(self.classes))

    # ------------------------------------------------------------------ helpers
    @staticmethod
    def _read_json(path: Path):
        return json.loads(path.read_text()) if path.exists() else None

    def report(self, *parts: str):
        """Read a JSON report from the results directory (None if absent)."""
        return self._read_json(self.settings.results_dir.joinpath(*parts))

    def prepare(self, samples: list[dict[str, float]]) -> Prepared:
        frame = pd.DataFrame(
            [{g: v for g, v in s.items() if g in self._input_gene_set} for s in samples],
            columns=self.input_genes, dtype="float32",
        )
        n_missing, n_unknown = [], []
        for i, s in enumerate(samples):
            present = self._model_gene_set.intersection(s)
            missing = len(self.model_genes) - len(present)
            frac = missing / len(self.model_genes)
            if frac > self.settings.max_missing_fraction:
                raise APIError(
                    422, "TOO_MANY_MISSING_GENES",
                    f"Sample {i}: {missing} of {len(self.model_genes)} model genes are missing "
                    f"({frac:.0%}); the limit is {self.settings.max_missing_fraction:.0%}.",
                    {"sample_index": i, "missing": missing,
                     "required_genes_endpoint": "/api/v1/model/genes"},
                )
            n_missing.append(missing)
            n_unknown.append(len(set(s) - self._input_gene_set))
        x = self.preprocessor.transform(frame).to_numpy(dtype=np.float32)
        return Prepared(x, n_missing, n_unknown)

    def _probabilities(self, x: np.ndarray) -> np.ndarray:
        """Direct model call (inference mode).

        ``model.predict`` builds a data pipeline on every call (tens of ms of
        overhead) and is not designed for concurrent use from several threads;
        calling the model directly is faster for small API batches and thread-safe.
        """
        return self.model(x, training=False).numpy()

    # ------------------------------------------------------------------ public API
    def predict(self, samples: list[dict[str, float]], top_k: int = 5) -> list[dict]:
        prep = self.prepare(samples)
        probs = self._probabilities(prep.x)
        results = []
        for i, p in enumerate(probs):
            order = np.argsort(p)[::-1]
            warnings = []
            if prep.n_missing[i]:
                warnings.append(f"{prep.n_missing[i]} model genes were missing and imputed "
                                "with training medians.")
            if prep.n_unknown[i]:
                warnings.append(f"{prep.n_unknown[i]} supplied genes are not used by the model "
                                "and were ignored.")
            results.append({
                "predicted_class": self.classes[order[0]],
                "confidence": float(p[order[0]]),
                "top_predictions": [{"cancer_type": self.classes[j], "probability": float(p[j])}
                                    for j in order[:top_k]],
                "probabilities": {self.classes[j]: float(p[j]) for j in range(len(p))},
                "genes_imputed": prep.n_missing[i],
                "genes_ignored": prep.n_unknown[i],
                "warnings": warnings,
                "disclaimer": DISCLAIMER,
            })
        return results

    def explain(self, sample: dict[str, float], target_class: str | None, top_k: int) -> dict:
        prep = self.prepare([sample])
        probs = self._probabilities(prep.x)[0]
        if target_class is None:
            target = int(probs.argmax())
        elif target_class in self.classes:
            target = self.classes.index(target_class)
        else:
            raise APIError(422, "UNKNOWN_CLASS", f"Unknown cancer type: {target_class!r}",
                           {"valid_classes_endpoint": "/api/v1/model/info"})
        attr = integrated_gradients(self.model, prep.x, np.array([target]))[0]
        order = np.argsort(np.abs(attr))[::-1][:top_k]
        return {
            "target_class": self.classes[target],
            "target_probability": float(probs[target]),
            "method": "integrated_gradients",
            "baseline": "average training tumour (all standardised genes = 0)",
            "top_genes": [{
                "gene": self.model_genes[j],
                "attribution": float(attr[j]),
                "direction": "supports" if attr[j] > 0 else "opposes",
                "input_value": sample.get(self.model_genes[j]),
                "standardised_value": float(prep.x[0, j]),
            } for j in order],
            "attribution_sum": float(attr.sum()),
            "interpretation_note": (
                "Attributions show which genes moved THIS model's prediction relative to an "
                "average tumour. They reflect statistical associations in TCGA data, not "
                "biological causation."),
            "disclaimer": DISCLAIMER,
        }
