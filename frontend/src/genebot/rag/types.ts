/** One source in GeneBot's scientific library (paper, textbook chapter or MedlinePlus page). */
export interface Source {
  id: string
  kind: 'paper' | 'book' | 'medlineplus'
  title: string
  authors: string[]
  year: number | null
  journal: string
  book: string | null
  doi: string | null
  pmid: string | null
  url: string
  license: string
  credit: string | null
  topics: string[]
}

export interface IndexMeta {
  model: string
  dtype: string
  dim: number
  scale: number
  queryPrefix: string
  built: string
  sources: Source[]
  passages: { s: number; sec: string; t: string }[]
}

export interface Hit {
  passage: number
  /** The passage's unit vector (for matching answer sentences back to it). */
  vector: Float32Array
  score: number
  source: Source
  section: string
  text: string
}

/** A source as shown under an answer: number, citation details and the passage it came from. */
export interface Citation {
  n: number
  title: string
  detail: string
  url: string
  license: string
  credit: string | null
  section: string
  quote: string
}
