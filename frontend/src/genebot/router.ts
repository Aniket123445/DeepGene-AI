import type { Topic } from './facts'

/*
 * Decides whether a question is about DeepGene itself (answered exactly from result files)
 * or general science (answered by the language model). Simple keyword rules: easy to read,
 * easy to test, and no extra AI call.
 */

const ABOUT_PROJECT = /\b(deepgene|deep gene|your|you|this (model|project|app|tool|site)|the model|our model|the project|the network|the classifier|it)\b/i

const TOPICS: [Topic, RegExp, { strong: boolean }][] = [
  ['performance', /\baccura|\bperform|how (good|well)|\bf1\b|macro|roc|auc|\bmetrics?\b|\bscores?\b|calibrat|\bece\b|baseline|logistic/i, { strong: false }],
  ['confusions', /confus|mistake|\berrors?\b|wrong|misclassif|worst|weak(est)? (class|type)|hardest|struggle/i, { strong: false }],
  // Phrases that can only mean DeepGene's results, even without "DeepGene" in the question.
  ['confusions', /(cancer types?|cancers|classes|tumou?rs?) (get |are |most )*(confused|misclassified)|most (often )?confused|confusion matrix/i, { strong: true }],
  ['dataset', /\bdata ?set\b|\bdata\b|\btcga\b|xena|pan-?cancer|\bsamples?\b|patients?|how many tumou?rs|\bsplit\b|train(ing)? set|test set|imbalanc|missing values?/i, { strong: false }],
  ['architecture', /architect|\blayers?\b|neurons?|parameters?|\bmlp\b|perceptron|dropout|hyper-?param|learning rate|how (is|was) (it|the model) (built|made|trained)|model (structure|design)/i, { strong: false }],
  ['classes', /which (cancers?|types?|classes)|what (cancers?|cancer types|classes)|cancer types (are|does|can)|supported|categor(y|ies)|list (of )?(the )?(cancers?|classes|types)|how many (cancer )?(types|classes)/i, { strong: true }],
  ['explanations', /integrated gradients?|\bshap\b|attribution|explainab|feature importance|which genes|top genes|why (did|does) (it|the model|deepgene)|how (does|do) (it|you|the model|deepgene) explain/i, { strong: true }],
  ['limitations', /limitation|weakness|drawback|caveat|can i trust|reliab|clinical|diagnos|shortcut|bias/i, { strong: false }],
]

/** Project topics a question asks about; empty means general science. */
export function routeQuestion(question: string, { followUpToProject = false } = {}): Topic[] {
  const q = question.trim()
  // "And the weakest ones?" right after a DeepGene answer is still about DeepGene.
  const about = followUpToProject || ABOUT_PROJECT.test(q)
  const hits = TOPICS.filter(([, re, { strong }]) => re.test(q) && (strong || about)).map(([topic]) => topic)
  // "Which cancer types get confused?" asks about confusions, not for the list of all 33 types.
  if (hits.includes('confusions')) return [...new Set(hits.filter((h) => h !== 'classes'))]
  return [...new Set(hits)]
}
