"""Cosine search over precomputed course embeddings."""
from __future__ import annotations

import json
import pathlib
from dataclasses import dataclass

import numpy as np


@dataclass(frozen=True)
class CourseIndex:
    codes: list[str]
    matrix: np.ndarray  # (N, 384), L2-normalized float32
    term_code: str
    term_name: str
    subjects: frozenset[str]

    @classmethod
    def load(cls, models_dir: pathlib.Path) -> "CourseIndex":
        npz = models_dir / "embeddings.npz"
        meta_path = models_dir / "codes.json"
        if not npz.exists() or not meta_path.exists():
            raise RuntimeError(f"missing index artifacts in {models_dir}")

        matrix = np.load(npz)["matrix"].astype(np.float32)
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        codes = list(meta["codes"])

        if matrix.shape != (len(codes), 384):
            raise RuntimeError(
                f"index shape {matrix.shape} disagrees with {len(codes)} codes"
            )

        return cls(
            codes=codes,
            matrix=matrix,
            term_code=str(meta["termCode"]),
            term_name=str(meta["termName"]),
            subjects=frozenset(meta["subjects"]),
        )

    def search(self, query_vec: np.ndarray, k: int = 25) -> list[tuple[str, float]]:
        """Top-k by cosine similarity. Both sides are unit-norm, so a dot product
        is the cosine.

        ponytail: brute-force over ~7.9k x 384 runs in well under a millisecond;
        add FAISS only if the corpus ever passes ~100k rows.
        """
        scores = self.matrix @ query_vec.astype(np.float32)
        k = min(k, len(self.codes))
        top = np.argpartition(-scores, k - 1)[:k]
        top = top[np.argsort(-scores[top])]
        return [(self.codes[i], float(scores[i])) for i in top]
