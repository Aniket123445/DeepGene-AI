/**
 * Types for the DeepGene REST API.
 *
 * Endpoint models (predictions, explanations, model info) mirror the Pydantic
 * schemas in backend/app/schemas/models.py. The report endpoints return free-form
 * JSON built from the results/ files, so their shapes are described here by hand.
 */

export interface Health {
  status: 'ok' | 'degraded'
  model_loaded: boolean
  api_version: string
}

export interface ClassProbability {
  cancer_type: string
  probability: number
}

export interface Prediction {
  predicted_class: string
  confidence: number
  top_predictions: ClassProbability[]
  probabilities: Record<string, number>
  genes_imputed: number
  genes_ignored: number
  warnings: string[]
  disclaimer: string
}

export interface GeneAttribution {
  gene: string
  attribution: number
  direction: 'supports' | 'opposes'
  input_value: number | null
  standardised_value: number
}

export interface Explanation {
  target_class: string
  target_probability: number
  method: string
  baseline: string
  top_genes: GeneAttribution[]
  attribution_sum: number
  interpretation_note: string
  disclaimer: string
}

export interface ModelInfo {
  name: string
  framework: string
  architecture: {
    experiment: string
    seed: number
    config: {
      model: { hidden_units: number[]; dropout: number[]; l2: number; learning_rate: number }
    }
  } | null
  n_input_genes: number
  n_model_genes: number
  n_classes: number
  classes: string[]
  trainable_parameters: number
  preprocessing: string[]
  disclaimer: string
}

export interface GeneList {
  n_genes: number
  genes: string[]
}

export interface ExampleSummary {
  id: string
  true_label: string
}

export interface Example extends ExampleSummary {
  expression: Record<string, number>
}

export interface DatasetInfo {
  source: string
  source_url: string
  raw: {
    n_samples: number
    n_genes: number
    sample_types: Record<string, number>
    [key: string]: unknown
  }
  missing_values: {
    total_nan_fraction: number
    genes_with_any_nan: number
    genes_with_over_10pct_nan: number
    samples_with_any_nan: number
  }
  cohort: {
    n_samples: number
    n_patients: number
    n_classes: number
    class_counts_one_per_patient: Record<string, number>
    imbalance_ratio_max_over_min: number
  }
  split_sizes: Record<'train' | 'val' | 'test', number> | null
  class_counts_by_split: Record<'train' | 'val' | 'test', Record<string, number>> | null
  missingness_by_class: Record<string, number> | null
  top_genes_by_anova_f: Record<string, number> | null
}

export interface ModelMetrics {
  accuracy: number
  balanced_accuracy: number
  macro_f1: number
  weighted_f1: number
  log_loss: number
  macro_roc_auc: number
  ece: number
}

export interface PerClass {
  precision: number
  recall: number
  f1: number
  support: number
}

export interface ExperimentRow {
  kind: 'mlp' | 'baseline'
  experiment: string
  val_macro_f1_mean: number
  val_macro_f1_std: number | null
  val_accuracy_mean: number
  train_accuracy_mean: number
  n_runs: number
  mean_seconds: number
  [key: string]: unknown
}

export interface Performance {
  test_set: {
    n_test: number
    mlp: ModelMetrics
    logistic_regression: ModelMetrics
    bootstrap_mlp_vs_lr: {
      macro_f1: number
      ci_low: number
      ci_high: number
      diff_vs_b: number
      diff_ci_low: number
      diff_ci_high: number
      p_a_not_better: number
    }
    bootstrap_lr: { macro_f1: number; ci_low: number; ci_high: number }
    top_confusions: { true: string; predicted: string; count: number }[]
    calibration_bins: { lo: number; hi: number; n: number; confidence: number; accuracy: number }[]
    classes?: string[]
    confusion_matrix?: number[][]
    per_class?: Record<string, PerClass>
  }
  validation_experiments: ExperimentRow[] | null
  training_curves: Record<string, number[]> | null
  note: string
}

export interface GlobalExplanation {
  summary: {
    top20_ig: Record<string, number>
    top10_permutation: { gene: string; f1_drop_mean: number; f1_drop_std: number }[]
    overlap_top100_ig_vs_logreg: number
    overlap_top100_ig_vs_shap?: number
    nan_gene_enrichment_ig: { top_k: number; base_rate: number; observed_rate_in_top_k: number; enrichment_ratio: number }
    [key: string]: unknown
  }
  per_class_top_genes: Record<string, { gene: string; mean_attribution: number }[]> | null
  caveat: string
}

/** Error body returned by every failing endpoint. */
export interface ApiErrorBody {
  error: { code: string; message: string; details: Record<string, unknown> }
}
