"""Official data sources for DeepGene AI.

TCGA Pan-Cancer (PANCAN) cohort, hosted by UCSC Xena:
https://xenabrowser.net/datapages/?cohort=TCGA%20Pan-Cancer%20(PANCAN)

Data are TCGA open-access data. Cite the TCGA Research Network and
Goldman et al., "Visualizing and interpreting cancer genomics data via the
Xena platform", Nature Biotechnology (2020).
"""

from dataclasses import dataclass

XENA_HUB = "https://pancanatlas.xenahubs.net/download"


@dataclass(frozen=True)
class DataSource:
    key: str
    filename: str
    url: str
    description: str


EXPRESSION = DataSource(
    key="expression",
    filename="EB++AdjustPANCAN_IlluminaHiSeq_RNASeqV2.geneExp.xena.gz",
    url=f"{XENA_HUB}/EB%2B%2BAdjustPANCAN_IlluminaHiSeq_RNASeqV2.geneExp.xena.gz",
    description="Batch-effect-normalised (EB++) PanCan Atlas RNA-Seq gene expression "
    "(genes x samples).",
)

PHENOTYPE = DataSource(
    key="phenotype",
    filename="TCGA_phenotype_denseDataOnlyDownload.tsv.gz",
    url=f"{XENA_HUB}/TCGA_phenotype_denseDataOnlyDownload.tsv.gz",
    description="Sample phenotype table incl. sample type and _primary_disease label.",
)

ALL_SOURCES = (EXPRESSION, PHENOTYPE)
