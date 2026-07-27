"""The one MiniLM encoder, shared by intent classification and search.

Frozen — never fine-tuned in v1. The search index was built with these exact
weights, so changing the model means rebuilding the index.
"""
from functools import lru_cache

import numpy as np
from sentence_transformers import SentenceTransformer

MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"
DIM = 384


@lru_cache(maxsize=1)
def load_encoder() -> SentenceTransformer:
    return SentenceTransformer(MODEL_NAME)


def embed(encoder: SentenceTransformer, text: str) -> np.ndarray:
    """One sentence -> normalized (384,) float32."""
    vec = encoder.encode(
        [text], convert_to_numpy=True, normalize_embeddings=True
    )[0]
    return vec.astype(np.float32)
