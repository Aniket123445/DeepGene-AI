import { useState } from 'react'
import { API_MODE } from '../api/client'
import { useExample, useExamples, useExplain, usePredict } from '../api/hooks'
import { Barcode } from '../components/Barcode'
import { BatchUpload } from '../components/BatchUpload'
import { Button } from '../components/Button'
import { AttributionBars } from '../components/charts/AttributionBars'
import { ProbabilityBars } from '../components/charts/ProbabilityBars'
import { FigCard } from '../components/FigCard'
import { PageHeader } from '../components/PageHeader'
import { ErrorNote, Loading } from '../components/QueryState'
import { ResearchChip } from '../components/ResearchChip'
import { titleCase } from '../lib/cancer'
import { pct } from '../lib/format'

export default function Classify() {
  const examples = useExamples()
  const [id, setId] = useState<string | null>(null)
  const example = useExample(id)
  const predict = usePredict()
  const explain = useExplain()

  const run = () => {
    if (!example.data) return
    const args = { expression: example.data.expression, exampleId: example.data.id }
    predict.mutate(args)
    explain.mutate(args)
  }

  return (
    <div>
      <PageHeader eyebrow="Prediction" title="Classify">
        Pick a test-set tumour the model never trained on, then see its prediction and the genes behind it.
        {API_MODE === 'browser' && ' The trained network runs right here in your browser.'}
      </PageHeader>
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <FigCard fig="Step 1 · choose a sample">
          {examples.isLoading && <Loading />}
          {examples.error && <ErrorNote error={examples.error} />}
          {examples.data && (
            <>
              <label htmlFor="example" className="mb-1.5 block text-[13px] text-muted">Test-set tumour (true type shown)</label>
              <select
                id="example"
                className="w-full border border-line-strong bg-paper p-2 text-[13px]"
                value={id ?? ''}
                onChange={(e) => { setId(e.target.value || null); predict.reset(); explain.reset() }}
              >
                <option value="">Select…</option>
                {examples.data.map((e) => (
                  <option key={e.id} value={e.id}>{titleCase(e.true_label)}</option>
                ))}
              </select>
            </>
          )}
          {example.data && (
            <div className="mt-4">
              <Barcode values={Object.values(example.data.expression)} tiles={60} />
              <p className="mt-2 font-mono text-[11px] text-faint">{Object.keys(example.data.expression).length.toLocaleString()} genes · id {example.data.id}</p>
            </div>
          )}
          <Button className="mt-5 w-full" disabled={!example.data || predict.isPending} onClick={run}>
            {predict.isPending ? (API_MODE === 'browser' ? 'Loading model & classifying…' : 'Classifying…') : 'Classify →'}
          </Button>
          <div className="mt-4"><ResearchChip /></div>
        </FigCard>

        <div className="space-y-6">
          {!predict.data && !predict.isPending && !predict.error && (
            <div className="grid h-full min-h-[240px] place-items-center border border-dashed border-line-strong p-8 text-center text-[13px] text-faint">
              Results appear here.
            </div>
          )}
          {predict.isPending && <Loading label="Running the network" />}
          {predict.error && <ErrorNote error={predict.error} />}
          {predict.data && (
            <FigCard fig="Step 2 · prediction" accent="forest">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 className="font-display text-3xl">{titleCase(predict.data.predicted_class)}</h2>
                <span className="num text-forest">{pct(predict.data.confidence, 1)} confidence</span>
              </div>
              {example.data && (
                <p className={`mt-1 text-[13px] ${example.data.true_label === predict.data.predicted_class ? 'text-sage' : 'text-clay'}`}>
                  True label: {example.data.true_label} — {example.data.true_label === predict.data.predicted_class ? 'correct' : 'incorrect'}
                </p>
              )}
              <div className="mt-5"><ProbabilityBars items={predict.data.top_predictions} /></div>
              {predict.data.warnings.length > 0 && (
                <ul className="mt-4 space-y-1 text-[12px] text-clay">{predict.data.warnings.map((w) => <li key={w}>⚠ {w}</li>)}</ul>
              )}
              <p className="mt-4 text-[11px] text-faint">{predict.data.disclaimer}</p>
            </FigCard>
          )}
          {explain.error && <ErrorNote error={explain.error} />}
          {explain.data && (
            <FigCard fig="Step 3 · explanation" title="Genes that drove this prediction" caption={explain.data.interpretation_note}>
              <AttributionBars genes={explain.data.top_genes} />
              <p className="mt-3 font-mono text-[11px] text-faint">{explain.data.method} · baseline: {explain.data.baseline}</p>
            </FigCard>
          )}
        </div>
      </div>
      <div className="mt-10"><BatchUpload /></div>
    </div>
  )
}
