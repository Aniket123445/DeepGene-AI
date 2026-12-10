"""Experiment registry: an append-only log of every training run.

Each record stores WHAT was run (config, seed, code version) and WHAT came out
(metrics, epochs, time), so any result can be traced and reproduced. A tiny
version of what tools like MLflow do, with no extra infrastructure.
"""

from __future__ import annotations

import json
import os
import subprocess
from datetime import UTC, datetime
from pathlib import Path

import pandas as pd


def git_commit() -> str:
    if sha := os.getenv("GITHUB_SHA"):
        return sha[:7]
    try:
        out = subprocess.run(["git", "rev-parse", "--short", "HEAD"], capture_output=True,
                             text=True, check=True)
        return out.stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return "unknown"


class Registry:
    def __init__(self, directory: Path) -> None:
        self.dir = directory
        self.dir.mkdir(parents=True, exist_ok=True)
        self.jsonl = self.dir / "runs.jsonl"

    def log(self, record: dict) -> dict:
        record = {"timestamp": datetime.now(UTC).isoformat(timespec="seconds"),
                  "git_commit": git_commit(), **record}
        with self.jsonl.open("a") as f:
            f.write(json.dumps(record) + "\n")
        return record

    def table(self) -> pd.DataFrame:
        if not self.jsonl.exists():
            return pd.DataFrame()
        rows = [json.loads(line) for line in self.jsonl.read_text().splitlines() if line]
        flat = []
        for r in rows:
            row = {k: v for k, v in r.items() if not isinstance(v, dict | list)}
            row.update({f"val_{k}": v for k, v in r.get("val_metrics", {}).items()})
            row.update({f"train_{k}": v for k, v in r.get("train_metrics", {}).items()})
            flat.append(row)
        return pd.DataFrame(flat)
