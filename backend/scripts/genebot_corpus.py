"""Collect GeneBot's scientific corpus from PubMed Central (Phase G3).

Runs in GitHub Actions (workflow genebot-corpus.yml); it only downloads text, no training.

    python scripts/genebot_corpus.py --config configs/genebot_corpus.yaml --out corpus
    python scripts/genebot_corpus.py --limit 3 --out /tmp/corpus   # quick dry run

Writes papers.jsonl (citation details + licence), chunks.jsonl (passages), stats.json
and SOURCES.md (human-readable list of every paper used, with its licence).
"""

from __future__ import annotations

import argparse
import json
import time
from collections import Counter
from dataclasses import asdict
from pathlib import Path

import yaml

from deepgene.genebot.corpus import (
    book_chapters,
    chunk_paper,
    fetch,
    medlineplus_pages,
    paper_record,
    parse_article,
    rank_by_citations,
    search,
)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default="configs/genebot_corpus.yaml")
    ap.add_argument("--out", default="corpus")
    ap.add_argument("--limit", type=int, help="papers per topic (overrides the config)")
    args = ap.parse_args()

    cfg = yaml.safe_load(Path(args.config).read_text())
    per_topic = args.limit or cfg["papers_per_topic"]
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    papers, skipped = {}, Counter()
    started = time.time()
    for topic in cfg["topics"]:
        # Take many hits, rank them by citation impact, then fetch the best until enough
        # pass the licence check.
        reviews = topic.get("reviews_only", True)
        exclude = cfg.get("exclude", "")
        hits = search(topic["query"], cfg["years"], reviews, cfg["candidates"], exclude)
        ids = rank_by_citations(hits)[: per_topic * 3]
        kept = 0
        for article in fetch(ids):
            if kept >= per_topic:
                break
            paper = parse_article(article)
            if paper is None:
                skipped["licence does not allow reuse"] += 1
                continue
            if paper.pmcid in papers:
                papers[paper.pmcid].topics.append(topic["id"])
                kept += 1
                continue
            if sum(len(" ".join(p).split()) for _, p in paper.sections) < 1500:
                skipped["no usable text"] += 1
                continue
            paper.topics = [topic["id"]]
            papers[paper.pmcid] = paper
            kept += 1
        print(f"{topic['id']:<26} kept {kept:>3} (from {len(hits)} candidates)", flush=True)

    # Open textbooks explain the basics that research papers take for granted.
    for book in cfg.get("books", []):
        n = 0
        for chapter in book_chapters(book["accession"], book.get("chapters")):
            chapter.topics = [book["topic"]]
            papers[chapter.pmcid] = chapter
            n += 1
        print(f"{book['accession']:<26} kept {n:>3} chapters", flush=True)

    # NIH/NLM's beginner handbook (public domain) for "what is DNA / a gene" questions.
    if mp := cfg.get("medlineplus"):
        n = 0
        for page in medlineplus_pages(mp["sections"]):
            page.topics = [mp["topic"]]
            papers[page.pmcid] = page
            n += 1
        print(f"{'MedlinePlus Genetics':<26} kept {n:>3} pages", flush=True)

    chunks = [c for p in papers.values() for c in chunk_paper(p)]
    with (out / "papers.jsonl").open("w") as f:
        for p in papers.values():
            f.write(json.dumps(paper_record(p), ensure_ascii=False) + "\n")
    with (out / "chunks.jsonl").open("w") as f:
        for c in chunks:
            f.write(json.dumps(asdict(c), ensure_ascii=False) + "\n")

    words = [c.n_words for c in chunks]
    years = [p.year for p in papers.values() if p.year]
    stats = {
        "papers": len(papers),
        "chunks": len(chunks),
        "words_total": sum(words),
        "words_per_chunk": {
            "min": min(words), "median": sorted(words)[len(words) // 2], "max": max(words),
        },
        "papers_per_topic": Counter(t for p in papers.values() for t in p.topics),
        "licences": Counter(p.license for p in papers.values()),
        "years": {"min": min(years), "max": max(years)},
        "skipped": skipped,
        "seconds": round(time.time() - started),
    }
    (out / "stats.json").write_text(json.dumps(stats, indent=2))
    lines = [
        "# GeneBot sources", "",
        "Open-access articles (PubMed Central), open textbooks (NCBI Bookshelf) and the",
        "MedlinePlus Genetics handbook used by GeneBot, with their licences.", "",
    ]
    for p in sorted(papers.values(), key=lambda p: (-(p.year or 0), p.title)):
        doi = f" https://doi.org/{p.doi}" if p.doi else ""
        credit = f" · {p.credit}" if p.credit else ""
        lines.append(f"- {p.citation()}{doi} · {p.pmcid} · {p.license}{credit} · {p.url}")
    (out / "SOURCES.md").write_text("\n".join(lines) + "\n")
    print(json.dumps(stats, indent=2))


if __name__ == "__main__":
    main()
