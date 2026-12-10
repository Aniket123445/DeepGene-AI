# DeepGene AI

End-to-end, research-oriented cancer-type classification from gene expression
data using deep learning (TensorFlow/Keras MLP), with explainable AI and a
FastAPI backend.

> ⚠️ **Educational and research project only. Not a medical diagnostic tool.**

## Status
✅ All 12 phases complete · **Live: https://aniket123445.github.io/DeepGene-AI/** (the model runs in your browser) ([testing](docs/testing.md), [API](docs/api.md) · [Frontend](docs/frontend.md) · [Deployment](docs/deployment.md), [test results](docs/evaluation.md), [experiments](docs/experiments.md)) ([dataset card](docs/dataset_card.md), [preprocessing](docs/preprocessing.md), [NN theory](docs/neural_network_theory.md)).

[![CI](https://github.com/Aniket123445/DeepGene-AI/actions/workflows/ci.yml/badge.svg)](https://github.com/Aniket123445/DeepGene-AI/actions/workflows/ci.yml)

## Planned stack
- **ML:** Python, TensorFlow/Keras, scikit-learn, SHAP
- **Backend:** FastAPI, Pydantic
- **Frontend (later):** React, TypeScript, Tailwind CSS
- **Compute:** cloud-based (GitHub Codespaces + Kaggle Notebooks), zero cost. No model training on local machines.

## Dataset
TCGA Pan-Cancer (PANCAN) gene expression via UCSC Xena (details in Phase 3).

## Repository structure
- `backend/`: ML pipeline (`src/deepgene`), API (`app/`), tests, configs
- `frontend/`: React app (Phase 10)
- `results/`: figures and metric tables
- `docs/`: methodology, dataset card, model card

## Getting started
Open this repository in **GitHub Codespaces**: the dev container installs everything.
Then run `cd backend && pytest`.

## License
Code: MIT. Data: subject to TCGA / UCSC Xena terms (see `docs/`).
