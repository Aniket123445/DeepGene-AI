"""Download the raw TCGA PANCAN files from UCSC Xena.

Usage (from backend/):  python scripts/download_data.py
Runs in the cloud (GitHub Actions), not on a laptop.
"""

import argparse
import logging

from deepgene import config
from deepgene.data.download import download
from deepgene.data.sources import ALL_SOURCES


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--force", action="store_true", help="re-download even if present")
    args = parser.parse_args()

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    config.ensure_dirs()
    for source in ALL_SOURCES:
        download(source, config.RAW_DIR, force=args.force)


if __name__ == "__main__":
    main()
