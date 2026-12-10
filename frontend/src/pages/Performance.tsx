import { usePerformance } from '../api/hooks'
import { Calibration } from '../components/charts/Calibration'
import { ConfusionHeatmap } from '../components/charts/ConfusionHeatmap'
import { TrainingCurves } from '../components/charts/TrainingCurves'
import { FigCard } from '../components/FigCard'
import { PageHeader } from '../components/PageHeader'
import { QueryState } from '../components/QueryState'
import { fixed } from '../lib/format'

export default function Performance() {
  const q = usePerformance()
  return (
    <div>
      <PageHeader eyebrow="/performance" title="Evidence," emphasis="not claims.">
        One-time evaluation on 1,482 held-out tumours, with bootstrap confidence intervals and an honest baseline.
      </PageHeader>
      <QueryState query={q} label="Loading performance">
        {(p) => {
          const t = p.test_set
          const b = t.bootstrap_mlp_vs_lr
          return (
            <div className="space-y-6">
              <FigCard fig="Fig. 1 · neural network vs logistic regression" title="Test set comparison" accent="forest">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-[13px]">
                    <thead><tr className="label border-b border-line text-left"><th className="py-2 font-normal">Metric</th><th className="font-normal">Neural network</th><th className="font-normal">Logistic regression</th></tr></thead>
                    <tbody>
                      {(['accuracy', 'balanced_accuracy', 'macro_f1', 'weighted_f1', 'macro_roc_auc', 'log_loss', 'ece'] as const).map((m) => (
                        <tr key={m} className="border-b border-line">
                          <td className="py-1.5">{m.replace(/_/g, ' ')}</td>
                          <td className="num">{fixed(t.mlp[m], 4)}</td>
                          <td className="num">{fixed(t.logistic_regression[m], 4)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-4 border-l-2 border-clay bg-clay-tint p-3 text-[13px]">
                  Macro-F1 difference: <span className="num">+{fixed(b.diff_vs_b, 4)}</span> (95% CI <span className="num">{fixed(b.diff_ci_low, 4)}</span> to <span className="num">{fixed(b.diff_ci_high, 4)}</span>). The interval includes zero, so the network is <strong>not significantly better</strong> than a well-tuned linear model.
                </p>
              </FigCard>
              {t.classes && t.confusion_matrix && (
                <FigCard fig="Fig. 2 · confusion matrix" title="Where predictions land" caption="Rows are true classes, columns are predictions, normalised per row. Green diagonal = correct; clay = mistakes.">
                  <ConfusionHeatmap classes={t.classes} matrix={t.confusion_matrix} />
                </FigCard>
              )}
              <div className="grid gap-6 lg:grid-cols-2">
                <FigCard fig="Fig. 3 · calibration" title="Is confidence trustworthy?" caption={`Expected calibration error ${fixed(t.mlp.ece, 3)}. Points near the dashed line mean a stated 90% confidence is right about 90% of the time.`}>
                  <Calibration bins={t.calibration_bins} />
                </FigCard>
                {p.training_curves && (
                  <FigCard fig="Fig. 4 · training" title="Loss per epoch" caption="Training vs validation loss of the served model. Early stopping restored the best epoch.">
                    <TrainingCurves history={p.training_curves} metric="loss" />
                  </FigCard>
                )}
              </div>
              {p.validation_experiments && (
                <FigCard fig="Fig. 5 · experiments" title="Validation macro-F1 of every model tried">
                  <ul className="space-y-2 text-[13px]">
                    {[...p.validation_experiments].sort((a, c) => c.val_macro_f1_mean - a.val_macro_f1_mean).map((e) => (
                      <li key={e.kind + e.experiment} className="grid grid-cols-[180px_1fr_70px] items-center gap-3">
                        <span className={e.kind === 'mlp' ? '' : 'text-muted'}>{e.experiment}</span>
                        <div className="h-2 bg-tint"><div className={`h-2 ${e.kind === 'mlp' ? 'bg-forest' : 'bg-sage-soft'}`} style={{ width: `${e.val_macro_f1_mean * 100}%` }} /></div>
                        <span className="num text-right">{fixed(e.val_macro_f1_mean)}</span>
                      </li>
                    ))}
                  </ul>
                </FigCard>
              )}
              <p className="text-[12px] text-faint">{p.note}</p>
            </div>
          )
        }}
      </QueryState>
    </div>
  )
}
