/**
 * Cancer types grouped by organ system. 33 distinct colours would be unreadable,
 * so charts colour by organ system (8 muted tones from the DeepGene palette).
 */
export type OrganSystem =
  | 'Digestive'
  | 'Gynaecological'
  | 'Urological'
  | 'Nervous system'
  | 'Thoracic'
  | 'Blood and lymph'
  | 'Endocrine'
  | 'Skin, soft tissue and other'

export const ORGAN_COLOURS: Record<OrganSystem, string> = {
  Digestive: '#1F4A30',
  Gynaecological: '#B5714A',
  Urological: '#6B9471',
  'Nervous system': '#3E6B7A',
  Thoracic: '#8A9A5B',
  'Blood and lymph': '#9C5A6B',
  Endocrine: '#C29A4A',
  'Skin, soft tissue and other': '#7D8A80',
}

const GROUPS: Record<OrganSystem, string[]> = {
  Digestive: [
    'colon adenocarcinoma', 'rectum adenocarcinoma', 'stomach adenocarcinoma',
    'esophageal carcinoma', 'liver hepatocellular carcinoma', 'cholangiocarcinoma',
    'pancreatic adenocarcinoma',
  ],
  Gynaecological: [
    'breast invasive carcinoma', 'ovarian serous cystadenocarcinoma',
    'uterine corpus endometrioid carcinoma', 'uterine carcinosarcoma',
    'cervical & endocervical cancer',
  ],
  Urological: [
    'kidney clear cell carcinoma', 'kidney papillary cell carcinoma', 'kidney chromophobe',
    'bladder urothelial carcinoma', 'prostate adenocarcinoma', 'testicular germ cell tumor',
  ],
  'Nervous system': ['brain lower grade glioma', 'glioblastoma multiforme', 'uveal melanoma'],
  Thoracic: [
    'lung adenocarcinoma', 'lung squamous cell carcinoma', 'mesothelioma', 'thymoma',
    'head & neck squamous cell carcinoma',
  ],
  'Blood and lymph': ['acute myeloid leukemia', 'diffuse large B-cell lymphoma'],
  Endocrine: ['thyroid carcinoma', 'adrenocortical cancer', 'pheochromocytoma & paraganglioma'],
  'Skin, soft tissue and other': ['skin cutaneous melanoma', 'sarcoma'],
}

const LOOKUP = new Map<string, OrganSystem>(
  Object.entries(GROUPS).flatMap(([group, names]) => names.map((n) => [n, group as OrganSystem])),
)

export const organOf = (cancer: string): OrganSystem => LOOKUP.get(cancer) ?? 'Skin, soft tissue and other'
export const colourOf = (cancer: string): string => ORGAN_COLOURS[organOf(cancer)]

/** "lung adenocarcinoma" -> "Lung adenocarcinoma" */
export const titleCase = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

/** Official TCGA study abbreviations (used in papers and on the GDC portal). */
export const TCGA_CODE: Record<string, string> = {
  'acute myeloid leukemia': 'LAML',
  'adrenocortical cancer': 'ACC',
  'bladder urothelial carcinoma': 'BLCA',
  'brain lower grade glioma': 'LGG',
  'breast invasive carcinoma': 'BRCA',
  'cervical & endocervical cancer': 'CESC',
  cholangiocarcinoma: 'CHOL',
  'colon adenocarcinoma': 'COAD',
  'diffuse large B-cell lymphoma': 'DLBC',
  'esophageal carcinoma': 'ESCA',
  'glioblastoma multiforme': 'GBM',
  'head & neck squamous cell carcinoma': 'HNSC',
  'kidney chromophobe': 'KICH',
  'kidney clear cell carcinoma': 'KIRC',
  'kidney papillary cell carcinoma': 'KIRP',
  'liver hepatocellular carcinoma': 'LIHC',
  'lung adenocarcinoma': 'LUAD',
  'lung squamous cell carcinoma': 'LUSC',
  mesothelioma: 'MESO',
  'ovarian serous cystadenocarcinoma': 'OV',
  'pancreatic adenocarcinoma': 'PAAD',
  'pheochromocytoma & paraganglioma': 'PCPG',
  'prostate adenocarcinoma': 'PRAD',
  'rectum adenocarcinoma': 'READ',
  sarcoma: 'SARC',
  'skin cutaneous melanoma': 'SKCM',
  'stomach adenocarcinoma': 'STAD',
  'testicular germ cell tumor': 'TGCT',
  thymoma: 'THYM',
  'thyroid carcinoma': 'THCA',
  'uterine carcinosarcoma': 'UCS',
  'uterine corpus endometrioid carcinoma': 'UCEC',
  'uveal melanoma': 'UVM',
}

export const codeOf = (cancer: string): string => TCGA_CODE[cancer] ?? cancer.slice(0, 4).toUpperCase()

/** Classes ordered by organ system, so related cancers sit next to each other. */
export const ORGAN_ORDER: string[] = Object.values(GROUPS).flat()
