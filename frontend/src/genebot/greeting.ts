// Greetings and small talk get a fixed, friendly reply instead of a source search.
const GREETING = /^\s*(hi+|hey+|hello+|hii+|yo|namaste|good\s+(morning|afternoon|evening)|thanks?|thank\s+you|ok(ay)?|bye)\s*(there|genebot|bot)?\s*[!.?]*\s*$/i

export function isGreeting(text: string): boolean {
  return GREETING.test(text)
}

export const GREETING_REPLY =
  "Hi! I'm GeneBot. Ask me about DeepGene's results (for example \"How accurate is DeepGene?\" or \"Which genes matter most?\"), or about genes, cancer and machine learning."
