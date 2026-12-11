"""Build GeneBot's scientific corpus from PubMed Central (Phase G3).

Steps: search PMC per topic -> fetch full-text JATS XML -> keep only articles whose licence
allows reuse -> extract and clean the text -> split it into passages ("chunks") that each keep
the paper's citation details. Nothing is summarised or rewritten: every chunk is the authors'
own text, so GeneBot can quote and cite it.

Why PubMed Central: it is run by the US National Library of Medicine (NIH/NCBI), holds
peer-reviewed full texts, and states each article's licence in machine-readable form.
"""

from __future__ import annotations

import csv
import html
import io
import json
import re
import tarfile
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from collections.abc import Iterable, Iterator
from dataclasses import asdict, dataclass, field

EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils"
ICITE = "https://icite.od.nih.gov/api/pubs"
# NCBI Bookshelf open-access subset: official bulk download (the web pages have a bot check).
LITARCH = "https://ftp.ncbi.nlm.nih.gov/pub/litarch"
# NCBI asks automated clients to identify themselves; a generic tool name, no personal details.
TOOL = "deepgene-genebot"
XLINK = "{http://www.w3.org/1999/xlink}href"
JOURNAL = "front/journal-meta/journal-title-group/journal-title"

# Licences that allow copying and redistributing the text with attribution.
# NC (non-commercial) and ND (no derivatives) licences are skipped to stay on the safe side.
_ALLOWED = [
    (re.compile(r"creativecommons\.org/publicdomain/zero", re.I), "CC0"),
    (re.compile(r"creativecommons\.org/licenses/by-sa/([\d.]+)", re.I), "CC BY-SA {}"),
    (re.compile(r"creativecommons\.org/licenses/by/([\d.]+)", re.I), "CC BY {}"),
]
_SKIP_SECTIONS = re.compile(
    r"reference|acknowledg|funding|conflict|competing|author.{0,5}contribution|abbreviation|"
    r"supplementar|data availability|availability of data|ethics|consent|declaration|"
    r"publisher.s note|footnote|disclosure",
    re.I,
)
_NUMERIC = re.compile(r"[\s\d,–\-\[\]()]*")
_DROP_TAGS = {"table-wrap", "fig", "disp-formula", "inline-formula", "fn", "label",
              "graphic", "media", "supplementary-material", "table", "alternatives", "mml:math"}


@dataclass
class Paper:
    """A paper or a book chapter. Book chapters use "NBK…/chapter" as their id."""

    pmcid: str
    title: str
    authors: list[str]
    journal: str
    year: int | None
    doi: str | None
    pmid: str | None
    license: str
    license_url: str
    url: str
    topics: list[str] = field(default_factory=list)
    # (section title, paragraphs)
    sections: list[tuple[str, list[str]]] = field(default_factory=list)

    book: str | None = None
    # Attribution the source asks for, shown with every passage (e.g. MedlinePlus).
    credit: str | None = None

    def citation(self) -> str:
        names = ", ".join(self.authors[:3]) + (" et al." if len(self.authors) > 3 else "")
        where = f"In: {self.book}. {self.journal}" if self.book else self.journal
        year = f" ({self.year})" if self.year else ""
        return f"{names}{year}. {self.title}. {where}."


@dataclass
class Chunk:
    id: str
    pmcid: str
    section: str
    text: str
    n_words: int


# ---------------------------------------------------------------- licence + text cleaning

def parse_license(permissions: ET.Element | None) -> tuple[str, str] | None:
    """Return (short name, url) if the licence allows reuse, else None."""
    if permissions is None:
        return None
    candidates = []
    for lic in permissions.iter("license"):
        if lic.get(XLINK):
            candidates.append(lic.get(XLINK))
        candidates += [el.text or "" for el in lic.iter() if el.tag.endswith("license_ref")]
        candidates.append(" ".join(lic.itertext()))
    for text in candidates:
        if re.search(r"/(by-nc|by-nd|by-nc-sa|by-nc-nd)/", text, re.I):
            return None
        for pattern, name in _ALLOWED:
            m = pattern.search(text)
            if m:
                url = re.search(r"https?://\S+?(?=[\s)\"<]|$)", text)
                return name.format(*m.groups()), (url.group(0) if url else text).rstrip(".")
    return None


