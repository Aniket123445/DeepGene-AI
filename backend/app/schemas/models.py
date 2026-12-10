"""Pydantic request/response models: the API's contract, shown in /docs."""

from __future__ import annotations

import math

from pydantic import BaseModel, Field, field_validator

ExpressionMap = dict[str, float]


class ExpressionInput(BaseModel):
    expression: ExpressionMap = Field(
        ...,
        description="Gene symbol -> expression value, in the training data's units "
                    "(UCSC Xena TCGA PANCAN EB++ log-scale RNA-Seq).",
        examples=[{"KLK3": 15.2, "TG": 1.3, "ALB": 2.0}],
    )

    @field_validator("expression")
    @classmethod
    def check_values(cls, v: ExpressionMap) -> ExpressionMap:
        if not v:
            raise ValueError("expression must contain at least one gene")
        if len(v) > 25_000:
            raise ValueError("too many genes (max 25,000)")
        bad = [g for g, x in v.items() if not math.isfinite(x)]
        if bad:
            raise ValueError(f"non-finite values for genes: {bad[:5]}")
        return v


class PredictRequest(ExpressionInput):
    top_k: int = Field(5, ge=1, le=33, description="How many top classes to list.")


class ExplainRequest(ExpressionInput):
    target_class: str | None = Field(
        None, description="Cancer type to explain; defaults to the predicted class.")
    top_k: int = Field(15, ge=1, le=100)


class ClassProbability(BaseModel):
    cancer_type: str
    probability: float


class PredictionResult(BaseModel):
    predicted_class: str
    confidence: float
    top_predictions: list[ClassProbability]
    probabilities: dict[str, float]
    genes_imputed: int
    genes_ignored: int
    warnings: list[str]
    disclaimer: str


class BatchPredictionResult(BaseModel):
    sample_id: str
    result: PredictionResult


class GeneAttribution(BaseModel):
    gene: str
    attribution: float
    direction: str
    input_value: float | None
    standardised_value: float


class ExplanationResult(BaseModel):
    target_class: str
    target_probability: float
    method: str
    baseline: str
    top_genes: list[GeneAttribution]
    attribution_sum: float
    interpretation_note: str
    disclaimer: str


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    api_version: str


class ModelInfo(BaseModel):
    name: str
    framework: str
    architecture: dict | None
    n_input_genes: int
    n_model_genes: int
    n_classes: int
    classes: list[str]
    trainable_parameters: int
    preprocessing: list[str]
    disclaimer: str


class GeneList(BaseModel):
    n_genes: int
    genes: list[str]


class Example(BaseModel):
    id: str
    true_label: str
    expression: dict[str, float]


class ExampleSummary(BaseModel):
    id: str
    true_label: str
