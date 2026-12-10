import { useDatasetInfo, useModelInfo, usePerformance } from '../api/hooks'
import { ButtonLink } from '../components/Button'
import { FigCard, Stat } from '../components/FigCard'
import { PageHeader } from '../components/PageHeader'
import { QueryState } from '../components/QueryState'
import { titleCase } from '../lib/cancer'
import { fixed, int, pct } from '../lib/format'

export default function Dashboard() {
  const perf = usePerformance()
  const model = useModelInfo()
  const data = useDatasetInfo()
  return (
    <div>
      <PageHeader eyebrow="/dashboard" title="The project" emphasis="at a glance.">
        Every number on this page comes from the recorded evaluation of the trained model.
      </PageHeader>
      <QueryState query={perf} label="Loading results">
        {(p) => (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat fig="Test accuracy" value={pct(p.test_set.mlp.accuracy)} sub={`${int(p.test_set.n_test)} tumours`} accent="forest" />
            <Stat fig="Macro-F1" value={fixed(p.test_set.mlp.macro_f1)} sub="primary metric" accent="sage" />
            <Stat fig="Balanced accuracy" value={pct(p.test_set.mlp.balanced_accuracy)} sub="mean recall per class" />
            <Stat fig="Calibration error" value={fixed(p.test_set.mlp.ece)} sub="ECE, lower is better" accent="clay" />
          </div>
        )}
      </QueryState>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <QueryState query={model} label="Loading model">
          {(m) => (
            <FigCard fig="Fig. 1 · model" title={m.name}>
              <dl className="grid grid-cols-2 gap-y-2 text-[13px]">
                <dt className="text-muted">Input genes</dt><dd className="num">{int(m.n_model_genes)}</dd>
                <dt className="text-muted">Cancer types</dt><dd className="num">{m.n_classes}</dd>
                <dt className="text-muted">Parameters</dt><dd className="num">{int(m.trainable_parameters)}</dd>
                <dt className="text-muted">Hidden layers</dt>
                <dd className="num">{m.architecture?.config.model.hidden_units.join(' → ') ?? '—'}</dd>
                <dt className="text-muted">Framework</dt><dd>{m.framework}</dd>
              </dl>
            </FigCard>
          )}
        </QueryState>
        <QueryState query={perf} label="Loading confusions">
          {(p) => (
            <FigCard fig="Fig. 2 · most frequent mistakes" title="Where it gets confused">
              <ul className="space-y-2 text-[13px]">
                {p.test_set.top_confusions.slice(0, 6).map((c) => (
                  <li key={c.true + c.predicted} className="flex justify-between gap-3 border-b border-line pb-2">
                    <span>{titleCase(c.true)} <span className="text-faint">→</span> {c.predicted}</span>
                    <span className="num text-clay">{c.count}</span>
                  </li>
                ))}
              </ul>
            </FigCard>
          )}
        </QueryState>
      </div>
      <QueryState query={data} label="Loading dataset">
        {(d) => (
          <FigCard fig="Fig. 3 · data" className="mt-4" title={`${int(d.cohort.n_samples)} primary tumours from ${d.cohort.n_classes} cancer types`}>
            <p className="text-[13px] text-muted">
              Split by patient into {d.split_sizes ? `${int(d.split_sizes.train)} train / ${int(d.split_sizes.val)} validation / ${int(d.split_sizes.test)} test` : 'train / validation / test'}.
            </p>
            <div className="mt-4 flex gap-3">
              <ButtonLink to="/dataset" variant="secondary">Explore the dataset</ButtonLink>
              <ButtonLink to="/classify">Classify a sample →</ButtonLink>
            </div>
          </FigCard>
        )}
      </QueryState>
    </div>
  )
}