def element_text(el: ET.Element) -> str:
    """Visible text of an element, without citations, figures, tables and formulas."""
    parts: list[str] = []

    def walk(node: ET.Element) -> None:
        # Numeric citation marks ("[12]", "3–5") go; author-year ones ("Smith et al.") stay.
        numeric_ref = node.tag == "xref" and _NUMERIC.fullmatch("".join(node.itertext()))
        if node.tag in _DROP_TAGS or numeric_ref:
            if node.tail:
                parts.append(node.tail)
            return
        if node.text:
            parts.append(node.text)
        for child in node:
            walk(child)
        if node is not el and node.tail:
            parts.append(node.tail)

    walk(el)
    return clean_text("".join(parts))


def clean_text(text: str) -> str:
    text = re.sub(r"\s+", " ", text)
    # Brackets left empty once citation numbers are removed: "shown [12, 13]" -> "shown".
    text = re.sub(r"\s*[\[(][\s,;–\-]*[\])]", "", text)
    text = re.sub(r"\s+([.,;:])", r"\1", text)
    return text.strip()


# ---------------------------------------------------------------- JATS article parsing

def _sections(body: ET.Element | None, parent_title: str = "") -> Iterator[tuple[str, list[str]]]:
    if body is None:
        return
    loose = [t for p in body.findall("p") if (t := element_text(p))]
    if loose:
        yield parent_title or "Main text", loose
    for sec in body.findall("sec"):
        title_el = sec.find("title")
        title = clean_text("".join(title_el.itertext())) if title_el is not None else ""
        if _SKIP_SECTIONS.search(title):
            continue
        full = f"{parent_title} › {title}" if parent_title and title else (title or parent_title)
        yield from _sections(sec, full)


def parse_article(article: ET.Element) -> Paper | None:
    """Turn one PMC <article> into a Paper, or None if its licence does not allow reuse."""
    meta = article.find("front/article-meta")
    if meta is None:
        return None
    lic = parse_license(meta.find("permissions"))
    if lic is None:
        return None
    ids = {i.get("pub-id-type"): (i.text or "").strip() for i in meta.findall("article-id")}
    pmcid = ids.get("pmcid") or (f"PMC{ids['pmc']}" if ids.get("pmc") else "")
    if not pmcid:
        return None
    pmcid = pmcid if pmcid.startswith("PMC") else f"PMC{pmcid}"
    title_el = meta.find("title-group/article-title")
    authors = []
    for c in meta.findall("contrib-group/contrib[@contrib-type='author']"):
        surname, given = c.findtext("name/surname"), c.findtext("name/given-names")
        if surname:
            authors.append(f"{surname} {''.join(w[0] for w in (given or '').split() if w)}".strip())
        elif c.findtext("collab"):
            authors.append(clean_text(c.findtext("collab") or ""))
    year = None
    for d in meta.findall("pub-date"):
        if (y := d.findtext("year")) and y.isdigit():
            year = int(y)
            break
    abstract = meta.find("abstract")
    sections: list[tuple[str, list[str]]] = []
    if abstract is not None:
        paras = [t for p in abstract.iter("p") if (t := element_text(p))]
        if paras:
            sections.append(("Abstract", paras))
    sections += list(_sections(article.find("body")))
    return Paper(
        pmcid=pmcid,
        title=element_text(title_el) if title_el is not None else "",
        authors=authors,
        journal=clean_text(article.findtext(JOURNAL) or ""),
        year=year,
        doi=ids.get("doi") or None,
        pmid=ids.get("pmid") or None,
        license=lic[0],
        license_url=lic[1],
        url=f"https://pmc.ncbi.nlm.nih.gov/articles/{pmcid}/",
        sections=sections,
    )


# ---------------------------------------------------------------- textbooks (NCBI Bookshelf)

def _title(el: ET.Element | None) -> str:
    return clean_text("".join(el.itertext())) if el is not None else ""


