import { describe, expect, it } from 'vitest'
import { isGreeting } from '../genebot/greeting'

describe('isGreeting', () => {
  it('catches greetings', () => {
    for (const t of ['Hi', 'hello!', 'Hey GeneBot', 'good morning', 'thanks']) expect(isGreeting(t)).toBe(true)
  })
  it('leaves real questions alone', () => {
    for (const t of ['Hi, what is BRCA1?', 'How accurate is DeepGene?', 'which genes matter']) expect(isGreeting(t)).toBe(false)
  })
})
