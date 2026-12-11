import dataset from '../fixtures/dataset_info.json'
import model from '../fixtures/model_info.json'
import performance from '../fixtures/model_performance.json'
import { LIMITATIONS } from '../lib/limitations'
import { titleCase } from '../lib/cancer'

/*
 * DeepGene facts, read from the project's real result files (recorded from the API).
 * Numbers come from those files (one figure, the IG/SHAP agreement, is quoted from docs/evaluation.md).
 * Answers about the project are written by this code, never by the language model,
 * so they cannot contain invented numbers or claims.
 */

const pct = (x: number) => `${(x * 100).toFixed(1)}%`
const n = (x: number) => x.toLocaleString('en-GB')
const t = performance.test_set
const m = t.mlp
const arch = model.architecture.config.model
const counts = Object.entries(dataset.cohort.class_counts_one_per_patient).sort((a, b) => b[1] - a[1])

export type Topic = 'performance' | 'confusions' | 'dataset' | 'architecture' | 'classes' | 'explanations' | 'limitations'

export interface ProjectAnswer {
  text: string
  /** Where the facts came from, shown under the answer. */
  sources: string[]
}

const ANSWERS: Record<Topic, () => ProjectAnswer> = {
  performance: () => ({
    text: [
      `On the **held-out test set** (${n(t.n_test)} tumours the model never saw, evaluated once):`,
      '',
      `- **Accuracy:** ${pct(m.accuracy)}`,
      `- **Balanced accuracy:** ${pct(m.balanced_accuracy)} (average recall per cancer type)`,
      `- **Macro-F1:** ${m.macro_f1.toFixed(3)} (primary metric; treats all ${model.n_classes} types equally)`,
      `- **Macro ROC-AUC:** ${m.macro_roc_auc.toFixed(3)}`,
      `- **Calibration error (ECE):** ${m.ece.toFixed(3)} (lower is better)`,
      '',
      `For comparison, a logistic-regression baseline reached ${pct(t.logistic_regression.accuracy)} accuracy and macro-F1 ${t.logistic_regression.macro_f1.toFixed(3)}. ` +
        `The bootstrap test found the neural network is **not significantly better** (p = ${t.bootstrap_mlp_vs_lr.p_a_not_better.toFixed(3)}).`,
    ].join('\n'),
    sources: ['DeepGene test results (model_performance)'],
  }),

  confusions: () => {
    const worst = Object.entries(t.worst_classes_by_f1).slice(0, 4)
    return {
      text: [
        'The **most frequent mistakes** on the test set:',
        '',
        ...t.top_confusions.slice(0, 5).map((c) => `- ${titleCase(c.true)} → predicted as ${titleCase(c.predicted)}: **${c.count}** tumours`),
        '',
        'The **weakest cancer types** by F1 score:',
        '',
        ...worst.map(([k, v]) => `- ${titleCase(k)}: F1 ${v['f1-score'].toFixed(2)} (${v.support} test tumours)`),
        '',
        `${t.classes_with_perfect_f1} of ${model.n_classes} types were classified perfectly. The full grid is on the Performance page.`,
      ].join('\n'),
      sources: ['DeepGene test results (confusion matrix)'],
    }
  },

  dataset: () => ({
    text: [
      `DeepGene uses **${dataset.source}**.`,
      '',
      `- **Tumours used:** ${n(dataset.cohort.n_samples)} (one primary tumour per patient, from ${n(dataset.raw.n_samples)} raw samples)`,
      `- **Cancer types:** ${dataset.cohort.n_classes}`,
      `- **Genes measured:** ${n(dataset.raw.n_genes)}; the model uses ${n(model.n_model_genes)} selected genes`,
      `- **Split:** ${n(dataset.split_sizes.train)} train / ${n(dataset.split_sizes.val)} validation / ${n(dataset.split_sizes.test)} test (stratified by cancer type)`,
      `- **Imbalance:** largest type ${titleCase(counts[0][0])} (${n(counts[0][1])}) vs smallest ${titleCase(counts.at(-1)![0])} (${n(counts.at(-1)![1])}), a ${dataset.cohort.imbalance_ratio_max_over_min.toFixed(1)}× ratio`,
      `- **Missing values:** ${pct(dataset.missing_values.total_nan_fraction)} of all values`,
    ].join('\n'),
    sources: ['DeepGene dataset card (dataset_info)'],
  }),

  architecture: () => ({
    text: [
      `DeepGene's model is a **multilayer perceptron** (${model.framework}).`,
      '',
      `- **Input:** ${n(model.n_model_genes)} genes, after ${model.preprocessing.map((p) => p.split(': ')[1]).join(' → ')}`,
      `- **Hidden layers:** ${arch.hidden_units.join(' → ')} neurons, with dropout ${arch.dropout.join(' / ')} and L2 ${arch.l2}`,
      `- **Output:** softmax over ${model.n_classes} cancer types`,
      `- **Trainable parameters:** ${n(model.trainable_parameters)}`,
      `- **Learning rate:** ${arch.learning_rate} (chosen experiment "${model.architecture.experiment}", seed ${model.architecture.seed})`,
    ].join('\n'),
    sources: ['DeepGene model card (model_info)'],
  }),

  classes: () => ({
    text: [
      `DeepGene recognises **${model.n_classes} cancer types** (tumours per type in brackets):`,
      '',
      ...counts.map(([k, v]) => `- ${titleCase(k)} (${n(v)})`),
    ].join('\n'),
    sources: ['DeepGene dataset card (dataset_info)'],
  }),

  explanations: () => ({
    text: [
      'DeepGene explains each prediction with **Integrated Gradients (IG)**.',
      '',
      '- It compares the tumour with a baseline: an average training tumour (every standardised gene = 0).',
      '- It measures how much each gene moved the predicted probability along the way from baseline to tumour.',
      '- Positive values **support** the predicted type; negative values **oppose** it.',
      '- In evaluation, IG was cross-checked with SHAP (GradientExplainer) and permutation importance; IG and SHAP agreed on 80 of their top-100 genes.',
      '',
      'Important: a high attribution means the **model relied on** that gene. It does **not** show that the gene causes the cancer. ' +
        'To see the top genes for a specific tumour, classify it on the Classify page and open its explanation.',
    ].join('\n'),
    sources: ['DeepGene methodology', 'DeepGene evaluation report (explainability)'],
  }),

  limitations: () => ({
    text: ['DeepGene\'s **documented limitations**:', '', ...LIMITATIONS.map((l) => `- ${l}`)].join('\n'),
    sources: ['DeepGene methodology (limitations)'],
  }),
}

export function projectAnswer(topics: Topic[]): ProjectAnswer {
  const parts = topics.map((topic) => ANSWERS[topic]())
  return { text: parts.map((p) => p.text).join('\n\n'), sources: [...new Set(parts.flatMap((p) => p.sources))] }
}

/** Compact facts for the language model, so it can stay consistent if a science answer touches DeepGene. */
export function projectSummary(): string {
  return `DeepGene AI classifies ${model.n_classes} cancer types from the expression of ${n(model.n_model_genes)} genes in TCGA tumours, using a multilayer perceptron. Test accuracy ${pct(m.accuracy)}, macro-F1 ${m.macro_f1.toFixed(3)}. Explanations use Integrated Gradients.`
}
