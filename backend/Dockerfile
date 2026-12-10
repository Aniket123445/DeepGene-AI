# DeepGene AI API image.
# Build from the REPOSITORY ROOT (the image needs backend/ and results/):
#   docker build -f backend/Dockerfile -t deepgene-api .
# Model artifacts: put them in backend/artifacts before building (API bundle workflow),
# or mount them at runtime:  docker run -v $PWD/backend/artifacts:/app/backend/artifacts ...

FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    TF_CPP_MIN_LOG_LEVEL=2 \
    DEEPGENE_ARTIFACTS_DIR=/app/backend/artifacts \
    DEEPGENE_RESULTS_DIR=/app/results

WORKDIR /app/backend

# 1) Runtime dependencies only (no SHAP/matplotlib, CPU-only TensorFlow).
#    This layer is cached until requirements-runtime.txt changes.
COPY backend/requirements-runtime.txt .
RUN pip install --upgrade pip && pip install -r requirements-runtime.txt \
    && find /usr/local/lib/python3.11 -name "__pycache__" -prune -exec rm -rf {} + \
    && find /usr/local/lib/python3.11 -type d -name "tests" -path "*site-packages*" -prune -exec rm -rf {} +

# 2) Application code, then the package itself (no dependency resolution needed again).
COPY backend/pyproject.toml .
COPY backend/src ./src
COPY backend/app ./app
RUN pip install --no-deps .

# 3) Reports served by the info endpoints, and model artifacts (may be empty).
COPY results /app/results
COPY backend/artifacts ./artifacts

# Run as an unprivileged user (security best practice).
RUN useradd --create-home --uid 1000 deepgene && chown -R deepgene /app
USER deepgene

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/v1/health')"

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
