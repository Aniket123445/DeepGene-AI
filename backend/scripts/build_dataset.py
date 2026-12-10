"""Phase 4: clean -> split -> fit preprocessing on TRAIN -> transform all splits.

Usage (from backend/):  python scripts/build_dataset.py [--k-genes 5000]

Writes:
    data/processed/{X,y}_{train,val,test}.npy   model-ready arrays (gitignored)
    artifacts/preprocessor.joblib               fitted pipeline (gitignored)
    artifacts/label_classes.json                class index -> cancer type
    ../results/preprocessing/report.json        what happened, with numbers
    ../results/preprocessing/splits.csv         sample -> split (reproducibility)
"""

import argparse
import json
import logging
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.preprocessing import LabelEncoder
from sklearn.utils.class_weight import compute_class_weight

from deepgene import config
from deepgene.data.load import load_expression, load_phenotype
from deepgene.data.sources import EXPRESSION, PHENOTYPE
from deepgene.evaluation.eda import join_labels
from deepgene.preprocessing.cleaning import build_cohort
from deepgene.preprocessing.pipeline import make_preprocessor, selected_genes
from deepgene.preprocessing.splitting import stratified_split

log = logging.getLogger("build_dataset")


def missingness_by_class(x: pd.DataFrame, y: pd.Series) -> dict[str, float]:
    """Fraction of NaN values per cancer type (detects class-linked missingness)."""
    frac = x.isna().mean(axis=1).groupby(y).mean().sort_values(ascending=False)
    return {k: round(float(v), 4) for k, v in frac.items()}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--k-genes", type=int, default=5000)
    parser.add_argument(
        "--report-dir", type=Path,
        default=config.BACKEND_DIR.parent / "results" / "preprocessing",
    )
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    config.ensure_dirs()
    args.report_dir.mkdir(parents=True, exist_ok=True)
    t0 = time.time()

    expr = load_expression(config.RAW_DIR / EXPRESSION.filename)
    pheno = load_phenotype(config.RAW_DIR / PHENOTYPE.filename)
    meta = join_labels(expr, pheno)
    x, y, patient = build_cohort(expr, meta)
    del expr
    log.info("Cohort: %s samples x %s genes", *x.shape)

    split = stratified_split(y, patient)
    parts = {name: split.index[split == name] for name in ("train", "val", "test")}

    # ---- Fit on TRAIN only ------------------------------------------------
    encoder = LabelEncoder().fit(y.loc[parts["train"]])
    pre = make_preprocessor(k_genes=args.k_genes)
    pre.fit(x.loc[parts["train"]], encoder.transform(y.loc[parts["train"]]))

    # ---- Transform every split with the frozen pipeline ------------------
    for name, ids in parts.items():
        xs = pre.transform(x.loc[ids]).to_numpy(dtype=np.float32)
        ys = encoder.transform(y.loc[ids]).astype(np.int64)
        np.save(config.PROCESSED_DIR / f"X_{name}.npy", xs)
        np.save(config.PROCESSED_DIR / f"y_{name}.npy", ys)
        log.info("%s: X=%s", name, xs.shape)

    joblib.dump(pre, config.ARTIFACTS_DIR / "preprocessor.joblib")
    (config.ARTIFACTS_DIR / "label_classes.json").write_text(
        json.dumps(list(encoder.classes_), indent=2)
    )
    split.to_frame().assign(label=y).to_csv(args.report_dir / "splits.csv")

    y_train = encoder.transform(y.loc[parts["train"]])
    weights = compute_class_weight("balanced", classes=np.unique(y_train), y=y_train)
    genes = selected_genes(pre)
    scores = pd.Series(pre.named_steps["select"].scores_,
                       index=pre.named_steps["variance"].get_feature_names_out())
    x_train_scaled = pre.transform(x.loc[parts["train"]])
    x_val_scaled = pre.transform(x.loc[parts["val"]])

    report = {
        "cohort": {"n_samples": int(x.shape[0]), "n_genes_raw": int(x.shape[1])},
        "split_sizes": {k: int(len(v)) for k, v in parts.items()},
        "class_counts": {
            k: y.loc[v].value_counts().sort_index().astype(int).to_dict()
            for k, v in parts.items()
        },
        "smallest_class_per_split": {
            k: int(y.loc[v].value_counts().min()) for k, v in parts.items()
        },
        "missingness_by_class": missingness_by_class(x, y),
        "pipeline": {
            "genes_after_imputer": int(pre.named_steps["impute"].statistics_.shape[0]),
            "genes_after_variance_filter": int(pre.named_steps["variance"].get_support().sum()),
            "genes_selected": len(genes),
            "top_20_genes_by_anova_f": scores.nlargest(20).round(1).to_dict(),
            "selected_genes_that_had_nans_in_train": int(
                x.loc[parts["train"], genes].isna().any().sum()
            ),
        },
        "sanity_checks": {
            "train_scaled_mean_abs_max": float(np.abs(x_train_scaled.mean()).max()),
            "train_scaled_std_mean": float(x_train_scaled.std().mean()),
            "val_scaled_mean_abs_max": float(np.abs(x_val_scaled.mean()).max()),
            "nans_after_pipeline": int(x_val_scaled.isna().sum().sum()),
        },
        "class_weights_from_train": {
            str(c): round(float(w), 3) for c, w in zip(encoder.classes_, weights, strict=True)
        },
        "runtime_seconds": round(time.time() - t0, 1),
    }
    (args.report_dir / "report.json").write_text(json.dumps(report, indent=2))
    (args.report_dir / "selected_genes.txt").write_text("\n".join(genes) + "\n")
    nan_genes = x.columns[x.loc[parts["train"]].isna().any()].astype(str).tolist()
    (config.ARTIFACTS_DIR / "genes_with_train_nans.json").write_text(json.dumps(nan_genes))
    log.info("Report:\n%s", json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
