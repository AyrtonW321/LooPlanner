import pathlib

import numpy as np
import pytest

from app.search import CourseIndex

MODELS = pathlib.Path(__file__).resolve().parent.parent / "models"


@pytest.fixture(scope="module")
def index() -> CourseIndex:
    return CourseIndex.load(MODELS)


def test_index_shapes_agree(index):
    assert index.matrix.shape[0] == len(index.codes)
    assert index.matrix.shape[1] == 384
    assert index.term_code


def test_search_returns_k_sorted_descending(index):
    vec = index.matrix[0]
    hits = index.search(vec, k=10)
    assert len(hits) == 10
    scores = [s for _, s in hits]
    assert scores == sorted(scores, reverse=True)
    # A row searched against itself is its own best match.
    assert hits[0][0] == index.codes[0]


def test_search_caps_k_at_corpus_size(index):
    hits = index.search(index.matrix[0], k=len(index.codes) + 50)
    assert len(hits) == len(index.codes)


def test_load_rejects_shape_mismatch(tmp_path):
    np.savez_compressed(tmp_path / "embeddings.npz", matrix=np.zeros((3, 384), dtype=np.float32))
    (tmp_path / "codes.json").write_text(
        '{"termCode":"1259","termName":"Fall 2025","codes":["CS 135"],"subjects":["CS"]}',
        encoding="utf-8",
    )
    with pytest.raises(RuntimeError, match="shape"):
        CourseIndex.load(tmp_path)


def test_load_rejects_missing_files(tmp_path):
    with pytest.raises(RuntimeError, match="missing"):
        CourseIndex.load(tmp_path)
