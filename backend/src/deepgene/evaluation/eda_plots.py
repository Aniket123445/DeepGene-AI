"""Figures for the EDA report (saved as PNG files)."""

from __future__ import annotations

from pathlib import Path

import matplotlib

matplotlib.use("Agg")  # no display needed (runs on headless cloud machines)
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import seaborn as sns  # noqa: E402
from sklearn.decomposition import PCA  # noqa: E402


def class_distribution(counts: dict[str, int], out: Path) -> None:
    s = pd.Series(counts).sort_values()
    fig, ax = plt.subplots(figsize=(8, 10))
    ax.barh(s.index, s.values, color="#3b6ea5")
    ax.set_xlabel("Primary-tumour samples (one per patient)")
    ax.set_title("Class distribution")
    for i, v in enumerate(s.values):
        ax.text(v, i, f" {v}", va="center", fontsize=8)
    fig.tight_layout()
    fig.savefig(out, dpi=120)
    plt.close(fig)


def value_distribution(expr: pd.DataFrame, out: Path, n: int = 2_000_000, seed: int = 0) -> None:
    flat = expr.to_numpy().ravel()
    flat = flat[~np.isnan(flat)]
    rng = np.random.default_rng(seed)
    sample = rng.choice(flat, size=min(n, flat.size), replace=False)
    fig, ax = plt.subplots(figsize=(8, 4))
    ax.hist(sample, bins=200, color="#3b6ea5")
    ax.set_xlabel("Expression value")
    ax.set_ylabel("Count (random sample of values)")
    ax.set_title("Distribution of expression values")
    fig.tight_layout()
    fig.savefig(out, dpi=120)
    plt.close(fig)


def missingness(expr: pd.DataFrame, out: Path) -> None:
    frac = expr.isna().mean(axis=0)
    fig, ax = plt.subplots(figsize=(8, 4))
    ax.hist(frac[frac > 0], bins=50, color="#a54b3b")
    ax.set_xlabel("Fraction of samples missing (genes with ≥1 NaN)")
    ax.set_ylabel("Number of genes")
    ax.set_title(f"Missing values per gene ({int((frac > 0).sum())} genes affected)")
    fig.tight_layout()
    fig.savefig(out, dpi=120)
    plt.close(fig)


def pca_scatter(expr: pd.DataFrame, labels: pd.Series, out: Path, top_genes: int = 2000) -> None:
    """2-D PCA of the most variable genes, coloured by cancer type (visual only)."""
    x = expr.loc[labels.index].dropna(axis=1)
    x = x[x.var().nlargest(top_genes).index]
    x = (x - x.mean()) / x.std().replace(0, 1)
    pcs = PCA(n_components=2, random_state=0).fit(x.to_numpy())
    coords = pcs.transform(x.to_numpy())
    fig, ax = plt.subplots(figsize=(11, 8))
    palette = sns.color_palette("husl", labels.nunique())
    for colour, (name, idx) in zip(palette, labels.groupby(labels).groups.items(), strict=False):
        pos = labels.index.get_indexer(idx)
        ax.scatter(coords[pos, 0], coords[pos, 1], s=4, color=colour, label=name, alpha=0.7)
    ev = pcs.explained_variance_ratio_ * 100
    ax.set_xlabel(f"PC1 ({ev[0]:.1f}% variance)")
    ax.set_ylabel(f"PC2 ({ev[1]:.1f}% variance)")
    ax.set_title(f"PCA of top {top_genes} variable genes (visualisation only)")
    ax.legend(fontsize=6, markerscale=3, ncol=2, bbox_to_anchor=(1.01, 1), loc="upper left")
    fig.tight_layout()
    fig.savefig(out, dpi=120)
    plt.close(fig)
