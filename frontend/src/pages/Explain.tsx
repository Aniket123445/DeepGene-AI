import { useState } from 'react'
import { useGlobalExplanation } from '../api/hooks'
import { FigCard } from '../components/FigCard'
import { PageHeader } from '../components/PageHeader'
import { QueryState } from '../components/QueryState'
import { titleCase } from '../lib/cancer'
import { pct } from '../lib/format'

export default function Explain() {
  const q = useGlobalExplanation()
  const [cls, setCls] = useState<string>('')
  return (
    <div>
      <PageHeader eyebrow="/explain" title="What the network" emphasis="pays attention to.">
        Integrated Gradients averaged over test tumours, checked against SHAP and permutation importance.
      </PageHeader>
      <QueryState query={q} label="Loading explanations">
        {(g) => {
          const classes = Object.keys(g.per_class_top_genes ?? {}).sort()
          const active = cls || classes[0]
          const genes = g.per_class_top_genes?.[active] ?? []
          const max = Math.max(...genes.map((x) => Math.abs(x.mean_attribution)), 1e-9)
          return (
            <div className="space-y-6">
              {classes.length > 0 && (
                <FigCard fig="Fig. 1 · per cancer type" title="Top genes for one class" accent="forest" caption="Many of these are textbook markers (e.g. KLK3 for prostate, ALB for liver), a sign the model learned biology rather than noise.">
                  <label htmlFor="cls" className="sr-only">Cancer type</label>
                  <select id="cls" value={active} onChange={(e) => setCls(e.target.value)} className="mb-4 w-full max-w-sm border border-line-strong bg-paper p-2 text-[13px]">
                    {classes.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}
                  </select>
                  <ul className="space-y-1.5">
                    {genes.slice(0, 12).map((x) => (
                      <li key={x.gene} className="grid grid-cols-[100px_1fr] items-center gap-3">
                        <span className="font-mono text-[12px]">{x.gene}</span>
                        <div className="h-3 bg-tint"><div className="h-3 bg-forest" style={{ width: `${(Math.abs(x.mean_attribution) / max) * 100}%` }} /></div>
                      </li>
                    ))}
                  </ul>
                </FigCard>
              )}
              <div className="grid gap-6 lg:grid-cols-2">
                <FigCard fig="Fig. 2 · global ranking" title="Top genes across all classes">
                  <div className="flex flex-wrap gap-2">
                    {Object.keys(g.summary.top20_ig).map((x) => <span key={x} className="bg-tint px-2 py-1 font-mono text-[12px]">{x}</span>)}
                  </div>
                </FigCard>
                <FigCard fig="Fig. 3 · agreement" title="Do methods agree?">
                  <dl className="grid grid-cols-[1fr_auto] gap-y-2 text-[13px]">
                    {g.summary.overlap_top100_ig_vs_shap !== undefined && (<><dt className="text-muted">Top-100 overlap, IG vs SHAP</dt><dd className="num">{pct(g.summary.overlap_top100_ig_vs_shap, 0)}</dd></>)}
                    <dt className="text-muted">Top-100 overlap, IG vs logistic regression</dt><dd className="num">{pct(g.summary.overlap_top100_ig_vs_logreg, 0)}</dd>
                    <dt className="text-muted">Imputed-gene enrichment in top 100</dt><dd className="num">{g.summary.nan_gene_enrichment_ig.enrichment_ratio.toFixed(2)}×</dd>
                  </dl>
                </FigCard>
              </div>
              <p className="border-l-2 border-clay bg-clay-tint p-3 text-[13px]">{g.caveat}</p>
            </div>
          )
        }}
      </QueryState>
    </div>
  )
}
