import { IconChartDots, IconMicroscope, IconZoomScan } from '@tabler/icons-react'
import { useExample, useExamples, usePerformance } from '../api/hooks'
import { Barcode } from '../components/Barcode'
import { ButtonLink } from '../components/Button'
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

export default function Landing() {
  const perf = usePerformance()
  const examples = useExamples()
  // Prefer the prostate tumour: complete data and a famous marker gene (KLK3).
  const firstId =
    examples.data?.find((e) => e.true_label === 'prostate adenocarcinoma')?.id ?? examples.data?.[0]?.id ?? null
  const example = useExample(firstId)
  const t = perf.data?.test_set

  return (
    <div>
      <section className="grid items-end gap-10 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <div className="label mb-4 !text-sage">Specimen 001 · 5,000 genes · 33 cancer types</div>
          <h1 className="font-display text-5xl leading-[0.98] tracking-[-0.03em] sm:text-7xl">
            Every tumour carries a <em className="text-sage">signature.</em>
          </h1>
          <p className="mt-6 max-w-xl text-[16px] leading-relaxed text-muted">
            DeepGene AI reads gene-expression profiles from TCGA tumours, predicts the cancer type with a
            neural network, and shows which genes drove each decision.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink to="/classify">Try a real tumour →</ButtonLink>
            <ButtonLink to="/methodology" variant="secondary">
              Read the methodology
            </ButtonLink>
          </div>
        </div>
        {example.data && (
          <FigCard fig={`Fig. 1 · held-out tumour ${example.data.id}`} accent="forest">
            <div className="font-display text-xl">{titleCase(example.data.true_label)}</div>
            <p className="mt-1 text-[12px] text-muted">
              True label of a test-set tumour the model never saw during training.
            </p>
            <div className="mt-4">
              <Barcode values={Object.values(example.data.expression)} tiles={48} />
            </div>
          </FigCard>
        )}
      </section>

      {example.data && (
        <div className="mt-14">
          <Barcode
            values={Object.values(example.data.expression)}
            tiles={120}
            label={`expression of ${Object.keys(example.data.expression).length.toLocaleString()} model genes in tumour ${example.data.id}`}
          />
        </div>
      )}

      {t && (
        <section className="mt-12 grid gap-4 sm:grid-cols-3" aria-label="Headline results">
          <Stat fig="Fig. A · accuracy" value={pct(t.mlp.accuracy)} sub={`${t.n_test.toLocaleString()} held-out tumours`} accent="forest" />
          <Stat
            fig="Fig. B · macro-F1"
            value={fixed(t.mlp.macro_f1)}
            sub={`95% CI ${fixed(t.bootstrap_mlp_vs_lr.ci_low)} – ${fixed(t.bootstrap_mlp_vs_lr.ci_high)}`}
            accent="sage"
          />
          <Stat fig="Fig. C · ROC-AUC" value={fixed(t.mlp.macro_roc_auc)} sub="macro, one-vs-rest" accent="clay" />
        </section>
      )}

      <section className="mt-20">
        <div className="label mb-2">What you can do</div>
        <h2 className="mb-8 font-display text-3xl tracking-tight">A transparent model, end to end.</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {FEATURES.map((f) => (
            <a key={f.n} href={f.to} className="group block border border-line bg-surface p-6 transition hover:border-line-strong">
              <div className="flex items-start justify-between">
                <span className="grid h-10 w-10 place-items-center bg-tint text-forest">
                  <f.icon size={19} stroke={1.6} aria-hidden="true" />
                </span>
                <span className="font-mono text-[11px] text-faint">{f.n}</span>
              </div>
              <h3 className="mt-6 font-display text-[22px] leading-tight group-hover:text-forest">{f.title}</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-muted">{f.text}</p>
              <div className="label mt-6 border-t border-line pt-3 !text-sage">{f.tag}</div>
            </a>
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