def parse_book_chapter(root: ET.Element, accession: str) -> Paper | None:
    """Turn one Bookshelf chapter file into a Paper, or None if not reusable.

    Publishers lay chapters out in two ways: the chapter is the root <book-part>, or it is
    a <book-part> nested inside it. Licences may be set per chapter or for the whole book.
    """
    part = next((bp for bp in root.iter("book-part") if bp.find("body") is not None), None)
    if part is None:
        return None
    book_meta = root.find("book-meta")
    part_meta = part.find("book-part-meta")
    perms = (part_meta.find("permissions") if part_meta is not None else None)
    lic = parse_license(perms if perms is not None else
                        (book_meta.find("permissions") if book_meta is not None else None))
    if lic is None or book_meta is None:
        return None
    title = _title(part_meta.find("title-group/title")) if part_meta is not None else ""
    if not title:
        title = _title(part.find("book-part-meta/title-group/title")) or _title(root.find(
            "book-part-meta/title-group/title"))
    book_title = _title(book_meta.find("book-title-group/book-title"))
    subtitle = _title(book_meta.find("book-title-group/subtitle"))
    contribs = (part_meta.findall("contrib-group/contrib") if part_meta is not None else []) \
        or book_meta.findall("contrib-group/contrib")
    authors = []
    for c in contribs:
        if c.get("contrib-type") not in (None, "author", "editor"):
            continue
        surname, given = c.findtext("name/surname"), c.findtext("name/given-names")
        if surname:
            authors.append(f"{surname} {''.join(w[0] for w in (given or '').split() if w)}".strip())
        elif c.findtext("collab"):
            authors.append(clean_text(c.findtext("collab") or ""))
    year_text = (part_meta.findtext("pub-date/year") if part_meta is not None else None) \
        or book_meta.findtext("pub-date/year")
    part_ids = part_meta.findall("book-part-id") if part_meta is not None else []
    doi = next((el.text for el in part_ids if el.get("book-part-id-type") == "doi"), None)
    chapter_id = part.get("id") or (part_meta.findtext("book-part-id") if part_meta is not None
                                    else None) or "chapter"
    return Paper(
        pmcid=f"{accession}/{chapter_id}",
        title=title.title() if title.isupper() else title,
        authors=authors,
        journal=clean_text(book_meta.findtext("publisher/publisher-name") or ""),
        year=int(year_text) if year_text and year_text.isdigit() else None,
        doi=doi,
        pmid=None,
        license=lic[0],
        license_url=lic[1],
        url=f"https://www.ncbi.nlm.nih.gov/books/{accession}/",
        book=f"{book_title}: {subtitle}" if subtitle else book_title,
        sections=list(_sections(part.find("body"))),
    )


def book_chapters(accession: str, chapters: list[str] | None = None) -> Iterator[Paper]:
    """Download one open-access Bookshelf book and yield its reusable chapters.

    The archive is read in memory; nothing from it is written to disk or executed.
    """
    listing = _get("", {}, base=f"{LITARCH}/file_list.csv").decode("latin-1")
    path = next((r["File"] for r in csv.DictReader(io.StringIO(listing))
                 if r["Accession ID"] == accession), None)
    if path is None:
        raise ValueError(f"{accession} is not in the Bookshelf open-access subset")
    data = _get("", {}, base=f"{LITARCH}/{path}")
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as tar:
        for member in tar.getmembers():
            name = member.name.rsplit("/", 1)[-1]
            if not member.isfile() or not name.endswith(".nxml"):
                continue
            if chapters is not None and name.removesuffix(".nxml") not in chapters:
                continue
            raw = tar.extractfile(member).read().decode("utf-8", errors="ignore")
            raw = re.sub(r"<!DOCTYPE[^>]*>", "", raw)  # no external DTDs are fetched
            paper = parse_book_chapter(ET.fromstring(raw.encode()), accession)
            if paper is not None and paper.sections:
                yield paper


# ---------------------------------------------------------------- MedlinePlus Genetics (NIH/NLM)

