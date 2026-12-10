# Phase 4: Preprocessing

Code: `backend/src/deepgene/preprocessing/`, script `backend/scripts/build_dataset.py`,
cloud workflow **Build dataset**. Full output: `results/preprocessing/report.json`.

## Steps
1. **Deterministic cleaning** (no learning, safe before splitting): primary tumours only,
   labelled, one sample per patient, duplicated gene `SLC35E2` averaged → 9,875 × 20,530.
2. **Stratified split** 70/15/15 (seed 42): train 6,911 · val 1,482 · test 1,482.
   Rarest class: 26 / 5 / 5 samples. Patient overlap between splits: asserted to be none.
3. **Pipeline fitted on train only**: median imputation → drop constant genes (20,304 left)
   → ANOVA-F top 5,000 genes → standardise. Validation/test are only transformed.
4. Sanity checks: train features have mean ≈ 0 / std ≈ 1; validation mean deviates by
   ≤ 0.07 (expected, since it was not used for fitting); no NaNs remain.

## Finding: missingness is linked to cancer type
| Class | Mean fraction of NaN values |
|---|---|
| acute myeloid leukemia | 18.3 % |
| uterine corpus endometrioid carcinoma | 9.9 % |
| stomach adenocarcinoma | 8.1 % |
| … | … |
| thyroid carcinoma, uveal melanoma, … | 0 % |

1,023 of the 5,000 selected genes contain NaNs in training data. After median imputation,
a block of identical "median" values is itself a signal of *which batch/project the sample
came from*, which correlates with cancer type. A model could learn this technical artefact
instead of biology (a "shortcut"), inflating accuracy.

## Decision
We keep **median imputation** (fitted on training data only) as the single strategy.
This is a documented **limitation**: reported accuracy may partly reflect batch-linked
missingness patterns rather than biology alone. Phase 7 explainability will check whether
genes that contained NaNs dominate the model's most important features.
