import { useDatasetInfo, usePerformance } from '../api/hooks'
import { FigCard } from '../components/FigCard'
import { PageHeader } from '../components/PageHeader'
import { QueryState } from '../components/QueryState'
import { colourOf, titleCase } from '../lib/cancer'
import { fixed, pct } from '../lib/format'

export default function Analytics() {
  const perf = usePerformance()
  const data = useDatasetInfo()
  return (
    <div>
      <PageHeader eyebrow="/analytics" title="Results" emphasis="by cancer type.">
        How well each of the 33 classes is recognised on the held-out test set.
      </PageHeader>
      <QueryState query={perf} label="Loading per-class metrics">
        {(p) =>
          p.test_set.per_class ? (
            <FigCard fig="Fig. 1 · per-class test metrics" title="Precision, recall and F1" caption="Sorted from weakest to strongest F1. Support = number of test tumours.">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-[13px]">
                  <thead>
                    <tr className="label border-b border-line text-left">
                      <th className="py-2 font-normal">Cancer type</th>
                      <th className="font-normal">F1</th><th className="font-normal">Precision</th>
                      <th className="font-normal">Recall</th><th className="text-right font-normal">Support</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(p.test_set.per_class).sort((a, b) => a[1].f1 - b[1].f1).map(([k, v]) => (
                      <tr key={k} className="border-b border-line">
                        <td className="py-1.5 pr-3">
                          <span className="mr-2 inline-block h-2 w-2" style={{ background: colourOf(k) }} aria-hidden="true" />
                          {titleCase(k)}
                        </td>
                        <td>
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-20 bg-tint"><div className="h-1.5 bg-forest" style={{ width: pct(v.f1) }} /></div>
                            <span className="num">{fixed(v.f1, 2)}</span>
                          </div>
                        </td>
                        <td className="num">{fixed(v.precision, 2)}</td>
                        <td className="num">{fixed(v.recall, 2)}</td>
                        <td className="num text-right">{v.support}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </FigCard>
          ) : (
            <p className="text-muted">Per-class metrics are not available.</p>
          )
        }
      </QueryState>
      <QueryState query={data} label="Loading genes">
        {(d) =>
          d.top_genes_by_anova_f ? (
            <FigCard className="mt-6" fig="Fig. 2 · feature selection" title="Most class-separating genes (ANOVA F)" caption="Computed on training data only, before the network sees anything.">
              <div className="flex flex-wrap gap-2">
                {Object.keys(d.top_genes_by_anova_f).map((g) => (
                  <span key={g} className="bg-tint px-2 py-1 font-mono text-[12px]">{g}</span>
                ))}
              </div>
            </FigCard>
          ) : null
        }
      </QueryState>
    </div>
  )
}