MEDLINEPLUS_INDEX = "https://medlineplus.gov/download/TopicIndex.xml"
MEDLINEPLUS_TERMS = "https://medlineplus.gov/about/using/usingcontent/"
# NLM asks re-users to credit MedlinePlus with this phrase.
MEDLINEPLUS_CREDIT = "Source: MedlinePlus, National Library of Medicine"
_HANDBOOK = re.compile(r"https://medlineplus\.gov/genetics/understanding/([a-z]+)/[a-z]+")
_END = re.compile(r"^(for more information|topics in|other chapters)", re.I)


def handbook_urls(index_xml: str, sections: list[str]) -> list[str]:
    """Help Me Understand Genetics pages in the chosen chapters, from NLM's index."""
    urls = {m.group(0) for m in _HANDBOOK.finditer(index_xml) if m.group(1) in sections}
    return sorted(urls)


def parse_medlineplus_page(page: str, url: str) -> Paper | None:
    """Turn a Help Me Understand Genetics page into a Paper.

    The handbook is a US government work in the public domain (see MEDLINEPLUS_TERMS).
    Only the article text is kept: from the title to the first "For more information",
    "Topics in this chapter" or "Other chapters" heading (link lists and site navigation).
    """
    start = page.find("<h1")
    if start < 0:
        return None
    body = re.sub(r"<script.*?</script>|<style.*?</style>", "", page[start:], flags=re.S)
    title, sections, current, heading = "", [], [], ""
    for tag, inner in re.findall(r"<(h[1-3]|p)\b[^>]*>(.*?)</\1>", body, re.S):
        text = clean_text(html.unescape(re.sub(r"<[^>]+>", " ", inner)))
        if not text:
            continue
        if tag == "h1":
            title = title or text
            continue
        if tag in ("h2", "h3"):
            if _END.match(text):
                break
            if current:
                sections.append((heading or title, current))
            heading, current = text, []
            continue
        if not text.lower().startswith("to use the sharing features"):
            current.append(text)
    if current:
        sections.append((heading or title, current))
    if not title or not sections:
        return None
    slug = url.rstrip("/").split("/understanding/")[-1]
    return Paper(
        pmcid=f"MPG/{slug}",
        title=title,
        authors=["MedlinePlus Genetics"],
        journal="National Library of Medicine",
        year=None,
        doi=None,
        pmid=None,
        license="Public domain (US government work)",
        license_url=MEDLINEPLUS_TERMS,
        url=url,
        book="Help Me Understand Genetics",
        credit=MEDLINEPLUS_CREDIT,
        sections=sections,
    )


def medlineplus_pages(sections: list[str], pause: float = 0.5) -> Iterator[Paper]:
    index = _get("", {}, base=MEDLINEPLUS_INDEX).decode("utf-8", errors="ignore")
    for url in handbook_urls(index, sections):
        page = _get("", {}, base=url).decode("utf-8", errors="ignore")
        paper = parse_medlineplus_page(page, url)
        if paper is not None:
            yield paper
        time.sleep(pause)


# ---------------------------------------------------------------- chunking

_SENTENCE = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9(\"'])")


def chunk_paper(paper: Paper, target_words: int = 180, min_words: int = 40,
                max_chunks: int = 40) -> list[Chunk]:
    """Split each section into passages of about `target_words`, on sentence boundaries.

    One sentence of overlap keeps context across the cut. Passages never cross sections,
    so every chunk can name the section it came from. ~180 words is ~250 tokens: well
    inside the embedding model's 512-token limit and short enough to quote.
    """
    chunks: list[Chunk] = []
    for section, paragraphs in paper.sections:
        sentences = [s for p in paragraphs for s in _SENTENCE.split(p) if s.strip()]
        current: list[str] = []
        for sentence in sentences:
            current.append(sentence)
            if sum(len(s.split()) for s in current) >= target_words:
                chunks.append(_make_chunk(paper, section, current, len(chunks)))
                current = current[-1:]  # overlap
        leftover = sum(len(s.split()) for s in current)
        if current and (leftover >= min_words or not chunks or chunks[-1].section != section):
            if not (len(current) == 1 and chunks and chunks[-1].section == section):
                chunks.append(_make_chunk(paper, section, current, len(chunks)))
    return [c for c in chunks if c.n_words >= min_words or c.section == "Abstract"][:max_chunks]


