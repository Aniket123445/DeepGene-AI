"""Helpers for TCGA sample barcodes.

A TCGA sample barcode looks like ``TCGA-02-0047-01``:

    TCGA - 02  - 0047    - 01
    project  site  participant  sample type

* The first 12 characters (``TCGA-02-0047``) identify the **patient**.
* Characters 14-15 are the **sample type code**: 01 = primary solid tumour,
  03 = primary blood-derived cancer (used by leukaemia, LAML),
  06 = metastatic, 11 = solid tissue normal, ...

Why it matters: one patient can contribute several samples (tumour + normal,
or a primary + metastasis). If two samples from the same patient land in the
train and test sets, the model can "recognise the patient" instead of the
cancer type -> data leakage.
"""

PRIMARY_TUMOUR_CODES = frozenset({"01", "03"})


def patient_id(barcode: str) -> str:
    """Return the 12-character patient identifier."""
    return barcode[:12]


def sample_type_code(barcode: str) -> str:
    """Return the 2-digit sample type code, or '' if the barcode is too short."""
    return barcode[13:15] if len(barcode) >= 15 else ""


def is_primary_tumour(barcode: str) -> bool:
    return sample_type_code(barcode) in PRIMARY_TUMOUR_CODES
