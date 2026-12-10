"""Load the raw Xena files into tidy pandas DataFrames.

Raw expression file layout (Xena "genomicMatrix"):
    rows = genes, columns = samples, first column = gene identifier.
We transpose it to the machine-learning convention:
    rows = samples (observations), columns = genes (features).

Values are stored as float32: half the memory of float64, and more than
enough precision for expression values.
"""

import gzip
import logging
from collections import defaultdict
from pathlib import Path

import numpy as np
import pandas as pd

logger = logging.getLogger(__name__)


def _header(path: Path) -> list[str]:
    opener = gzip.open if path.suffix == ".gz" else open
    with opener(path, "rt") as f:
        return f.readline().rstrip("\n").split("\t")


def load_expression(path: Path) -> pd.DataFrame:
    """Return a samples x genes float32 DataFrame (index = sample barcode)."""
    header = _header(path)
    gene_col = header[0]
    dtypes = defaultdict(lambda: np.float32, {gene_col: str})
    logger.info("Reading expression matrix with %d sample columns", len(header) - 1)
    genes_by_samples = pd.read_csv(path, sep="\t", dtype=dtypes, index_col=0)
    df = genes_by_samples.T
    df.index.name = "sample"
    df.columns.name = "gene"
    return df


def load_phenotype(path: Path) -> pd.DataFrame:
    """Return the phenotype table indexed by sample barcode."""
    df = pd.read_csv(path, sep="\t", dtype=str)
    first = df.columns[0]
    return df.set_index(first).rename_axis("sample")
