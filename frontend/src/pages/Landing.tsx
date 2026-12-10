import { IconChartDots, IconMicroscope, IconZoomScan } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useExample, useExamples, usePerformance } from '../api/hooks'
import { Barcode } from '../components/Barcode'
import { ButtonLink } from '../components/Button'
import { CountUp } from '../components/CountUp'
import { FigCard, Stat } from '../components/FigCard'
import { ResearchChip } from '../components/ResearchChip'
import { titleCase } from '../lib/cancer'
import { fixed, pct } from '../lib/format'

const FEATURES = [
  {
    icon: IconMicroscope,
    n: '01',
    title: 'Classify a tumour',
    text: 'Send an expression profile and get probabilities across 33 TCGA cancer types.',
    tag: 'Prediction',
    to: '/classify',
  },
  {
    icon: IconZoomScan,
    n: '02',
    title: 'See which genes decided',
    text: 'Integrated Gradients shows the genes that pushed the network toward its answer.',
    tag: 'Explainability',
    to: '/explain',
  },
  {
    icon: IconChartDots,
    n: '03',
    title: 'Judge the evidence',
    text: 'Test-set metrics with confidence intervals, honest baselines and known failure modes.',
    tag: 'Performance',
    to: '/performance',
  },
]

const CYCLE_MS = 6000

export default function Landing() {
  const perf = usePerformance()
  const examples = useExamples()
  const list = examples.data ?? []
  // Start on the prostate tumour (complete data, famous marker KLK3), then cycle through all 33.
  const startAt = Math.max(0, list.findIndex((e) => e.true_label === 'prostate adenocarcinoma'))
  const [offset, setOffset] = useState(0)
  const [paused, setPaused] = useState(false)
  const index = list.length ? (startAt + offset) % list.length : 0
  const current = list[index]
  const example = useExample(current?.id ?? null)
  const t = perf.data?.test_set

  useEffect(() => {
    if (paused || list.length < 2 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => setOffset((o) => o + 1), CYCLE_MS)
    return () => clearInterval(timer)
  }, [paused, list.length])

  const entries = example.data ? Object.entries(example.data.expression) : []
  const genes = entries.map(([g]) => g)
  const values = entries.map(([, v]) => v)

  return (
    <div>
      <section className="grid items-end gap-10 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <div className="label rise rise-1 mb-4 !text-sage">Specimen 001 · 5,000 genes · 33 cancer types</div>
          <h1 className="rise rise-2 font-display text-5xl leading-[0.98] tracking-[-0.03em] sm:text-7xl">
            Every tumour carries a <em className="text-sage">signature.</em>
          </h1>
          <p className="rise rise-3 mt-6 max-w-xl text-[16px] leading-relaxed text-muted">
            DeepGene AI reads gene-expression profiles from TCGA tumours, predicts the cancer type with a
            neural network, and shows which genes drove each decision.
          </p>
          <div className="rise rise-4 mt-8 flex flex-wrap gap-3">
            <ButtonLink to="/classify">Try a real tumour →</ButtonLink>
            <ButtonLink to="/methodology" variant="secondary">
              Read the methodology
            </ButtonLink>
          </div>
        </div>
        {example.data && current && (
          <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} className="rise rise-3">
            <FigCard fig={`Fig. 1 · held-out tumour ${example.data.id}`} accent="forest">
              <div key={example.data.id} className="specimen-swap">
                <div className="font-display text-xl">{titleCase(example.data.true_label)}</div>
                <p className="mt-1 text-[12px] text-muted">
                  True label of a test-set tumour the model never saw during training.
                </p>
              </div>
              <div className="mt-4">
                <Barcode values={values} genes={genes} tiles={48} animate />
              </div>
              <div className="mt-4 flex items-center gap-3">
                <div className="h-[3px] flex-1 overflow-hidden bg-tint" aria-hidden="true">
                  <div key={`${example.data.id}-${paused}`} className={`h-full bg-sage ${paused ? '' : 'cycle-progress'}`} style={{ animationDuration: `${CYCLE_MS}ms` }} />
                </div>
                <span className="num text-[11px] text-faint">
                  {index + 1}/{list.length}
                </span>
                <button
                  type="button"
                  onClick={() => setOffset((o) => o + 1)}
                  className="rounded-md px-2 py-0.5 font-mono text-[11px] text-muted transition hover:bg-tint hover:text-ink"
                  aria-label="Show next tumour"
                >
                  next →
                </button>
              </div>
            </FigCard>
          </div>
        )}
      </section>

      {example.data && (
        <div className="rise rise-4 mt-14">
          <Barcode
            values={values}
            genes={genes}
            tiles={120}
            height={40}
            animate
            label={`expression of ${genes.length.toLocaleString()} model genes in tumour ${example.data.id} · hover a bar`}
          />
        </div>
      )}

      {t && (
        <section className="mt-12 grid gap-4 sm:grid-cols-3" aria-label="Headline results">
          <Stat fig="Fig. A · accuracy" value={<CountUp value={t.mlp.accuracy} format={(x) => pct(x)} />} sub={`${t.n_test.toLocaleString()} held-out tumours`} accent="forest" />
          <Stat
            fig="Fig. B · macro-F1"
            value={<CountUp value={t.mlp.macro_f1} format={(x) => fixed(x)} />}
            sub={`95% CI ${fixed(t.bootstrap_mlp_vs_lr.ci_low)} – ${fixed(t.bootstrap_mlp_vs_lr.ci_high)}`}
            accent="sage"
          />
          <Stat fig="Fig. C · ROC-AUC" value={<CountUp value={t.mlp.macro_roc_auc} format={(x) => fixed(x)} />} sub="macro, one-vs-rest" accent="clay" />
        </section>
      )}

      <section className="mt-20">
        <div className="label mb-2">What you can do</div>
        <h2 className="mb-8 font-display text-3xl tracking-tight">A transparent model, end to end.</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {FEATURES.map((f) => (
            <Link key={f.n} to={f.to} className="lift group block border border-line bg-surface p-6 hover:border-line-strong">
              <div className="flex items-start justify-between">
                <span className="grid h-10 w-10 place-items-center bg-tint text-forest">
                  <f.icon size={19} stroke={1.6} aria-hidden="true" />
                </span>
                <span className="font-mono text-[11px] text-faint">{f.n}</span>
              </div>
              <h3 className="mt-6 font-display text-[22px] leading-tight group-hover:text-forest">{f.title}</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-muted">{f.text}</p>
              <div className="label mt-6 border-t border-line pt-3 !text-sage">{f.tag}</div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-16 flex flex-col gap-3 border-t border-line pt-8 sm:flex-row sm:items-center">
        <ResearchChip />
        <p className="text-[13px] text-muted">
          An educational and research project. Predictions describe statistical patterns in TCGA data and must
          never be used for medical decisions.
        </p>
      </section>
    </div>
  )
}
