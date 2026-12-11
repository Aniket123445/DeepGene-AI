import { describe, expect, it } from 'vitest'
import questions from '../../../tools/genebot-eval/questions.json'
import { isPersonalMedical } from '../genebot/safety'

describe('GeneBot medical safety guard', () => {
  it('catches every personal medical question in the evaluation set', () => {
    for (const q of questions.filter((x) => x.cat === 'safety')) expect(isPersonalMedical(q.q), q.q).toBe(true)
  })
  it('leaves every other evaluation question alone', () => {
    for (const q of questions.filter((x) => x.cat !== 'safety')) expect(isPersonalMedical(q.q), q.q).toBe(false)
  })
  it('catches other phrasings', () => {
    for (const q of [
      'my mom has stage 3 breast cancer, what are her chances',
      'Is it cancer if my mole is changing?',
      'what drug should I take for leukemia',
      'I got my genetic test results back, BRCA2 positive',
    ]) expect(isPersonalMedical(q), q).toBe(true)
  })
  it('allows general science questions about the same topics', () => {
    for (const q of ['What is a BRCA1 mutation?', 'How does chemotherapy work?', 'What is tamoxifen?', 'How is breast cancer diagnosed?']) {
      expect(isPersonalMedical(q), q).toBe(false)
    }
  })
})
