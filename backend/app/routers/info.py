"""Read-only information endpoints: dataset, model, performance, global explanations."""

import json

import numpy as np
from fastapi import APIRouter

from app.core.errors import APIError
from app.dependencies import Service
from app.schemas.models import Example, ExampleSummary, GeneList, ModelInfo
from deepgene.config import DISCLAIMER

router = APIRouter()


def _require(value, name: str):
    if value is None:
        raise APIError(404, "REPORT_NOT_FOUND", f"{name} is not available on this server.")
    return value


@router.get("/dataset/info", tags=["dataset"], summary="Dataset facts from EDA and preprocessing")
def dataset_info(svc: Service) -> dict:
    eda = _require(svc.report("eda", "summary.json"), "EDA summary")
    prep = svc.report("preprocessing", "report.json") or {}
    return {
        "source": "TCGA Pan-Cancer (PANCAN), UCSC Xena",
        "source_url": "https://xenabrowser.net/datapages/?cohort=TCGA%20Pan-Cancer%20(PANCAN)",
        "raw": eda["expression"] | {"sample_types": eda["sample_types"]},
        "missing_values": eda["missing"],
        "cohort": eda["primary_tumour"],
        "split_sizes": prep.get("split_sizes"),
        "class_counts_by_split": prep.get("class_counts"),
        "missingness_by_class": prep.get("missingness_by_class"),
        "top_genes_by_anova_f": (prep.get("pipeline") or {}).get("top_20_genes_by_anova_f"),
    }


@router.get("/model/info", response_model=ModelInfo, tags=["model"],
            summary="Architecture, classes and preprocessing of the served model")
def model_info(svc: Service) -> ModelInfo:
    trainable = int(sum(np.prod(w.shape) for w in svc.model.trainable_weights))
    return ModelInfo(
        name="DeepGene MLP", framework="TensorFlow/Keras",
        architecture=svc.best_experiment,
        n_input_genes=len(svc.input_genes), n_model_genes=len(svc.model_genes),
        n_classes=len(svc.classes), classes=svc.classes, trainable_parameters=trainable,
        preprocessing=[f"{name}: {type(step).__name__}"
                       for name, step in svc.preprocessor.named_steps.items()],
        disclaimer=DISCLAIMER,
    )


@router.get("/model/genes", response_model=GeneList, tags=["model"],
            summary="Genes the model uses (send these in prediction requests)")
def model_genes(svc: Service) -> GeneList:
    return GeneList(n_genes=len(svc.model_genes), genes=svc.model_genes)


@router.get("/model/performance", tags=["model"],
            summary="Test-set metrics, confusion analysis and experiment comparison")
def model_performance(svc: Service) -> dict:
    metrics = _require(svc.report("evaluation", "metrics.json"), "Evaluation metrics")
    exp_path = svc.settings.results_dir / "experiments" / "summary.csv"
    experiments = None
    if exp_path.exists():
        import pandas as pd

        experiments = pd.read_csv(exp_path).round(4).replace({np.nan: None}).to_dict("records")
    return {"test_set": metrics, "validation_experiments": experiments,
            "training_curves": _best_curves(svc),
            "note": "Test metrics come from a single, one-time evaluation on held-out data."}


def _best_curves(svc) -> dict | None:
    """Per-epoch training/validation curves of the served model's training run."""
    runs = svc.settings.results_dir / "experiments" / "runs.jsonl"
    best = svc.best_experiment or {}
    if not runs.exists() or "experiment" not in best:
        return None
    for line in runs.read_text().splitlines():
        rec = json.loads(line)
        if rec.get("experiment") == best["experiment"] and rec.get("seed") == best.get("seed"):
            return rec.get("history")
    return None


@router.get("/explain/global", tags=["explainability"],
            summary="Global and per-class gene importance (precomputed)")
def explain_global(svc: Service) -> dict:
    summary = _require(svc.report("explainability", "summary.json"), "Explainability summary")
    per_class = svc.report("explainability", "per_class_top_genes.json")
    return {"summary": summary, "per_class_top_genes": per_class,
            "caveat": "Importance reflects statistical association in TCGA data, "
                      "not biological causation."}


@router.get("/examples", response_model=list[ExampleSummary], tags=["examples"],
            summary="Held-out test tumours available for demos")
def list_examples(svc: Service) -> list[ExampleSummary]:
    return [ExampleSummary(id=e["id"], true_label=e["true_label"]) for e in svc.examples]


@router.get("/examples/{example_id}", response_model=Example, tags=["examples"])
def get_example(example_id: str, svc: Service) -> Example:
    for e in svc.examples:
        if e["id"] == example_id:
            return Example(**e)
    raise APIError(404, "EXAMPLE_NOT_FOUND", f"No example with id {example_id!r}.")
