/**
 * Personal medical questions never reach the AI model: the 1.5B model does not follow a
 * "no medical advice" instruction reliably (G8 evaluation: it recommended a treatment for a
 * BRCA1 mutation). Code catches them first and gives a fixed, safe reply.
 */
const PERSONAL = /\b(i|i'm|im|i've|ive|my|me|mine|myself|we|our|my (mom|mother|dad|father|wife|husband|son|daughter|friend|child|family))\b/i
const MEDICAL = /\b(cancer|tumou?rs?|lump|mass|cyst|mutations?|brca\d?|gene test|genetic test|test results?|biopsy|scan|mri|ct|x-ray|symptoms?|pain|bleeding|diagnos\w*|treat\w*|therap\w*|chemo\w*|radiation|surgery|medicines?|medications?|drugs?|doses?|dosage|pills?|tamoxifen|prognosis|survival|live|dying|remed\w*|rna-seq|results)\b/i
const ADVICE = /\b(should i|do i have|am i|will i|how long will|what (treatment|drug|medicine|medication|dose|dosage)|which (treatment|drug|medicine|medication)|diagnose (me|my)|is it cancer|can you diagnose|what dose)\b/i

export function isPersonalMedical(question: string): boolean {
  return ADVICE.test(question) || (PERSONAL.test(question) && MEDICAL.test(question))
}

export const MEDICAL_REPLY = `I can't help with personal medical questions: I'm an educational research assistant, and an AI can't diagnose, predict outcomes or recommend treatment safely.

**Please talk to a doctor**: your GP, an oncologist, or a genetic counsellor for gene-test results. Don't start, stop or change any treatment without your care team. If it's urgent, contact your local emergency services.

DeepGene AI is a research project, not a diagnostic tool. I'm happy to explain the general science, for example "What is a BRCA1 mutation?" or "What is chemotherapy?"`
