/** The project's documented limitations: shown on the Method page and used by GeneBot. */
export const LIMITATIONS = [
  'Not a diagnostic tool; TCGA is not representative of clinical populations.',
  'Missing values cluster in some cancer types; median imputation may leak batch information.',
  'The network is not significantly better than logistic regression on this task.',
  'Colon and rectum adenocarcinoma are biologically similar and frequently confused.',
  'Attributions show what the model uses, not what causes cancer.',
]
