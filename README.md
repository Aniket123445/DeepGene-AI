# DeepGene AI

**Explainable cancer-type classification from tumour gene expression, running entirely in your browser.**

### 🔗 [Live demo: deep-gene-ai.vercel.app](https://deep-gene-ai.vercel.app)

> ⚠️ **Educational and research project only. Not a medical diagnostic tool.**

[![CI](https://github.com/Aniket123445/DeepGene-AI/actions/workflows/ci.yml/badge.svg)](https://github.com/Aniket123445/DeepGene-AI/actions/workflows/ci.yml)

![Classifying a held-out prostate tumour, with the genes behind the prediction](docs/images/classify.png)

## What it does
- **Classifies 33 cancer types** from the expression of 5,000 genes, trained on 9,875 TCGA tumours.
- **Explains every prediction:** Integrated Gradients shows which genes pushed the model to its answer (cross-checked with SHAP: 80 of the top-100 genes agree).
- **Runs in the browser:** the trained network (10.9 MB) runs on the visitor's device. No server; data never leaves the page.
- **GeneBot:** an in-browser research assistant (Qwen2.5-1.5B via WebLLM). DeepGene questions are answered exactly from result files; science questions are answered from 163 open-access sources with citations matched in code; personal medical questions get a fixed safety reply.

## Results (held-out test set, 1,482 tumours, evaluated once)
| Metric | DeepGene (MLP) | Logistic regression baseline |
|---|---|---|
| Accuracy | **96.5%** | 96.2% |
| Macro-F1 | **0.947** (95% CI 0.926–0.963) | 0.942 |
| Balanced accuracy | 94.4% | – |
| Macro ROC-AUC | 0.999 | – |

**Honest note:** the neural network is *not* significantly better than logistic regression (bootstrap p = 0.084). Most errors are colon vs rectum adenocarcinoma, which are biologically very similar. Details: [evaluation report](docs/evaluation.md).

GeneBot evaluation: [retrieval](docs/genebot-retrieval-eval.md) · [48-question answer evaluation](docs/genebot-answer-eval.md).

## How it was built (all free)
| Part | Tools |
|---|---|
| ML pipeline | Python, TensorFlow/Keras, scikit-learn, SHAP |
| Training & data jobs | GitHub Actions (no training on a laptop) |
| Website | React, TypeScript, Tailwind CSS, TensorFlow.js, Vite |
| GeneBot | WebLLM, Transformers.js (bge-small embeddings), NCBI/PMC open-access corpus |
| Hosting | Vercel |

Docs: [methodology](docs/) · [dataset card](docs/dataset_card.md) · [preprocessing](docs/preprocessing.md) · [experiments](docs/experiments.md) · [NN theory](docs/neural_network_theory.md) · [testing](docs/testing.md) · [API](docs/api.md) · [frontend](docs/frontend.md) · [deployment](docs/deployment.md) · [GeneBot design](docs/genebot.md)

<p>
  <img src="docs/images/home.png" width="49%" alt="Home page">
  <img src="docs/images/performance.png" width="49%" alt="Performance page">
</p>

## Dataset
TCGA Pan-Cancer (PANCAN) gene expression via UCSC Xena.

## Repository structure
- `backend/`: ML pipeline (`src/deepgene`), API (`app/`), tests, configs
- `frontend/`: React website (model and GeneBot run in the browser)
- `tools/`: GeneBot search index and evaluation
- `results/`: figures and metric tables
- `docs/`: methodology, dataset card, model card

## Getting started
Open this repository in **GitHub Codespaces**: the dev container installs everything.
Then run `cd backend && pytest`.

## License
Code: MIT. Data: subject to TCGA / UCSC Xena terms (see `docs/`).
