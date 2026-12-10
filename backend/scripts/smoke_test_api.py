"""Start the API on the REAL artifacts and predict every exported example.

Usage (from backend/):  PYTHONPATH=. python scripts/smoke_test_api.py
Exits non-zero if any endpoint fails. Prints per-example results.
"""

import argparse
import json
import sys
import time
from pathlib import Path

from fastapi.testclient import TestClient

from app.main import create_app


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--record", type=Path, help="save real responses here (frontend fixtures)")
    args = parser.parse_args()
    rec = args.record
    if rec:
        rec.mkdir(parents=True, exist_ok=True)

    def save(name: str, data) -> None:
        if rec:
            (rec / f"{name}.json").write_text(json.dumps(data, indent=1))

    with TestClient(create_app()) as c:
        save("openapi", c.get("/openapi.json").json())
        health = c.get("/api/v1/health").json()
        print("health:", health)
        save("health", health)
        if not health["model_loaded"]:
            return 1
        for path in ["/api/v1/model/info", "/api/v1/model/genes", "/api/v1/dataset/info",
                     "/api/v1/model/performance", "/api/v1/explain/global", "/api/v1/examples"]:
            r = c.get(path)
            print(f"GET {path}: {r.status_code}")
            save(path.removeprefix("/api/v1/").replace("/", "_"), r.json())
            if r.status_code != 200:
                return 1
        correct, n, times = 0, 0, []
        for ex in c.get("/api/v1/examples").json():
            full = c.get(f"/api/v1/examples/{ex['id']}").json()
            t0 = time.perf_counter()
            pred = c.post("/api/v1/predict", json={"expression": full["expression"]}).json()
            times.append((time.perf_counter() - t0) * 1000)
            ok = pred["predicted_class"] == ex["true_label"]
            if ex["true_label"] == "prostate adenocarcinoma":
                save("example_prostate", full)
                save("predict_prostate", pred)
                save("explain_prostate", c.post("/api/v1/explain", json={
                    "expression": full["expression"], "top_k": 15}).json())
            if ex["true_label"] == "colon adenocarcinoma":
                save("predict_colon", pred)
            correct += ok
            n += 1
            print(f"{'OK ' if ok else 'MISS'} {ex['id']} true={ex['true_label']!r} "
                  f"pred={pred['predicted_class']!r} p={pred['confidence']:.3f} "
                  f"imputed={pred['genes_imputed']}")
        t0 = time.perf_counter()
        expl = c.post("/api/v1/explain", json={"expression": full["expression"], "top_k": 5})
        print(f"explain: {expl.status_code} in {(time.perf_counter() - t0) * 1000:.0f} ms ->",
              [g["gene"] for g in expl.json()["top_genes"]])
        print(f"examples correct: {correct}/{n}; median predict latency "
              f"{sorted(times)[len(times) // 2]:.0f} ms")
        return 0 if expl.status_code == 200 else 1


if __name__ == "__main__":
    sys.exit(main())
