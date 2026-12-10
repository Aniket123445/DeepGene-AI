import { useDatasetInfo } from '../api/hooks'
import { ClassDistribution } from '../components/charts/ClassDistribution'
import { FigCard, Stat } from '../components/FigCard'
import { PageHeader } from '../components/PageHeader'
import { QueryState } from '../components/QueryState'
import { titleCase } from '../lib/cancer'
import { fixed, int, pct } from '../lib/format'

export default function Dataset() {
  const q = useDatasetInfo()
  return (
    <div>
      <PageHeader eyebrow="/dataset" title="TCGA Pan-Cancer," emphasis="one tumour per patient.">
        RNA-seq gene expression from The Cancer Genome Atlas, downloaded from UCSC Xena.
      </PageHeader>
      <QueryState query={q} label="Loading dataset">
        {(d) => (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat fig="Raw samples" value={int(d.raw.n_samples)} sub={`${int(d.raw.n_genes)} genes`} />
              <Stat fig="Cohort" value={int(d.cohort.n_samples)} sub="primary tumours" accent="forest" />
              <Stat fig="Cancer types" value={d.cohort.n_classes} sub={`imbalance ${fixed(d.cohort.imbalance_ratio_max_over_min, 1)}×`} accent="sage" />
              <Stat fig="Missing values" value={pct(d.missing_values.total_nan_fraction, 2)} sub={`${int(d.missing_values.genes_with_any_nan)} genes affected`} accent="clay" />
            </div>
            <FigCard fig="Fig. 1 · class distribution" title="Tumours per cancer type" caption="Coloured by organ system. The largest class has about 30 times more samples than the smallest, so the model is trained with class weights and judged by macro-F1.">
              <ClassDistribution counts={d.cohort.class_counts_one_per_patient} />
            </FigCard>
            {d.missingness_by_class && (
              <FigCard fig="Fig. 2 · missing values by class" title="Missingness is not random" caption="Missing values cluster in a few cancer types (a batch effect of the source data). They are filled with training medians; this is a documented limitation.">
                <ul className="grid gap-x-8 gap-y-1.5 text-[13px] sm:grid-cols-2">
                  {Object.entries(d.missingness_by_class).sort((a, b) => b[1] - a[1]).filter(([, v]) => v > 0).map(([k, v]) => (
                    <li key={k} className="flex justify-between border-b border-line pb-1">
                      <span>{titleCase(k)}</span><span className="num text-clay">{pct(v, 1)}</span>
                    </li>
                  ))}
                </ul>
              </FigCard>
            )}
            <FigCard fig="Source" title="Provenance">
              <p className="text-[13px] text-muted">{d.source}</p>
              <a className="mt-2 inline-block break-all font-mono text-[12px] text-forest underline" href={d.source_url} target="_blank" rel="noreferrer">{d.source_url}</a>
            </FigCard>
          </div>
        )}
      </QueryState>
    </div>
  )
}