def _make_chunk(paper: Paper, section: str, sentences: list[str], index: int) -> Chunk:
    text = " ".join(sentences)
    return Chunk(id=f"{paper.pmcid}#{index}", pmcid=paper.pmcid, section=section, text=text,
                 n_words=len(text.split()))


# ---------------------------------------------------------------- NCBI access

def _get(endpoint: str, params: dict, retries: int = 4, base: str = EUTILS) -> bytes:
    query = urllib.parse.urlencode({**params, "tool": TOOL} if base == EUTILS else params)
    url = f"{base}/{endpoint}?{query}" if endpoint else (f"{base}?{query}" if query else base)
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(url, timeout=60) as resp:  # noqa: S310 (fixed NCBI host)
                return resp.read()
        except OSError:
            if attempt == retries - 1:
                raise
            time.sleep(2 ** attempt)
    raise RuntimeError("unreachable")


# Article types that are not explanatory text.
NOT_CONTENT = ('editorial[pt] OR comment[pt] OR letter[pt] OR news[pt] OR '
               '"introductory journal article"[pt] OR congress[pt] OR "comment on"[ti]')


def search(query: str, years: str, reviews_only: bool, retmax: int, exclude: str = "") -> list[str]:
    term = f'({query}) AND "open access"[filter] AND english[lang] AND {years}[pdat]'
    term += f" NOT ({NOT_CONTENT}{' OR ' + exclude if exclude else ''})"
    if reviews_only:
        term += " AND review[pt]"
    data = json.loads(_get("esearch.fcgi", {"db": "pmc", "term": term, "retmax": retmax,
                                            "retmode": "json", "sort": "relevance"}))
    return data["esearchresult"]["idlist"]


def rank_by_citations(pmc_ids: list[str], batch: int = 200) -> list[str]:
    """Order PMC ids by NIH iCite's Relative Citation Ratio (RCR), highest first.

    RCR compares a paper's citations with others in its field, adjusted for age, so a
    well-cited 2021 review is not drowned out by a 2005 one. Papers without an RCR yet
    (very recent) keep their search order after the ranked ones.
    """
    pmid_of: dict[str, str] = {}
    for i in range(0, len(pmc_ids), batch):
        part = pmc_ids[i:i + batch]
        params = {"db": "pmc", "id": ",".join(part), "retmode": "json"}
        res = json.loads(_get("esummary.fcgi", params))
        for uid in res.get("result", {}).get("uids", []):
            for aid in res["result"][uid].get("articleids", []):
                if aid["idtype"] == "pmid" and aid["value"].isdigit():
                    pmid_of[uid] = aid["value"]
        time.sleep(0.4)
    rcr: dict[str, float] = {}
    pmids = list(pmid_of.values())
    for i in range(0, len(pmids), batch):
        res = json.loads(_get("", {"pmids": ",".join(pmids[i:i + batch]),
                                   "fl": "pmid,relative_citation_ratio"}, base=ICITE))
        for row in res.get("data", []):
            rcr[str(row["pmid"])] = row.get("relative_citation_ratio") or 0.0
    order = {uid: i for i, uid in enumerate(pmc_ids)}
    return sorted(pmc_ids, key=lambda uid: (-rcr.get(pmid_of.get(uid, ""), -1.0), order[uid]))


def fetch(ids: Iterable[str], batch: int = 20, pause: float = 0.4) -> Iterator[ET.Element]:
    ids = list(ids)
    for i in range(0, len(ids), batch):
        xml = _get("efetch.fcgi", {"db": "pmc", "id": ",".join(ids[i:i + batch]), "retmode": "xml"})
        yield from ET.fromstring(xml).findall("article")
        time.sleep(pause)  # NCBI allows 3 requests/second without an API key


def paper_record(paper: Paper) -> dict:
    record = asdict(paper)
    record.pop("sections")
    record["citation"] = paper.citation()
    return record
