import { FigCard } from '../components/FigCard'
import { PageHeader } from '../components/PageHeader'

const STEPS = [
  ['Data', 'TCGA Pan-Cancer RNA-seq (UCSC Xena). Primary tumours only, one sample per patient: 9,875 tumours, 33 types.'],
  ['Split', 'Stratified 70 / 15 / 15 by patient, seed 42. The test set was used exactly once.'],
  ['Preprocessing', 'Fitted on training data only: median imputation → remove constant genes → top 5,000 genes by ANOVA F → standardisation.'],
  ['Model', 'Multilayer perceptron 512 → 256 → 128 with batch normalisation, dropout and L2, softmax over 33 classes. Class weights counter imbalance.'],
  ['Selection', 'Six configurations × three seeds plus four baselines, compared on validation macro-F1.'],
  ['Evaluation', 'Test macro-F1 with bootstrap CIs, paired comparison with logistic regression, calibration (ECE) and ROC-AUC.'],
  ['Explanation', 'Integrated Gradients (completeness checked), cross-checked with SHAP and permutation importance.'],
]

const LIMITS = [
  'Not a diagnostic tool; TCGA is not representative of clinical populations.',
  'Missing values cluster in some cancer types; median imputation may leak batch information.',
  'The network is not significantly better than logistic regression on this task.',
  'Colon and rectum adenocarcinoma are biologically similar and frequently confused.',
  'Attributions show what the model uses, not what causes cancer.',
]

export default function Methodology() {
  return (
    <div>
      <PageHeader eyebrow="/method" title="How it was" emphasis="built and tested." />
      <ol className="space-y-3">
        {STEPS.map(([t, d], i) => (
          <li key={t} className="grid gap-2 border border-line bg-surface p-5 sm:grid-cols-[60px_160px_1fr]">
            <span className="font-mono text-[12px] text-faint">{String(i + 1).padStart(2, '0')}</span>
            <span className="font-display text-lg">{t}</span>
            <span className="text-[14px] leading-relaxed text-muted">{d}</span>
          </li>
        ))}
      </ol>
      <FigCard className="mt-8" fig="Limitations" title="What this project cannot tell you" accent="clay">
        <ul className="list-disc space-y-1.5 pl-5 text-[14px] text-muted">
          {LIMITS.map((l) => <li key={l}>{l}</li>)}
        </ul>
      </FigCard>
    </div>
  )
}
