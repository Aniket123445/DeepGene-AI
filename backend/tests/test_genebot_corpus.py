"""GeneBot corpus pipeline: licence filtering, text cleaning and chunking (no network)."""

import xml.etree.ElementTree as ET

from deepgene.genebot.corpus import chunk_paper, clean_text, parse_article, parse_license

ALI = 'xmlns:ali="http://www.niso.org/schemas/ali/1.0/"'
XL = 'xmlns:xlink="http://www.w3.org/1999/xlink"'


def author(surname: str, given: str) -> str:
    return (f'<contrib contrib-type="author"><name><surname>{surname}</surname>'
            f"<given-names>{given}</given-names></name></contrib>")


def article(license_xml: str, body: str = "") -> ET.Element:
    sentence = "Gene expression is the process by which information in a gene is used. "
    body = body or (
        f"<sec><title>Introduction</title><p>{sentence * 30}See earlier work "
        f'<xref ref-type="bibr" rid="b1">[1]</xref>.</p></sec>'
        f"<sec><title>References</title><p>{sentence * 10}</p></sec>"
        f"<sec><title>Acknowledgements</title><p>We thank everyone.</p></sec>"
    )
    xml = f"""<article {XL}><front>
      <journal-meta><journal-title-group><journal-title>BMC Test</journal-title>
      </journal-title-group></journal-meta>
      <article-meta>
        <article-id pub-id-type="pmcid">PMC123</article-id>
        <article-id pub-id-type="pmid">999</article-id>
        <article-id pub-id-type="doi">10.1/x</article-id>
        <title-group><article-title>A study of <italic>genes</italic></article-title></title-group>
        <contrib-group>
          {author("Smith", "Anna B")}
          {author("Lee", "C")}
          {author("Wu", "D")}
          {author("Roy", "E")}
        </contrib-group>
        <pub-date><year>2021</year></pub-date>
        <permissions>{license_xml}</permissions>
        <abstract><p>Short abstract about genes.</p></abstract>
      </article-meta></front><body>{body}</body></article>"""
    return ET.fromstring(xml)


CC_BY = (f"<license><ali:license_ref {ALI}>"
         "https://creativecommons.org/licenses/by/4.0/</ali:license_ref></license>")


def test_accepts_cc_by_and_cc0():
    assert parse_license(ET.fromstring(f"<permissions>{CC_BY}</permissions>"))[0] == "CC BY 4.0"
    cc0 = (f'<permissions {XL}><license '
           'xlink:href="https://creativecommons.org/publicdomain/zero/1.0/"/></permissions>')
    assert parse_license(ET.fromstring(cc0))[0] == "CC0"


def test_rejects_non_commercial_no_derivatives_and_missing_licences():
    nc = (f"<permissions><license><ali:license_ref {ALI}>"
          "https://creativecommons.org/licenses/by-nc-nd/4.0/</ali:license_ref></license></permissions>")
    assert parse_license(ET.fromstring(nc)) is None
    closed = ("<permissions><copyright-statement>All rights reserved"
              "</copyright-statement></permissions>")
    assert parse_license(ET.fromstring(closed)) is None
    assert parse_license(None) is None
    assert parse_article(article("<copyright-statement>© Publisher</copyright-statement>")) is None


def test_parses_citation_details():
    paper = parse_article(article(CC_BY))
    assert paper.pmcid == "PMC123" and paper.pmid == "999" and paper.doi == "10.1/x"
    assert paper.title == "A study of genes"
    assert paper.authors[0] == "Smith AB"
    assert paper.year == 2021 and paper.journal == "BMC Test"
    assert paper.citation() == "Smith AB, Lee C, Wu D et al. (2021). A study of genes. BMC Test."
    assert paper.url == "https://pmc.ncbi.nlm.nih.gov/articles/PMC123/"


def test_drops_references_acknowledgements_and_citation_marks():
    paper = parse_article(article(CC_BY))
    titles = [t for t, _ in paper.sections]
    assert titles == ["Abstract", "Introduction"]
    assert paper.sections[1][1][0].endswith("See earlier work.")


def test_keeps_author_year_citations_but_drops_numeric_ones():
    body = ('<sec><title>Intro</title><p>As <xref ref-type="bibr">Smith et al.</xref> showed '
            'in mice <xref ref-type="bibr">[3–5]</xref>, genes matter. ' + "More text here. " * 20
            + "</p></sec>")
    text = parse_article(article(CC_BY, body)).sections[1][1][0]
    assert text.startswith("As Smith et al. showed in mice, genes matter.")


def test_ranks_by_relative_citation_ratio(monkeypatch):
    import json

    from deepgene.genebot import corpus

    def fake_get(endpoint, params, retries=4, base=corpus.EUTILS):
        if endpoint == "esummary.fcgi":
            ids = params["id"].split(",")
            return json.dumps({"result": {"uids": ids, **{
                u: {"articleids": [{"idtype": "pmid", "value": f"9{u}"}]} for u in ids}}}).encode()
        rcr = {"91": 0.5, "92": 4.0}  # paper 3 has no RCR yet
        return json.dumps({"data": [{"pmid": int(p), "relative_citation_ratio": rcr.get(p)}
                                    for p in params["pmids"].split(",")]}).encode()

    monkeypatch.setattr(corpus, "_get", fake_get)
    monkeypatch.setattr(corpus.time, "sleep", lambda s: None)
    assert corpus.rank_by_citations(["1", "2", "3"]) == ["2", "1", "3"]


def test_clean_text_removes_empty_brackets_and_spaces():
    assert clean_text("shown  [ , ] here ( ) .") == "shown here."


