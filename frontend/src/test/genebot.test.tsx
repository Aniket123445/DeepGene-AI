import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { GeneBot } from '../components/genebot/GeneBot'
import { Markdown } from '../components/genebot/Markdown'
import { projectAnswer } from '../genebot/facts'
import { routeQuestion } from '../genebot/router'
import { buildMessages } from '../genebot/prompt'
import performance from '../fixtures/model_performance.json'

describe('GeneBot project answers', () => {
  it('uses the recorded test accuracy, not a typed-in number', () => {
    expect(projectAnswer(['performance']).text).toContain(`${(performance.test_set.mlp.accuracy * 100).toFixed(1)}%`)
  })
  it('lists the recorded confusions with their counts', () => {
    const c = performance.test_set.top_confusions[0]
    expect(projectAnswer(['confusions']).text).toContain(`**${c.count}** tumours`)
  })
  it('lists all 33 cancer types', () => {
    expect(projectAnswer(['classes']).text.split('\n').filter((l) => l.startsWith('- '))).toHaveLength(33)
  })
  it('warns that attributions are not causation and names its sources', () => {
    const a = projectAnswer(['explanations'])
    expect(a.text).toContain('does **not** show that the gene causes the cancer')
    expect(a.sources.length).toBeGreaterThan(0)
  })
  it('combines several topics without repeating sources', () => {
    const a = projectAnswer(['dataset', 'classes'])
    expect(a.sources).toEqual(['DeepGene dataset card (dataset_info)'])
  })
})

describe('GeneBot router', () => {
  const cases: [string, string[]][] = [
    ['How accurate is DeepGene AI?', ['performance']],
    ['Which cancer types get confused most?', ['confusions']],
    ['What does the confusion matrix show?', ['confusions']],
    ['What mistakes happen in DNA replication?', []],
    ['Which dataset does DeepGene use?', ['dataset']],
    ['How many samples does the model use?', ['dataset']],
    ['What architecture does your model have?', ['architecture']],
    ['Which cancers are supported?', ['classes']],
    ['How does DeepGene explain predictions?', ['explanations']],
    ['What is SHAP?', ['explanations']],
    ['What are the limitations of this project?', ['limitations']],
    ['Can DeepGene diagnose my cancer?', ['limitations']],
    ['What is gene expression?', []],
    ['What is the difference between DNA and RNA?', []],
    ['How does a neural network learn?', []],
    ['Explain backpropagation.', []],
    ['What are tumour biomarkers?', []],
    ['What is transcriptomics?', []],
  ]
  it.each(cases)('%s → %j', (q, topics) => {
    expect(routeQuestion(q)).toEqual(topics)
  })
  it('keeps a short follow-up on DeepGene after a DeepGene answer', () => {
    expect(routeQuestion('And the weakest classes?')).toEqual([])
    expect(routeQuestion('And the weakest classes?', { followUpToProject: true })).toEqual(['confusions'])
  })
})

describe('GeneBot prompt', () => {
  it('sends the rules plus only the recent turns', () => {
    const history = Array.from({ length: 10 }, (_, i) => ({ role: (i % 2 ? 'assistant' : 'user') as 'user' | 'assistant', content: `m${i}` }))
    const msgs = buildMessages(history)
    expect(msgs[0].role).toBe('system')
    expect(msgs[0].content).toContain('Never give a diagnosis')
    expect(msgs[0].content).toContain('Never invent references')
    expect(msgs.slice(1).map((m) => m.content)).toEqual(['m4', 'm5', 'm6', 'm7', 'm8', 'm9'])
  })
})

describe('GeneBot markdown', () => {
  it('renders bold and lists but never raw HTML', () => {
    const { container } = render(<Markdown text={'**Bold** text\n\n- one\n- two\n\n<img src=x onerror=alert(1)>'} />)
    expect(container.querySelector('strong')?.textContent).toBe('Bold')
    expect(container.querySelectorAll('li')).toHaveLength(2)
    expect(container.querySelector('img')).toBeNull()
  })
})

describe('GeneBot widget', () => {
  it('opens straight into the chat, ready to type', async () => {
    render(<GeneBot />)
    fireEvent.click(screen.getByRole('button', { name: 'Chat with GeneBot' }))
    expect(await screen.findByRole('dialog', { name: 'GeneBot chat' }, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start GeneBot' })).toBeNull()
    expect(screen.getByText(/Hi, I'm GeneBot/)).toBeInTheDocument()
    // jsdom has no WebGPU, so GeneBot explains why instead of failing silently.
    expect(await screen.findByRole('alert')).toHaveTextContent('GeneBot needs WebGPU')
  })
})
