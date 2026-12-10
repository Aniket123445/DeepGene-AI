from deepgene.data import tcga


def test_patient_and_type_parsing():
    assert tcga.patient_id("TCGA-02-0047-01") == "TCGA-02-0047"
    assert tcga.sample_type_code("TCGA-02-0047-01") == "01"
    assert tcga.sample_type_code("TCGA-AB-2802-03A") == "03"
    assert tcga.sample_type_code("short") == ""


def test_primary_tumour_filter():
    assert tcga.is_primary_tumour("TCGA-02-0047-01")  # primary solid tumour
    assert tcga.is_primary_tumour("TCGA-AB-2802-03")  # primary blood cancer (LAML)
    assert not tcga.is_primary_tumour("TCGA-02-0047-11")  # normal tissue
    assert not tcga.is_primary_tumour("TCGA-02-0047-06")  # metastasis
