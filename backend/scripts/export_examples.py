"""Export one held-out TEST tumour per cancer type as API demo examples.

Usage (from backend/):  python scripts/export_examples.py
Writes artifacts/examples.json with RAW expression values (the API's input units)
for the model's genes. Only test-split samples are used, never training data.
"""

import json
import logging

import joblib
import numpy as np
import pandas as pd

from deepgene import config
from deepgene.data.load import load_expression, load_phenotype
from deepgene.data.sources import EXPRESSION, PHENOTYPE
from deepgene.evaluation.eda import join_labels
from deepgene.preprocessing.cleaning import build_cohort
from deepgene.preprocessing.pipeline import selected_genes
from deepgene.preprocessing.splitting import stratified_split


def main() -> None:
    logging.basicConfig(level=logging.INFO)
    expr = load_expression(config.RAW_DIR / EXPRESSION.filename)
    meta = join_labels(expr, load_phenotype(config.RAW_DIR / PHENOTYPE.filename))
    x, y, patient = build_cohort(expr, meta)
    split = stratified_split(y, patient)
    genes = selected_genes(joblib.load(config.ARTIFACTS_DIR / "preprocessor.joblib"))

    test_ids = split.index[split == "test"]
    chosen = pd.Series(test_ids, index=y.loc[test_ids].values).groupby(level=0).first()
    examples = []
    for label, sample in chosen.items():
        values = x.loc[sample, genes]
        examples.append({
            "id": sample,
            "true_label": label,
            "expression": {g: round(float(v), 4) for g, v in values.items() if np.isfinite(v)},
        })
    (config.ARTIFACTS_DIR / "examples.json").write_text(json.dumps(examples))
    logging.info("Exported %d examples", len(examples))


if __name__ == "__main__":
    main()
