"""Offline: fetch the UW course catalog, embed it, write the search index.

Run once per term (~3x/year):
    UW_API_KEY=... python -m train.build_index

Writes models/embeddings.npz and models/codes.json.
"""
import json
import os
import pathlib
import sys

import httpx
import numpy as np
from sentence_transformers import SentenceTransformer

BASE = "https://openapi.data.uwaterloo.ca/v3"
MODEL = "sentence-transformers/all-MiniLM-L6-v2"
OUT = pathlib.Path(__file__).resolve().parent.parent / "models"


def is_undergrad(catalog_number: str) -> bool:
    """600-and-up is graduate-only at UW.

    The planner is an undergraduate tool — profiles run 1A through 5B — and
    graduate courses carry no parsed prerequisites, so they pass the client's
    eligibility filter untouched and would surface as recommendations no
    undergrad can take. Excluding them here also stops them crowding search:
    "introduction to statistics" otherwise returns STAT 946 over STAT 231.
    """
    digits = ""
    for ch in catalog_number:
        if ch.isdigit():
            digits += ch
        else:
            break
    if not digits:
        return False
    return int(digits) < 600


def fetch(path: str, key: str):
    res = httpx.get(
        f"{BASE}{path}",
        headers={"X-API-KEY": key, "Accept": "application/json"},
        timeout=120.0,
    )
    res.raise_for_status()
    return res.json()


def main() -> int:
    key = os.environ.get("UW_API_KEY")
    if not key:
        print("UW_API_KEY is not set", file=sys.stderr)
        return 1

    term = fetch("/Terms/current", key)
    term_code = str(term["termCode"])
    term_name = str(term["name"])
    print(f"Term {term_code} ({term_name})")

    raw = fetch(f"/Courses/{term_code}", key)
    print(f"{len(raw)} raw course rows")

    # One row per course code; the API repeats codes across components.
    by_code: dict[str, dict] = {}
    skipped_grad = 0
    for row in raw:
        subject = (row.get("subjectCode") or "").strip().upper()
        catalog = (row.get("catalogNumber") or "").strip().upper()
        if not subject or not catalog:
            continue
        if not is_undergrad(catalog):
            skipped_grad += 1
            continue
        code = f"{subject} {catalog}"
        if code in by_code:
            continue
        # Same fallback order as src/lib/catalog.ts mapCourse().
        description = (
            row.get("description") or row.get("descriptionAbbreviated") or ""
        ).strip()
        by_code[code] = {
            "code": code,
            "subject": subject,
            "title": (row.get("title") or "").strip(),
            "description": description,
        }

    courses = sorted(by_code.values(), key=lambda c: c["code"])
    print(f"{len(courses)} undergraduate courses ({skipped_grad} graduate rows skipped)")

    texts = [f"{c['code']} {c['title']}. {c['description']}" for c in courses]

    print(f"Embedding with {MODEL} (CPU, a few minutes)...")
    encoder = SentenceTransformer(MODEL)
    matrix = encoder.encode(
        texts,
        batch_size=64,
        convert_to_numpy=True,
        normalize_embeddings=True,
        show_progress_bar=True,
    ).astype(np.float32)

    assert matrix.shape == (len(courses), 384), f"unexpected shape {matrix.shape}"

    OUT.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(OUT / "embeddings.npz", matrix=matrix)
    (OUT / "codes.json").write_text(
        json.dumps(
            {
                "termCode": term_code,
                "termName": term_name,
                "codes": [c["code"] for c in courses],
                "subjects": sorted({c["subject"] for c in courses}),
            }
        ),
        encoding="utf-8",
    )
    print(f"Wrote {OUT/'embeddings.npz'} and {OUT/'codes.json'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