def test_chunks_stay_in_sections_with_overlap_and_size_limits():
    paper = parse_article(article(CC_BY))
    chunks = chunk_paper(paper, target_words=60, min_words=20)
    assert chunks[0].section == "Abstract"
    body = [c for c in chunks if c.section == "Introduction"]
    assert len(body) > 3
    assert all(c.n_words <= 60 + 15 for c in body)
    # one sentence of overlap between neighbours
    assert body[0].text.split(". ")[-1].rstrip(".") in body[1].text
    assert [c.id for c in chunks] == [f"PMC123#{i}" for i in range(len(chunks))]


def test_nested_sections_keep_their_path():
    body = ("<sec><title>Methods</title><sec><title>RNA-seq</title><p>"
            + "Reads were aligned. " * 30 + "</p></sec></sec>")
    paper = parse_article(article(CC_BY, body))
    assert ("Methods › RNA-seq") in [t for t, _ in paper.sections]


def _book(chapter_inside: bool, license_xml: str = CC_BY) -> ET.Element:
    body = ("<body><sec><title>Genes</title><p>" + "DNA is copied into RNA. " * 40
            + "</p></sec></body>")
    meta = (f"<book-meta><book-title-group><book-title>Understanding Genetics</book-title>"
            f"<subtitle>A Guide</subtitle></book-title-group>"
            f"<contrib-group><contrib contrib-type='author'><collab>Genetic Alliance</collab>"
            f"</contrib></contrib-group><publisher><publisher-name>Genetic Alliance"
            f"</publisher-name></publisher><pub-date><year>2009</year></pub-date>"
            f"<permissions>{license_xml}</permissions></book-meta>")
    title = ("<book-part-meta><title-group><title>GENETICS 101</title></title-group>"
             "</book-part-meta>")
    if chapter_inside:
        xml = f"<book-part>{meta}<book-part id='ch1'>{title}{body}</book-part></book-part>"
    else:
        xml = f"<book-part id='ch1'>{meta}{title}{body}</book-part>"
    return ET.fromstring(xml)


def test_parses_book_chapters_in_both_layouts():
    from deepgene.genebot.corpus import parse_book_chapter

    for inside in (False, True):
        ch = parse_book_chapter(_book(inside), "NBK1")
        assert ch.pmcid == "NBK1/ch1"
        assert ch.title == "Genetics 101"
        assert ch.book == "Understanding Genetics: A Guide"
        assert ch.citation() == ("Genetic Alliance (2009). Genetics 101. "
                                 "In: Understanding Genetics: A Guide. Genetic Alliance.")
        assert ch.url == "https://www.ncbi.nlm.nih.gov/books/NBK1/"
        assert ch.sections[0][0] == "Genes"


def test_rejects_book_chapters_without_a_reuse_licence():
    from deepgene.genebot.corpus import parse_book_chapter

    closed = "<copyright-statement>© Publisher. All rights reserved.</copyright-statement>"
    assert parse_book_chapter(_book(False, closed), "NBK1") is None


def test_search_always_excludes_editorials_and_comments(monkeypatch):
    import json

    from deepgene.genebot import corpus

    seen = {}

    def fake_get(endpoint, params, retries=4, base=corpus.EUTILS):
        seen["term"] = params["term"]
        return json.dumps({"esearchresult": {"idlist": ["1"]}}).encode()

    monkeypatch.setattr(corpus, "_get", fake_get)
    assert corpus.search("genes[ti]", "2010:2026", True, 5, "plant[ti]") == ["1"]
    assert "editorial[pt]" in seen["term"] and "plant[ti]" in seen["term"]
    assert "review[pt]" in seen["term"]


PAGE = """<html><nav><p>Menu</p></nav><h1 class="t">What is DNA?</h1>
<p>To use the sharing features on this page, please enable JavaScript.</p>
<p>DNA, or deoxyribonucleic acid, is the hereditary material in humans.</p>
<p>The information in DNA is stored as a code made up of four chemical bases.</p>
<h2>How is DNA copied?</h2><p>DNA can replicate, or make copies of itself.</p>
<h2>For more information about DNA:</h2><p>NHGRI provides a fact sheet.</p>
<h2>Topics in the Cells and DNA chapter</h2><li>What is a cell?</li>
<p>Other chapters in Help Me Understand Genetics</p><script>var x="<p>no</p>"</script></html>"""


def test_parses_medlineplus_article_text_only():
    from deepgene.genebot.corpus import MEDLINEPLUS_CREDIT, parse_medlineplus_page

    url = "https://medlineplus.gov/genetics/understanding/basics/dna"
    page = parse_medlineplus_page(PAGE, url)
    assert page.pmcid == "MPG/basics/dna" and page.title == "What is DNA?"
    assert page.sections == [
        ("What is DNA?", ["DNA, or deoxyribonucleic acid, is the hereditary material in humans.",
                          "The information in DNA is stored as a code made up of four chemical "
                          "bases."]),
        ("How is DNA copied?", ["DNA can replicate, or make copies of itself."]),
    ]
    assert page.credit == MEDLINEPLUS_CREDIT and page.license.startswith("Public domain")
    assert page.citation() == ("MedlinePlus Genetics. What is DNA?. In: Help Me Understand "
                               "Genetics. National Library of Medicine.")


def test_picks_handbook_pages_from_chosen_chapters_only():
    from deepgene.genebot.corpus import handbook_urls

    base = "https://medlineplus.gov/genetics/understanding/"
    index = "".join(f"<url>{base}{p}</url>" for p in
                    ["basics", "basics/dna", "basics/gene", "therapy/genetherapy", "basics/dna"])
    assert handbook_urls(index, ["basics"]) == [base + "basics/dna", base + "basics/gene"]
