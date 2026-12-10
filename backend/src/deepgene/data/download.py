"""Robust, resumable-safe file download with integrity metadata.

Design notes:
* Streams to a temporary ``.part`` file and renames only on success, so an
  interrupted download never leaves a half-written file that looks complete.
* Records size and SHA-256 so later runs (and readers) can verify they used
  exactly the same bytes. This is part of reproducibility.
"""

import hashlib
import json
import logging
import time
import urllib.request
from pathlib import Path

from deepgene.data.sources import DataSource

logger = logging.getLogger(__name__)

CHUNK = 1 << 20  # 1 MiB


def sha256_of(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(CHUNK), b""):
            h.update(block)
    return h.hexdigest()


def download(source: DataSource, dest_dir: Path, retries: int = 3, force: bool = False) -> Path:
    """Download ``source`` into ``dest_dir`` and return the file path."""
    dest_dir.mkdir(parents=True, exist_ok=True)
    target = dest_dir / source.filename
    if target.exists() and target.stat().st_size > 0 and not force:
        logger.info("Already present, skipping: %s", target.name)
        return target

    tmp = target.with_suffix(target.suffix + ".part")
    for attempt in range(1, retries + 1):
        try:
            logger.info("Downloading %s (attempt %d)", source.url, attempt)
            req = urllib.request.Request(source.url, headers={"User-Agent": "deepgene-ai"})
            with urllib.request.urlopen(req, timeout=120) as resp, tmp.open("wb") as out:
                while block := resp.read(CHUNK):
                    out.write(block)
            if tmp.stat().st_size == 0:
                raise OSError("downloaded file is empty")
            tmp.replace(target)
            break
        except OSError as exc:
            logger.warning("Download failed: %s", exc)
            tmp.unlink(missing_ok=True)
            if attempt == retries:
                raise
            time.sleep(5 * attempt)

    meta = {
        "key": source.key,
        "url": source.url,
        "bytes": target.stat().st_size,
        "sha256": sha256_of(target),
    }
    (dest_dir / f"{source.filename}.meta.json").write_text(json.dumps(meta, indent=2))
    logger.info("Saved %s (%.1f MB)", target.name, meta["bytes"] / 1e6)
    return target
