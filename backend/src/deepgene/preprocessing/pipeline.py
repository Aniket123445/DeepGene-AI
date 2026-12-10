"""The preprocessing pipeline: every step that LEARNS from data.

    SimpleImputer(median)  ->  VarianceThreshold  ->  SelectKBest(ANOVA F)  ->  StandardScaler

Each step has a ``fit`` (learn parameters) and a ``transform`` (apply them):

* Imputer learns each gene's **median** expression; it fills NaNs with it.
* VarianceThreshold learns which genes are **constant** and drops them.
* SelectKBest learns which k genes best separate the cancer types, using
  the ANOVA F-statistic (between-class variance / within-class variance).
* StandardScaler learns each gene's **mean and std**; it rescales to
  mean 0, std 1, which helps gradient descent converge (Phase 5).

THE GOLDEN RULE: call ``fit`` on the TRAINING split only, then ``transform``
validation and test. If we fitted on all data, medians, gene rankings and
means would contain information from the test set, and test accuracy would
be optimistically biased (data leakage).

Wrapping all steps in one sklearn ``Pipeline`` gives a single object that is
saved to disk and reused unchanged by the API, so training and serving can
never disagree.
"""

from __future__ import annotations

from sklearn.feature_selection import SelectKBest, VarianceThreshold, f_classif
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler


def make_preprocessor(k_genes: int = 5000) -> Pipeline:
    return Pipeline(
        steps=[
            ("impute", SimpleImputer(strategy="median")),
            ("variance", VarianceThreshold(threshold=0.0)),
            ("select", SelectKBest(score_func=f_classif, k=k_genes)),
            ("scale", StandardScaler()),
        ]
    ).set_output(transform="pandas")


def selected_genes(pre: Pipeline) -> list[str]:
    """Names of the genes that survive the fitted pipeline, in model-input order."""
    return [str(g) for g in pre[:-1].get_feature_names_out()]
