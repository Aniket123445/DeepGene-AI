# Phase 7: Final evaluation and explainable AI

Run in the cloud by **Evaluate and explain**
([run 48495243076](https://github.com/Aniket123445/DeepGene-AI/actions/runs/48495243076)),
using the model selected in Phase 6 (`low_lr`, seed 2). This is the **first and only**
use of the test set (1,482 tumours). The rebuilt preprocessing was verified identical to the
one used for training (same 5,000 genes, same scaling). Outputs: `results/evaluation/`,
`results/explainability/`.

## 1. Test-set performance
| Metric | MLP | Logistic regression |
|---|---|---|
| Accuracy | **0.9649** | 0.9622 |
| Balanced accuracy | **0.9444** | 0.9380 |
| Macro-F1 (95 % bootstrap CI) | **0.9475** (0.926 – 0.963) | 0.9423 (0.921 – 0.958) |
| Weighted F1 | **0.9647** | 0.9617 |
| Macro ROC-AUC (one-vs-rest) | 0.9988 | **0.9993** |
| Log loss | 0.1320 | **0.1201** |
| Expected calibration error | 0.024 | **0.021** |

**MLP minus LR macro-F1 = +0.0052, 95 % CI (−0.0019, +0.0132).** The interval includes 0
(in 8.4 % of bootstrap resamples the MLP was not better), so **the MLP is not significantly
better than logistic regression**. This confirms the Phase 6 finding on new data.

**Generalisation:** validation macro-F1 was 0.965 for this run and test macro-F1 is 0.947. The drop
comes mostly from tiny classes. For example, cholangiocarcinoma has **5** test samples, so one
error moves its F1 by about 0.1. Accuracy (0.965 vs 0.970) is much more stable.

**Calibration:** ECE 0.024. When the model says "95 % sure" it is right about 95 % of the time
(`calibration.png`), so its probabilities are meaningful, which is important because the API
will return them.

**Reproducibility note:** the evaluation was re-run once (identical code and model) to export the
full confusion matrix. All MLP metrics, all F1/accuracy figures, the bootstrap intervals and the
confusion list were identical. Logistic regression, which is refitted on each run, gave slightly
different probabilities (log loss 0.1204 → 0.1201, ECE 0.019 → 0.021), because its solver is not
bit-for-bit deterministic across machines. The table shows the latest run.

## 2. Where the model fails (`confusion_matrix.png`)
13 of 33 cancer types are classified perfectly. Errors concentrate on **biologically related pairs**:

| True → predicted | Count | Why it is plausible |
|---|---|---|
| rectum → colon | 11 | same tissue (large bowel); TCGA analyses often merge them as "COADREAD" |
| colon → rectum | 8 | same |
| lung squamous → lung adeno | 5 | same organ |
| oesophageal → stomach | 3 | adjacent GI tract; oesophageal adenocarcinomas resemble gastric cancer |
| liver → cholangiocarcinoma | 3 | both arise in the liver |
| kidney clear cell → kidney papillary | 2 | same organ |

Worst classes by F1: cholangiocarcinoma 0.55 (5 samples), rectum 0.58, colon 0.86.
The model mostly learns **tissue/organ of origin**; distinguishing sub-sites of one organ is
the hard part.

## 3. Explainability
Methods: **Integrated Gradients** (all 1,430 correctly classified test samples, 6.6 s),
**SHAP GradientExplainer** (150 samples, 46 s) and **permutation importance** (top 50 genes).
Sanity check: IG attributions sum to the change in predicted probability with a median error of
0.003 (*completeness*). IG and SHAP agree on 80 of their top-100 genes. IG (MLP) and
logistic-regression coefficients agree on 63 of their top-100 genes.

### Per-class genes are recognisable tissue markers
| Cancer type | Top genes found by IG (excerpt) | Known biology |
|---|---|---|
| Prostate | KLK3, KLK2, TGM4, TRPM8 | KLK3 = PSA, the classic prostate marker |
| Thyroid | TG, TPO | thyroglobulin and thyroid peroxidase (hormone synthesis) |
| Liver | ALB, CRP, HAO1, ADH1A | albumin and other hepatocyte proteins |
| Melanoma | MLANA, TYR, DCT, TRPM1 | melanocyte / pigment genes |
| Lung adeno | NKX2-1, NAPSA, SFTA3, SCGB1A1 | NKX2-1 (TTF-1) and Napsin A are pathology markers |
| Breast | SCGB2A2, PIP, TRPS1, ANKRD30A | mammaglobin, GCDFP-15 |
| Colon | CDH17, CLCA1, SPINK4 | intestinal epithelium |
| Rectum | PRAC, HOXB13 | genes expressed in *distal* colon / rectum |
| AML | HBD, RHAG | red-blood-cell lineage genes |

The model relies on genes that pathologists already use to identify tissue of origin. This is
good evidence that it learned real (if expected) biology.

### The global ranking needs caution
The top **global** IG genes are mostly **pseudogenes** (PA2G4P4, NME2P1, FTHL3, ATP5EP2,
ANXA2P3, UBE2MP1, …), and SHAP agrees. Pseudogene expression measured by RNA-Seq is often
affected by reads from their highly expressed parent genes, so these may reflect technical
measurement patterns rather than tumour biology. We have **not** verified which explanation is
correct. This is flagged as an open question.

### Permutation importance: no single gene matters much
Shuffling any single gene reduces macro-F1 by at most **0.0028** (PRAC). The information is
spread over many correlated genes, so removing one is compensated by others. This also means
single-gene "importance" scores should not be over-interpreted.

### Check of the Phase 4 imputation risk
20.5 % of the 5,000 input genes had missing values in training data.

| Ranking | Share of top genes that had NaNs | Enrichment |
|---|---|---|
| MLP (IG) top 20 | 20 % | 0.98× (none) |
| MLP (IG) top 100 | 35 % | 1.71× |
| Logistic regression top 100 | 37 % | 1.81× |

There is **moderate enrichment** in the top 100, but it is about the same for logistic regression,
so it is a property of the data/features, not something specific to the neural network.
It does not prove shortcut learning, but it does not rule it out either. The limitation recorded in Phase 4 stands.

## 4. Limitations
1. **Association, not causation.** Important genes are those the model *uses* to separate TCGA
   tumour types. Most mark tissue of origin. They are not causes of cancer and not drug targets.
2. **Single dataset.** All data come from TCGA. Performance on other cohorts, platforms or
   labs (external validation) is unknown and likely lower.
3. **Primary tumours only.** Metastases (the clinically harder "cancer of unknown primary"
   problem) were excluded.
4. **Small classes.** Several classes have ≤ 10 test samples, so their metrics are very uncertain.
5. **Imputation and pseudogene effects** (see above) may contribute technical, non-biological signal.
6. **Not a diagnostic tool.** Educational and research use only.
