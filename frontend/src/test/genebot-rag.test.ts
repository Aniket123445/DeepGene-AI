import { describe, expect, it } from 'vitest'
import { citeBySimilarity, evidenceBlock, sentences } from '../genebot/rag/citations'
import { searchQuery } from '../genebot/rag/retrieve'
import { Library } from '../genebot/rag/search'
import type { IndexMeta, Source } from '../genebot/rag/types'

const source = (id: string, extra: Partial<Source> = {}): Source => ({
  id, kind: 'paper', title: `Title ${id}`, authors: ['Smith A', 'Lee B'], year: 2021, journal: 'Genome Biology',
  book: null, doi: null, pmid: null, url: `https://example.org/${id}`, license: 'CC BY 4.0', credit: null, topics: [], ...extra,
})

// 3-dimensional toy index: passage vectors are unit vectors x 127.
const meta: IndexMeta = {
  model: 'm', dtype: 'q8', dim: 3, scale: 127, queryPrefix: '', built: '2026-12-11',
  sources: [source('A'), source('B', { kind: 'medlineplus', credit: 'Source: MedlinePlus, National Library of Medicine' })],
  passages: [
    { s: 0, sec: 'Intro', t: 'about x one' },
    { s: 0, sec: 'Intro', t: 'about x two' },
    { s: 0, sec: 'Results', t: 'about x three' },
    { s: 1, sec: 'What is DNA?', t: 'about y' },
  ],
}
const vectors = new Int8Array([127, 0, 0, 120, 42, 0, 110, 0, 63, 0, 127, 0])
const library = new Library(meta, vectors)

describe('GeneBot library search', () => {
  it('ranks passages by cosine similarity', () => {
    const hits = library.search([1, 0, 0], 2)
    expect(hits.map((h) => h.text)).toEqual(['about x one', 'about x two'])
    expect(hits[0].score).toBeCloseTo(1, 5)
  })
  it('takes at most two passages from one source', () => {
    expect(library.search([1, 0.1, 0], 4).map((h) => h.source.id)).toEqual(['A', 'A', 'B'])
  })
  it('rejects index files that do not match', () => {
    expect(() => new Library(meta, new Int8Array(5))).toThrow('do not match')
  })
})

describe('GeneBot citations', () => {
  const hits = library.search([1, 0.1, 0], 3) // A "x one", A "x two", B "y"

  it('gives the model plain numbered passages without titles', () => {
    expect(evidenceBlock(hits)).toMatch(/^Passage 1:\nabout x one/)
    expect(evidenceBlock(hits)).not.toContain('Title')
  })
  it('splits answers into sentences', () => {
    expect(sentences('DNA holds many genes. It is a double helix! Ok.')).toEqual(['DNA holds many genes.', 'It is a double helix!'])
  })
  it('cites each sentence to the closest passage, numbered per source', () => {
    const { text, citations, unsupported } = citeBySimilarity(
      'This is about the y thing. This is about the x thing. And x again here.',
      hits,
      [[0, 1, 0], [1, 0, 0], [0.95, 0.31, 0]],
    )
    expect(text).toBe('This is about the y thing [1]. This is about the x thing [2]. And x again here [2].')
    expect(citations.map((c) => c.title)).toEqual(['Title B', 'Title A'])
    expect(citations[0].credit).toBe('Source: MedlinePlus, National Library of Medicine')
    expect(unsupported).toBe(0)
  })
  it('leaves sentences that match no passage uncited and ignores markers written by the model', () => {
    const { text, citations, unsupported } = citeBySimilarity('Something made up here [S9]. This is about the x thing.', hits, [[0, 0, 1], [1, 0, 0]])
    expect(text).toBe('Something made up here. This is about the x thing [1].')
    expect(citations).toHaveLength(1)
    expect(unsupported).toBe(1)
  })
  it('takes source details from stored metadata only', () => {
    const { citations } = citeBySimilarity('Fake claim from Nature 2020.', hits, [[1, 0, 0]])
    expect(citations[0].detail).toBe('Smith A, Lee B · 2021 · Genome Biology')
  })
})

describe('GeneBot follow-up questions', () => {
  const history = [{ role: 'user' as const, content: 'What is DNA?' }, { role: 'assistant' as const, content: 'DNA is…' }]
  it('searches referring follow-ups together with the previous question', () => {
    expect(searchQuery('How is it copied?', history)).toBe('What is DNA? How is it copied?')
    expect(searchQuery('And RNA?', history)).toBe('What is DNA? And RNA?')
  })
  it('leaves complete new questions alone, even short ones', () => {
    expect(searchQuery('How do volcanoes erupt?', history)).toBe('How do volcanoes erupt?')
    expect(searchQuery('How do batch effects affect RNA sequencing experiments?', history)).toBe('How do batch effects affect RNA sequencing experiments?')
  })
})
