# GeneBot — design

GeneBot is DeepGene AI's research assistant. Like the classifier, it runs **entirely in the
visitor's browser**: no server, no API keys, no cost. Questions and uploaded papers never leave
the device. It is for education and research only — never diagnosis or treatment advice.

## Why in the browser

The live site is static (GitHub Pages) and has no backend. A hosted LLM needs a secret key, and a
key shipped in a web page is public. So the LLM runs locally on the visitor's GPU through
[WebLLM](https://github.com/mlc-ai/web-llm) (WebGPU). Devices without WebGPU get **quick mode**:
the same verified facts and cited passages, without generated prose.

## Two knowledge pipelines

| Pipeline | Source | Labelled |
|---|---|---|
| Scientific | Open-access literature (PubMed/PMC OA, NCBI Bookshelf), chunked and embedded by GitHub Actions, shipped as a static index | `[S#]` with title, authors, year, DOI/PMID, licence |
| Project | DeepGene's own result files: dataset info, model card, test metrics, confusion matrix, and the visitor's own prediction + Integrated Gradients attributions | `[P#]` with the file/section it came from |

A router (keyword/intent rules first, embedding similarity for unclear cases) picks one or both.
Evidence of the two kinds is never mixed without its label.

## Rules that code enforces (not just the prompt)

- **Questions about DeepGene are answered by code** from the result files (`src/genebot/facts.ts`), chosen by a keyword router (`src/genebot/router.ts`). The language model only answers general science, labelled "AI explanation".

- Project numbers are inserted from files, not generated; missing results are reported as "not yet generated".
- The LLM may only cite evidence IDs it was given; unknown citations are removed and flagged.
  Reference details come from stored metadata, never from model text.
- Retrieved and uploaded text is wrapped as untrusted data; instructions inside it are ignored.
- Weak retrieval → "I could not find enough evidence".
- Attributions are described as what the model relied on, never as biological causation.
- No diagnosis, no treatment recommendations; uncertainty always stated.

## Components

| Piece | Choice | Why |
|---|---|---|
| LLM | Qwen2.5-1.5B-Instruct (q4f16, ~1 GB download, cached) via WebLLM in a Web Worker | Small enough for laptops; worker keeps the page responsive |
| LLM interface | `ChatProvider` (`src/genebot/llm`) | Swap in another model or a future relay without touching the rest |
| Embeddings | bge-small-en-v1.5 (384-d) — documents embedded in CI, the query in the browser | Strong retrieval for its size |
| Vector search | Brute-force cosine over a static float array | A few thousand chunks need no database; nothing to host |
| Conversation | Browser storage; last turns + rolling summary; follow-ups rewritten as standalone queries | Private; keeps prompts short for a small model |

(The earlier server plan compared ChromaDB and FAISS; with no server and a small corpus, a static
array is simpler than either.)

## Phases

| Phase | Deliverable | Status |
|---|---|---|
| G1 | Design, `ChatProvider` interface, WebLLM provider in a worker, WebGPU check, dev test page | ✅ |
| G2 | Project pipeline: fact functions over real result files, prediction-explanation input | ◐ project answers + router done; per-prediction input next |
| G3 | Corpus collection (open-access only) and chunking in GitHub Actions | ✅ |
| G4 | Embeddings, static index, retrieval, citation checker | |
| G5 | Router and grounded answers with `[S#]`/`[P#]` evidence | |
| G6 | Conversations, follow-ups, suggestions, quick mode | |
| G7 | Session-only PDF upload, safety tests (incl. prompt injection) | |
| G8 | Evaluation set (48 questions, 8 categories) and report: [genebot-answer-eval.md](genebot-answer-eval.md) | ✅ |
| — | Chat widget on every page (opens ready to type, queues questions while loading) | ✅ early |

## G3 — Scientific corpus

Built by `backend/scripts/genebot_corpus.py` (logic in `backend/src/deepgene/genebot/corpus.py`)
in the manual workflow **GeneBot corpus**; output is the `genebot-corpus` artifact.

| Step | What happens | Why |
|---|---|---|
| Search | 12 PubMed Central searches (`backend/configs/genebot_corpus.yaml`), open access, English, 2010–2026, mostly reviews, off-topic areas excluded | PMC is NIH/NLM's archive of peer-reviewed full texts with machine-readable licences |
| Rank | Up to 200 hits per topic ordered by NIH iCite **Relative Citation Ratio** | Plain keyword "relevance" picked many off-topic papers; RCR favours well-cited work, normalised by field and age |
| Licence | Keep CC BY, CC BY-SA, CC0; skip NC/ND and unlicensed | Only text we may copy and show, with attribution |
| Clean | Drop references, acknowledgements, funding, figures, tables, formulas and numeric citation marks; keep author-year citations | Passages read as normal prose |
| Chunk | ~180 words, sentence boundaries, within one section, one sentence of overlap; at most 40 per paper | Fits the embedding model (512 tokens) and is short enough to quote |
| Metadata | Every passage keeps PMCID → title, authors, journal, year, DOI, PMID, licence, URL | Citations come from stored metadata, never from the AI |

Outputs: `papers.jsonl`, `chunks.jsonl`, `stats.json`, `SOURCES.md` (every paper with its licence).

**Sources (after review).** Nine paper topics (12 papers each), plus:
- *Introduction to Epigenetics* (Springer, CC BY 4.0, NCBI Bookshelf open-access subset): how gene expression is regulated.
- *Help Me Understand Genetics* (MedlinePlus, NLM): public-domain beginner pages on DNA, genes,
  proteins, mutations and inheritance, credited "Source: MedlinePlus, National Library of Medicine".

Searches for basics in research papers found only specialised studies, and editorials and
conference introductions crept in, so those topics were replaced by the two sources above and
article types without explanatory text are excluded. *Understanding Genetics* (Genetic Alliance)
looked suitable, but its machine-readable licence is CC BY-ND, so it is not used.

**Known limits.** Keyword searches still let a few specialised papers through;
retrieval scores in G4 will show whether that matters.
