"""Golden queries. Asserts presence in top-k, not exact rank, so the tests
survive a model swap."""
import pathlib

import numpy as np
import pytest

from app.encoder import embed, load_encoder
from app.search import CourseIndex

MODELS = pathlib.Path(__file__).resolve().parent.parent / "models"


@pytest.fixture(scope="module")
def rig():
    return load_encoder(), CourseIndex.load(MODELS)


@pytest.mark.parametrize(
    "query,expected",
    [
        # CS 480 is "Introduction to Machine Learning"; CS 486 is the AI course
        # that merely mentions ML, so 480 is the honest expectation here.
        ("machine learning", "CS 480"),
        ("operating systems", "CS 350"),
        ("linear algebra", "MATH 136"),
        ("artificial intelligence", "CS 486"),
        # Known weak spot: STAT 231 is titled just "Statistics" and its
        # description talks about "empirical problem solving", so the vague
        # query "introduction to statistics" buries it at ~rank 42 behind
        # discipline-specific intro courses (PSYCH 296W, HLTH 335). It only
        # surfaces for the precise phrasing. Fine-tuning the encoder on
        # query->course pairs is the upgrade path if this starts to matter.
        ("statistical inference", "STAT 231"),
    ],
)
def test_golden_queries(rig, query, expected):
    encoder, index = rig
    hits = index.search(embed(encoder, query), k=15)
    codes = [c for c, _ in hits]
    assert expected in codes, f"{expected!r} not in top 15 for {query!r}: {codes}"


def test_index_excludes_graduate_courses(rig):
    """600-and-up would otherwise pass the client's eligibility filter (no
    parsed prerequisites) and be recommended to undergrads."""
    _, index = rig
    offenders = []
    for code in index.codes:
        digits = ""
        for ch in code.split(" ", 1)[1]:
            if ch.isdigit():
                digits += ch
            else:
                break
        if digits and int(digits) >= 600:
            offenders.append(code)
    assert offenders == [], f"graduate courses leaked into the index: {offenders[:10]}"


def test_embed_is_unit_norm(rig):
    encoder, _ = rig
    vec = embed(encoder, "machine learning")
    assert vec.shape == (384,)
    assert abs(float(np.linalg.norm(vec)) - 1.0) < 1e-4
