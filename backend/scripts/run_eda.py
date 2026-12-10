"""Run exploratory data analysis and write a report to results/eda/.

Usage (from backend/):  python scripts/run_eda.py [--out ../results/eda]

Outputs:
    summary.json            key dataset facts (sizes, missingness, classes, ...)
    class_distribution.png  samples per cancer type
    value_distribution.png  histogram of expression values
    missingness.png         NaN fraction per gene
    pca.png                 2-D PCA coloured by cancer type
Also caches the parsed matrix as Parquet in data/interim for later phases.
"""

import argparse
import json
import logging
import time
from pathlib import Path

from deepgene import config
from deepgene.data.load import load_expression, load_phenotype
from deepgene.data.sources import EXPRESSION, PHENOTYPE
from deepgene.evaluation import eda, eda_plots

log = logging.getLogger("eda")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=config.BACKEND_DIR.parent / "results" / "eda")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    args.out.mkdir(parents=True, exist_ok=True)
    config.ensure_dirs()

    t0 = time.time()
    expr = load_expression(config.RAW_DIR / EXPRESSION.filename)
    pheno = load_phenotype(config.RAW_DIR / PHENOTYPE.filename)
    log.info("Loaded expression %s and phenotype %s in %.0fs", expr.shape, pheno.shape,
             time.time() - t0)

    meta = eda.join_labels(expr, pheno)
    summary = eda.summarise(expr, pheno, meta)
    (args.out / "summary.json").write_text(json.dumps(summary, indent=2))
    log.info("Summary:\n%s", json.dumps(summary, indent=2))

    primary = meta[meta["primary_tumour"] & meta["label"].notna()].drop_duplicates("patient")
    eda_plots.class_distribution(summary["primary_tumour"]["class_counts_one_per_patient"],
                                 args.out / "class_distribution.png")
    eda_plots.value_distribution(expr, args.out / "value_distribution.png")
    eda_plots.missingness(expr, args.out / "missingness.png")
    eda_plots.pca_scatter(expr, primary["label"], args.out / "pca.png")

    expr.to_parquet(config.INTERIM_DIR / "expression.parquet")
    meta.to_parquet(config.INTERIM_DIR / "sample_meta.parquet")
    log.info("EDA finished in %.0fs", time.time() - t0)


if __name__ == "__main__":
    main()
