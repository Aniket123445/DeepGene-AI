# Dataset card: TCGA Pan-Cancer (PANCAN) gene expression

All numbers below were measured by `backend/scripts/run_eda.py`, run in the cloud
by the **Data + EDA** GitHub Actions workflow. Full output: `results/eda/summary.json`.

## Source
| File | Source | Size (gz) | SHA-256 |
|---|---|---|---|
| `EB++AdjustPANCAN_IlluminaHiSeq_RNASeqV2.geneExp.xena.gz` | [UCSC Xena, TCGA Pan-Cancer (PANCAN)](https://xenabrowser.net/datapages/?cohort=TCGA%20Pan-Cancer%20(PANCAN)) | 331.0 MB | `a00532ec…4b38` |
| `TCGA_phenotype_denseDataOnlyDownload.tsv.gz` | same cohort | 0.06 MB | `ac3923bb…e5a2` |

**Terms:** TCGA open-access data. Cite the TCGA Research Network and Goldman et al.,
*Nature Biotechnology* (2020) for UCSC Xena. Raw data are never committed to this repository.

## Structure
- Expression matrix: **11,069 samples × 20,531 genes** (≈ 909 MB in memory as float32).
- Gene identifiers: HGNC gene symbols (29 genes have numeric Entrez-style IDs instead;
  `SLC35E2` appears twice).
- Values: already on a log scale (median 7.65, range −6.83 to 23.24; 0.56 % slightly
  negative values introduced by the batch-correction step). **No further log transform needed.**
- Labels: `_primary_disease` from the phenotype file (33 TCGA cancer types).

## Sample types (barcode code)
| Code | Meaning | Samples |
|---|---|---|
| 01 | Primary solid tumour | 9,706 |
| 02 | Recurrent solid tumour | 46 |
| 03 | Primary blood-derived cancer (LAML) | 173 |
| 05 | Additional new primary | 11 |
| 06 | Metastatic | 395 |
| 07 | Additional metastatic | 1 |
| 11 | Solid tissue normal | 737 |

## Modelling cohort (primary tumours, codes 01/03)
- **9,875 samples from 9,875 patients**: no patient has more than one primary sample.
- **33 classes**, from 1,097 (breast invasive carcinoma) to 36 (cholangiocarcinoma):
  imbalance ratio **30.5×**. See `results/eda/class_distribution.png`.

## Data quality
- Missing values: 1.75 % of all values; 4,196 genes have at least one NaN, 1,455 genes are
  missing in >10 % of samples; no gene is entirely missing. 1,751 samples contain NaNs.
- Missingness is **block-structured** (gene groups missing in ≈2 %, 7 % or 16 % of samples),
  consistent with platform/batch differences, not random dropout.
- 219 zero-variance genes (no information for classification).
- No duplicate sample IDs; one duplicated gene symbol (`SLC35E2`).
- 9 expression samples have no label in the phenotype file.

## What PCA shows (`results/eda/pca.png`)
The first two principal components (16.1 % and 8.8 % of variance) already separate some
cancer types (e.g. brain tumours, kidney cancers), while many carcinomas overlap.
This is visual only; a linear 2-D projection discards most of the signal a neural
network can use.

## Implications for Phase 4
1. Keep primary tumours only (codes 01/03), drop unlabelled samples.
2. Handle missing genes. Proposal: drop genes with any NaN (≈16.3k genes remain), which
   avoids imputation and its leakage risk. Alternative: impute with training-set medians.
3. Drop zero-variance genes and resolve the duplicated `SLC35E2`.
4. Stratified split; patient-level grouping is trivially satisfied (one sample per patient),
   but we will still assert it in code.
5. Use class weights and macro-averaged metrics because of the 30× imbalance.
