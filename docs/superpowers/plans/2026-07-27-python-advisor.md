# Python Advisor Service Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Gemini-backed AI advisor with a self-hosted Python service that classifies intent, extracts course entities, and does semantic course search — while all domain logic stays in the existing TypeScript layer.

**Architecture:** A stateless FastAPI service exposes one endpoint, `POST /understand`, which takes a sentence and returns `{intent, confidence, codes, subject, termHint, candidates, indexTerm}`. No student data crosses the wire. The React client switches on the returned intent, calls the tool functions it already has, ranks results, and renders a templated reply. A single frozen `all-MiniLM-L6-v2` encoder serves both the trained intent head and semantic search.

**Tech Stack:** Python 3.11, FastAPI, uvicorn, PyTorch (CPU), sentence-transformers, numpy, slowapi, pytest · TypeScript, React 19, Vitest · Docker, HuggingFace Spaces

## Global Constraints

- Spec: `docs/superpowers/specs/2026-07-27-python-advisor-design.md`. Read it before starting.
- **No student data may be sent to the Python service.** No grades, no plan, no uid, no email. The request body contains exactly one field: `text`.
- **Never log user text.** Log only `{intent, confidence, latency_ms}`.
- Python 3.11. PyTorch CPU wheels only (`--index-url https://download.pytorch.org/whl/cpu`) — the CUDA wheels are ~2 GB and will not fit a free tier.
- Encoder is `sentence-transformers/all-MiniLM-L6-v2`, embedding dimension **384**, loaded once at startup and shared by intent classification and search. It is frozen — never fine-tuned in v1.
- Confidence threshold is **0.5**. Below it, intent becomes `out_of_scope`.
- The six intents, exact strings: `recommend_courses`, `check_eligibility`, `degree_progress`, `course_info`, `plan_feedback`, `out_of_scope`.
- Input cap: `text` is 1–500 characters. Request body cap 4 KB. Rate limit 30/min/IP.
- CORS allowlist from the `ALLOWED_ORIGINS` env var (comma-separated). Never `*`.
- All existing TypeScript domain logic (`prereqParser.ts`, `requirements.ts`, `record.ts`, `conflicts.ts`, `catalog.ts`, `uwflow.ts`) is authoritative and must **not** be reimplemented in Python.
- Existing repo conventions: tests live beside the module (`foo.ts` / `foo.test.ts`); shared classNames come from `src/lib/ui.ts`; run `npm run build` (which runs `tsc -b`) before considering a client task done.
- Per `CLAUDE.md`: work sequentially, no subagents spawned from within tasks, and run `graphify update .` after code changes.
- v2 (constraint slots + solver) is **out of scope**. Do not build slot heads or a solver.

---

## File Structure

**New Python service** — `advisor-service/`

| File | Responsibility |
|---|---|
| `app/main.py` | FastAPI app, `/understand` + `/health`, validation, CORS, rate limit |
| `app/entities.py` | Regex extraction: course codes, subject, term hint. Pure functions. |
| `app/search.py` | `CourseIndex` — loads `embeddings.npz` + `codes.json`, cosine top-k |
| `app/intent.py` | `IntentHead` module + `classify()` |
| `app/encoder.py` | Loads the shared MiniLM encoder once |
| `train/build_index.py` | Offline: UW API → `embeddings.npz`, `codes.json` |
| `train/train_intent.py` | Offline: `intents.jsonl` → `intent_head.pt` + eval report |
| `data/intents.jsonl` | Labeled training examples |
| `models/` | `intent_head.pt`, `embeddings.npz`, `codes.json` (committed) |
| `tests/` | pytest suite |
| `Dockerfile`, `requirements.txt`, `.dockerignore` | Container |

**Client changes** — `src/lib/advisor/`

| File | Responsibility |
|---|---|
| `service.ts` (new) | `understand()`, `warmUp()`, types. HTTP only. |
| `fallback.ts` (new) | Keyword classifier producing the same `Understanding` shape |
| `routeIntent.ts` (new) | Pure: `Understanding` + context → `AdvisorRequest` |
| `rank.ts` (new) | Pure: candidates + student record → ranked recommendations |
| `templates.ts` (new) | Pure: request result → reply string |
| `tools.ts` (modify) | Keep executors; add candidate-code lookup variant |
| `agent.ts` (delete) | Gemini turn loop |
| `systemPrompt.ts` (delete) | Gemini system instruction |
| `types.ts` (modify) | Keep `ChatMessage`; drop `ToolExecutor` if unused |

---

### Task 1: Service scaffold, health endpoint, Docker

**Files:**
- Create: `advisor-service/requirements.txt`
- Create: `advisor-service/app/__init__.py`
- Create: `advisor-service/app/main.py`
- Create: `advisor-service/Dockerfile`
- Create: `advisor-service/.dockerignore`
- Create: `advisor-service/tests/__init__.py`
- Test: `advisor-service/tests/test_health.py`

**Interfaces:**
- Consumes: nothing
- Produces: FastAPI `app` object in `app.main`; `app.main.STATE` dict with keys `encoder`, `index`, `head` (all `None` until later tasks populate them); `GET /health` returning `{"ready": bool, "indexTerm": str | None}`

- [ ] **Step 1: Write the failing test**

`advisor-service/tests/test_health.py`:
```python
from fastapi.testclient import TestClient
from app.main import app, STATE


def test_health_reports_not_ready_when_models_absent():
    STATE["encoder"] = None
    STATE["index"] = None
    STATE["head"] = None
    client = TestClient(app)
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"ready": False, "indexTerm": None}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd advisor-service && python -m pytest tests/test_health.py -v`
Expected: FAIL with `ModuleNotFoundError: No module named 'app'`

- [ ] **Step 3: Write requirements.txt**

`advisor-service/requirements.txt`:
```
fastapi==0.115.6
uvicorn[standard]==0.34.0
pydantic==2.10.4
numpy==2.2.1
sentence-transformers==3.3.1
slowapi==0.1.9
httpx==0.28.1
pytest==8.3.4
```

Install with CPU-only torch:
```bash
cd advisor-service
python -m venv .venv
.venv/Scripts/activate      # Windows; use source .venv/bin/activate on Linux
pip install torch --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt
```

- [ ] **Step 4: Write minimal implementation**

`advisor-service/app/__init__.py`: (empty file)

`advisor-service/tests/__init__.py`: (empty file)

`advisor-service/app/main.py`:
```python
"""Advisor NLU service. Stateless: no student data, ever."""
from typing import Any

from fastapi import FastAPI

app = FastAPI(title="UW Advisor NLU", version="1.0.0")

# Populated at startup by later tasks. Kept in a dict so tests can reset it.
STATE: dict[str, Any] = {"encoder": None, "index": None, "head": None}


@app.get("/health")
def health() -> dict[str, Any]:
    index = STATE.get("index")
    ready = all(STATE.get(k) is not None for k in ("encoder", "index", "head"))
    return {"ready": ready, "indexTerm": index.term_code if index else None}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `cd advisor-service && python -m pytest tests/test_health.py -v`
Expected: PASS

- [ ] **Step 6: Write the Dockerfile**

`advisor-service/Dockerfile`:
```dockerfile
FROM python:3.11-slim

WORKDIR /app

# CPU-only torch first — the default index pulls ~2 GB of CUDA wheels.
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app/ app/
COPY models/ models/

# Bake the encoder into the image so startup does not depend on the network.
RUN python -c "from sentence_transformers import SentenceTransformer; \
    SentenceTransformer('sentence-transformers/all-MiniLM-L6-v2')"

ENV PORT=7860
EXPOSE 7860
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT}"]
```

`advisor-service/.dockerignore`:
```
.venv
__pycache__
*.pyc
tests/
train/
data/
.pytest_cache
```

- [ ] **Step 7: Commit**

```bash
git add advisor-service/
git commit -m "feat(advisor-service): scaffold FastAPI service with health endpoint"
```

---

### Task 2: Entity extraction

**Files:**
- Create: `advisor-service/app/entities.py`
- Test: `advisor-service/tests/test_entities.py`

**Interfaces:**
- Consumes: nothing
- Produces:
  - `extract_codes(text: str, subjects: frozenset[str]) -> list[str]` — returns normalized `"CS 135"` form, order preserved, deduplicated
  - `extract_subject(text: str, subjects: frozenset[str]) -> str | None` — a bare subject mention with no catalog number
  - `extract_term_hint(text: str) -> str | None` — one of `"next"`, `"current"`, `"fall"`, `"winter"`, `"spring"`, or an academic term like `"1B"`

- [ ] **Step 1: Write the failing test**

`advisor-service/tests/test_entities.py`:
```python
import pytest

from app.entities import extract_codes, extract_subject, extract_term_hint

SUBJECTS = frozenset({"CS", "MATH", "STAT", "AMATH", "CO", "ECE", "PMATH"})


@pytest.mark.parametrize(
    "text,expected",
    [
        ("can I take CS 135?", ["CS 135"]),
        ("can I take cs135?", ["CS 135"]),
        ("what about CS135", ["CS 135"]),
        ("MATH 137/138 next", ["MATH 137", "MATH 138"]),
        ("AMATH 449 and CO 250", ["AMATH 449", "CO 250"]),
        ("tell me about CS 136L", ["CS 136L"]),
        ("CS 135 vs CS 145", ["CS 135", "CS 145"]),
        ("CS 135 and CS 135 again", ["CS 135"]),
        # Negatives — must not produce codes
        ("I got 135 on the midterm", []),
        ("COVID 19 policy", []),
        ("I need 240 units", []),
        ("what should I take", []),
    ],
)
def test_extract_codes(text, expected):
    assert extract_codes(text, SUBJECTS) == expected


@pytest.mark.parametrize(
    "text,expected",
    [
        ("any good STAT courses?", "STAT"),
        ("recommend some cs electives", "CS"),
        ("what about CS 486", None),   # has a code, not a bare subject
        ("recommend electives", None),
    ],
)
def test_extract_subject(text, expected):
    assert extract_subject(text, SUBJECTS) == expected


@pytest.mark.parametrize(
    "text,expected",
    [
        ("what should I take next term", "next"),
        ("courses for the fall", "fall"),
        ("my winter schedule", "winter"),
        ("what about 1B", "1B"),
        ("recommend something", None),
    ],
)
def test_extract_term_hint(text, expected):
    assert extract_term_hint(text) == expected
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd advisor-service && python -m pytest tests/test_entities.py -v`
Expected: FAIL with `ModuleNotFoundError: No module named 'app.entities'`

- [ ] **Step 3: Write minimal implementation**

`advisor-service/app/entities.py`:
```python
"""Deterministic entity extraction. No model — regex is exact here."""
import re

# "CS 135", "cs135", "MATH 137". Catalog numbers are 3 digits + optional letter.
_CODE = re.compile(r"\b([A-Za-z]{2,6})\s*(\d{3}[A-Za-z]?)\b")

# A bare "137/138" continuation after a full code, e.g. "MATH 137/138".
_CONTINUATION = re.compile(r"/\s*(\d{3}[A-Za-z]?)\b")

_TERM_WORDS = {
    "next term": "next",
    "next semester": "next",
    "this term": "current",
    "current term": "current",
    "fall": "fall",
    "winter": "winter",
    "spring": "spring",
}

_ACADEMIC_TERM = re.compile(r"\b([1-5][AB])\b", re.IGNORECASE)


def extract_codes(text: str, subjects: frozenset[str]) -> list[str]:
    """Course codes in normalized 'CS 135' form, deduplicated, order preserved.

    A match only counts when its subject prefix is a real UW subject, which is
    what rejects "COVID 19" and "135 on the midterm".
    """
    out: list[str] = []
    seen: set[str] = set()

    for match in _CODE.finditer(text):
        subject = match.group(1).upper()
        if subject not in subjects:
            continue
        code = f"{subject} {match.group(2).upper()}"
        if code not in seen:
            seen.add(code)
            out.append(code)

        # "MATH 137/138" — trailing numbers inherit the preceding subject.
        tail = text[match.end():]
        offset = 0
        while True:
            cont = _CONTINUATION.match(tail, offset)
            if not cont:
                break
            sibling = f"{subject} {cont.group(1).upper()}"
            if sibling not in seen:
                seen.add(sibling)
                out.append(sibling)
            offset = cont.end()

    return out


def extract_subject(text: str, subjects: frozenset[str]) -> str | None:
    """A bare subject mention, only when no full course code is present."""
    if extract_codes(text, subjects):
        return None
    for word in re.findall(r"\b([A-Za-z]{2,6})\b", text):
        upper = word.upper()
        if upper in subjects:
            return upper
    return None


def extract_term_hint(text: str) -> str | None:
    lowered = text.lower()
    for phrase, hint in _TERM_WORDS.items():
        if phrase in lowered:
            return hint
    match = _ACADEMIC_TERM.search(text)
    if match:
        return match.group(1).upper()
    return None
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd advisor-service && python -m pytest tests/test_entities.py -v`
Expected: PASS, 21 tests

- [ ] **Step 5: Commit**

```bash
git add advisor-service/app/entities.py advisor-service/tests/test_entities.py
git commit -m "feat(advisor-service): regex entity extraction for codes, subjects, terms"
```

---

### Task 3: Build the course index (offline)

**Files:**
- Create: `advisor-service/train/build_index.py`
- Create: `advisor-service/train/__init__.py`
- Create: `advisor-service/models/.gitkeep`
- Modify: `.gitattributes` (mark `.npz` binary)

**Interfaces:**
- Consumes: `UW_API_KEY` env var (the same key as `VITE_UWATERLOO_API_KEY` in `.env`)
- Produces: `advisor-service/models/embeddings.npz` (key `matrix`, shape `(N, 384)`, float32, L2-normalized) and `advisor-service/models/codes.json` (`{"termCode": str, "termName": str, "codes": [str], "subjects": [str]}`)

- [ ] **Step 1: Write the script**

`advisor-service/train/__init__.py`: (empty file)

`advisor-service/train/build_index.py`:
```python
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


def fetch(path: str, key: str) -> list[dict]:
    res = httpx.get(
        f"{BASE}{path}",
        headers={"X-API-KEY": key, "Accept": "application/json"},
        timeout=60.0,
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
    for row in raw:
        subject = (row.get("subjectCode") or "").strip().upper()
        catalog = (row.get("catalogNumber") or "").strip().upper()
        if not subject or not catalog:
            continue
        code = f"{subject} {catalog}"
        if code in by_code:
            continue
        by_code[code] = {
            "code": code,
            "subject": subject,
            "title": (row.get("title") or "").strip(),
            "description": (row.get("description") or "").strip(),
        }

    courses = sorted(by_code.values(), key=lambda c: c["code"])
    print(f"{len(courses)} unique courses")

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
```

- [ ] **Step 2: Run it against the real API**

```bash
cd advisor-service
UW_API_KEY=$(grep VITE_UWATERLOO_API_KEY ../.env | cut -d= -f2) python -m train.build_index
```
Expected: prints a term code, a course count in the low thousands, and writes both files. Takes a few minutes on CPU.

- [ ] **Step 3: Verify the artifacts**

```bash
cd advisor-service && python -c "
import json, numpy as np
m = np.load('models/embeddings.npz')['matrix']
c = json.load(open('models/codes.json'))
print(m.shape, m.dtype, len(c['codes']), len(c['subjects']), c['termCode'])
assert m.shape[0] == len(c['codes'])
assert m.shape[1] == 384
assert abs(float(np.linalg.norm(m[0])) - 1.0) < 1e-4
print('ok')
"
```
Expected: shape matches code count, dimension 384, first row is unit-norm, prints `ok`

- [ ] **Step 4: Mark npz as binary in git**

Append to `.gitattributes`:
```
*.npz binary
*.pt binary
```

- [ ] **Step 5: Commit**

```bash
git add advisor-service/train/ advisor-service/models/ .gitattributes
git commit -m "feat(advisor-service): offline course index builder + embeddings artifact"
```

---

### Task 4: Semantic search

**Files:**
- Create: `advisor-service/app/search.py`
- Test: `advisor-service/tests/test_search.py`

**Interfaces:**
- Consumes: `models/embeddings.npz`, `models/codes.json` from Task 3
- Produces:
  - `CourseIndex` with attributes `codes: list[str]`, `matrix: np.ndarray`, `term_code: str`, `term_name: str`, `subjects: frozenset[str]`
  - `CourseIndex.load(models_dir: pathlib.Path) -> CourseIndex` — raises `RuntimeError` on missing files or shape mismatch
  - `CourseIndex.search(self, query_vec: np.ndarray, k: int = 25) -> list[tuple[str, float]]`

- [ ] **Step 1: Write the failing test**

`advisor-service/tests/test_search.py`:
```python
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd advisor-service && python -m pytest tests/test_search.py -v`
Expected: FAIL with `ModuleNotFoundError: No module named 'app.search'`

- [ ] **Step 3: Write minimal implementation**

`advisor-service/app/search.py`:
```python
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

        ponytail: brute-force over ~2k x 384 is microseconds; add FAISS only if
        the corpus ever passes ~100k rows.
        """
        scores = self.matrix @ query_vec.astype(np.float32)
        k = min(k, len(self.codes))
        top = np.argpartition(-scores, k - 1)[:k]
        top = top[np.argsort(-scores[top])]
        return [(self.codes[i], float(scores[i])) for i in top]
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd advisor-service && python -m pytest tests/test_search.py -v`
Expected: PASS, 4 tests

- [ ] **Step 5: Commit**

```bash
git add advisor-service/app/search.py advisor-service/tests/test_search.py
git commit -m "feat(advisor-service): cosine semantic search over course index"
```

---

### Task 5: Shared encoder + golden search quality test

**Files:**
- Create: `advisor-service/app/encoder.py`
- Test: `advisor-service/tests/test_search_quality.py`

**Interfaces:**
- Consumes: `CourseIndex` from Task 4
- Produces: `load_encoder() -> SentenceTransformer` and `embed(encoder, text: str) -> np.ndarray` returning a normalized `(384,)` float32 vector

- [ ] **Step 1: Write the failing test**

`advisor-service/tests/test_search_quality.py`:
```python
"""Golden queries. Asserts presence in top-k, not exact rank, so the tests
survive a model swap."""
import pathlib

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
        ("machine learning", "CS 486"),
        ("operating systems", "CS 350"),
        ("introduction to statistics", "STAT 231"),
        ("linear algebra", "MATH 136"),
    ],
)
def test_golden_queries(rig, query, expected):
    encoder, index = rig
    hits = index.search(embed(encoder, query), k=15)
    codes = [c for c, _ in hits]
    assert expected in codes, f"{expected!r} not in top 15 for {query!r}: {codes}"


def test_embed_is_unit_norm(rig):
    import numpy as np

    encoder, _ = rig
    vec = embed(encoder, "machine learning")
    assert vec.shape == (384,)
    assert abs(float(np.linalg.norm(vec)) - 1.0) < 1e-4
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd advisor-service && python -m pytest tests/test_search_quality.py -v`
Expected: FAIL with `ModuleNotFoundError: No module named 'app.encoder'`

- [ ] **Step 3: Write minimal implementation**

`advisor-service/app/encoder.py`:
```python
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd advisor-service && python -m pytest tests/test_search_quality.py -v`
Expected: PASS, 5 tests

If a golden query fails, first confirm the course exists in the current term's index (`grep` it in `models/codes.json`). If it does not, replace that pair with a course that does — do not weaken the assertion.

- [ ] **Step 5: Commit**

```bash
git add advisor-service/app/encoder.py advisor-service/tests/test_search_quality.py
git commit -m "feat(advisor-service): shared MiniLM encoder + golden search tests"
```

---

### Task 6: Intent training data

**Files:**
- Create: `advisor-service/data/intents.jsonl`
- Test: `advisor-service/tests/test_dataset.py`

**Interfaces:**
- Consumes: nothing
- Produces: `data/intents.jsonl`, one JSON object per line: `{"text": str, "intent": str}`

This is the task that determines classifier quality. It is hand-writing, not coding.

- [ ] **Step 1: Write the failing test**

`advisor-service/tests/test_dataset.py`:
```python
import json
import pathlib
from collections import Counter

DATA = pathlib.Path(__file__).resolve().parent.parent / "data" / "intents.jsonl"

INTENTS = {
    "recommend_courses",
    "check_eligibility",
    "degree_progress",
    "course_info",
    "plan_feedback",
    "out_of_scope",
}


def load_rows() -> list[dict]:
    return [
        json.loads(line)
        for line in DATA.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]


def test_every_row_is_well_formed():
    for row in load_rows():
        assert set(row) == {"text", "intent"}, row
        assert isinstance(row["text"], str) and row["text"].strip()
        assert row["intent"] in INTENTS, row


def test_each_intent_has_at_least_forty_examples():
    counts = Counter(r["intent"] for r in load_rows())
    for intent in INTENTS:
        assert counts[intent] >= 40, f"{intent} has only {counts[intent]}"


def test_no_duplicate_texts():
    texts = [r["text"].strip().lower() for r in load_rows()]
    assert len(texts) == len(set(texts))
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd advisor-service && python -m pytest tests/test_dataset.py -v`
Expected: FAIL with `FileNotFoundError`

- [ ] **Step 3: Write the dataset**

Create `advisor-service/data/intents.jsonl` with **at least 40 examples per intent** (240 lines minimum). Below are the first five of each as a style guide — continue in the same spirit, varying phrasing, length, politeness, typos, and slang. Real students write tersely and imperfectly; the data must reflect that.

```jsonl
{"text": "what should I take next term", "intent": "recommend_courses"}
{"text": "suggest some machine learning electives", "intent": "recommend_courses"}
{"text": "any good stats courses for 3A?", "intent": "recommend_courses"}
{"text": "i want something related to finance", "intent": "recommend_courses"}
{"text": "recommend electives pls", "intent": "recommend_courses"}
{"text": "can I take CS 480?", "intent": "check_eligibility"}
{"text": "do I meet the prereqs for AMATH 449", "intent": "check_eligibility"}
{"text": "am I allowed to register for STAT 341", "intent": "check_eligibility"}
{"text": "is CS 341 open to me yet", "intent": "check_eligibility"}
{"text": "what do i need before MATH 239", "intent": "check_eligibility"}
{"text": "am I on track to graduate", "intent": "degree_progress"}
{"text": "how many units do I still need", "intent": "degree_progress"}
{"text": "what requirements am I missing", "intent": "degree_progress"}
{"text": "will i graduate on time", "intent": "degree_progress"}
{"text": "how much of my degree is done", "intent": "degree_progress"}
{"text": "what is CS 486 about", "intent": "course_info"}
{"text": "is STAT 231 hard", "intent": "course_info"}
{"text": "CS 486 vs CS 480", "intent": "course_info"}
{"text": "tell me about MATH 239", "intent": "course_info"}
{"text": "what's the workload like for CO 250", "intent": "course_info"}
{"text": "does my fall term look reasonable", "intent": "plan_feedback"}
{"text": "is my schedule too heavy", "intent": "plan_feedback"}
{"text": "any conflicts in my timetable", "intent": "plan_feedback"}
{"text": "review my current plan", "intent": "plan_feedback"}
{"text": "is 6 courses too many for 2B", "intent": "plan_feedback"}
{"text": "what's the weather today", "intent": "out_of_scope"}
{"text": "who won the game last night", "intent": "out_of_scope"}
{"text": "write me a poem", "intent": "out_of_scope"}
{"text": "how do I get to DC from MC", "intent": "out_of_scope"}
{"text": "can you do my assignment for me", "intent": "out_of_scope"}
```

Guidance for the remaining ~210 rows:
- `out_of_scope` deserves the most variety — it is the class with the strictest recall bar (0.90). Include near-misses that sound academic but the tools cannot answer: "who teaches CS 136 next term", "when is the drop deadline", "how do I appeal a grade", "what's the tuition for co-op".
- Include misspellings and lowercase throughout ("machien learning", "prereqs", "co op").
- Vary length: some three-word fragments, some two-sentence questions.
- Do not include any real student's personal information.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd advisor-service && python -m pytest tests/test_dataset.py -v`
Expected: PASS, 3 tests

- [ ] **Step 5: Commit**

```bash
git add advisor-service/data/intents.jsonl advisor-service/tests/test_dataset.py
git commit -m "feat(advisor-service): intent training dataset, 40+ examples per class"
```

---

### Task 7: Train the intent head

**Files:**
- Create: `advisor-service/train/train_intent.py`
- Create: `advisor-service/models/intent_head.pt` (generated)
- Create: `advisor-service/models/intent_eval.json` (generated)

**Interfaces:**
- Consumes: `data/intents.jsonl` (Task 6), `load_encoder`/`embed` (Task 5)
- Produces: `models/intent_head.pt` — a `state_dict` for `nn.Linear(384, 6)` — and `models/intent_eval.json` with `{"macro_f1": float, "per_class": {intent: {"precision": float, "recall": float, "support": int}}}`

- [ ] **Step 1: Write the training script**

`advisor-service/train/train_intent.py`:
```python
"""Offline: train the intent head on frozen MiniLM embeddings.

    python -m train.train_intent

Writes models/intent_head.pt and models/intent_eval.json. The encoder stays
frozen — only the 384x6 linear head is learned, which is the right choice at
~240 examples.
"""
import json
import pathlib
import random

import numpy as np
import torch
import torch.nn as nn

from app.encoder import DIM, load_encoder
from app.intent import INTENTS

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "intents.jsonl"
OUT = ROOT / "models"
SEED = 20260727
EPOCHS = 300
LR = 0.01


def stratified_split(rows: list[dict], frac: float = 0.2):
    by_intent: dict[str, list[dict]] = {}
    for row in rows:
        by_intent.setdefault(row["intent"], []).append(row)
    train, test = [], []
    rng = random.Random(SEED)
    for intent, group in by_intent.items():
        shuffled = group[:]
        rng.shuffle(shuffled)
        cut = max(1, int(len(shuffled) * frac))
        test.extend(shuffled[:cut])
        train.extend(shuffled[cut:])
    rng.shuffle(train)
    return train, test


def encode_rows(encoder, rows: list[dict]):
    vectors = encoder.encode(
        [r["text"] for r in rows],
        convert_to_numpy=True,
        normalize_embeddings=True,
        batch_size=64,
    ).astype(np.float32)
    labels = np.array([INTENTS.index(r["intent"]) for r in rows], dtype=np.int64)
    return torch.from_numpy(vectors), torch.from_numpy(labels)


def evaluate(logits: torch.Tensor, y: torch.Tensor) -> dict:
    pred = logits.argmax(dim=1)
    per_class, f1s = {}, []
    for i, intent in enumerate(INTENTS):
        tp = int(((pred == i) & (y == i)).sum())
        fp = int(((pred == i) & (y != i)).sum())
        fn = int(((pred != i) & (y == i)).sum())
        precision = tp / (tp + fp) if tp + fp else 0.0
        recall = tp / (tp + fn) if tp + fn else 0.0
        f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
        f1s.append(f1)
        per_class[intent] = {
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "support": int((y == i).sum()),
        }
    return {"macro_f1": round(sum(f1s) / len(f1s), 4), "per_class": per_class}


def main() -> int:
    torch.manual_seed(SEED)
    rows = [
        json.loads(line)
        for line in DATA.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    train_rows, test_rows = stratified_split(rows)
    print(f"{len(train_rows)} train / {len(test_rows)} test")

    encoder = load_encoder()
    x_train, y_train = encode_rows(encoder, train_rows)
    x_test, y_test = encode_rows(encoder, test_rows)

    head = nn.Linear(DIM, len(INTENTS))
    optimizer = torch.optim.AdamW(head.parameters(), lr=LR, weight_decay=0.01)
    loss_fn = nn.CrossEntropyLoss()

    for epoch in range(EPOCHS):
        head.train()
        optimizer.zero_grad()
        loss = loss_fn(head(x_train), y_train)
        loss.backward()
        optimizer.step()
        if (epoch + 1) % 50 == 0:
            print(f"epoch {epoch+1:3d}  loss {loss.item():.4f}")

    head.eval()
    with torch.no_grad():
        report = evaluate(head(x_test), y_test)

    print(json.dumps(report, indent=2))

    OUT.mkdir(parents=True, exist_ok=True)
    torch.save(head.state_dict(), OUT / "intent_head.pt")
    (OUT / "intent_eval.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"Wrote {OUT/'intent_head.pt'}")

    oos = report["per_class"]["out_of_scope"]["recall"]
    if report["macro_f1"] < 0.85 or oos < 0.90:
        print(
            f"WARNING: below release gate (macro_f1={report['macro_f1']}, "
            f"out_of_scope recall={oos}). Add more training examples.",
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```

- [ ] **Step 2: Run the training**

Run: `cd advisor-service && python -m train.train_intent`
Expected: loss decreasing, a printed per-class report, both files written.

This will fail with `ModuleNotFoundError: No module named 'app.intent'` until Task 8 exists. Implement Task 8's `INTENTS` constant first if so — it is a six-line file. Then return here.

- [ ] **Step 3: Check the release gate**

If `macro_f1 < 0.85` or `out_of_scope` recall `< 0.90`, add more examples to `data/intents.jsonl` for the weak classes and retrain. Do not lower the thresholds. Confusion between `recommend_courses` and `course_info` is the most likely problem; the fix is more examples that make the distinction explicit ("tell me about X" vs "find me something like X").

- [ ] **Step 4: Commit**

```bash
git add advisor-service/train/train_intent.py advisor-service/models/intent_head.pt advisor-service/models/intent_eval.json
git commit -m "feat(advisor-service): train intent head on frozen MiniLM embeddings"
```

---

### Task 8: Intent inference

**Files:**
- Create: `advisor-service/app/intent.py`
- Test: `advisor-service/tests/test_intent.py`

**Interfaces:**
- Consumes: `models/intent_head.pt` (Task 7), `DIM` from `app.encoder` (Task 5)
- Produces:
  - `INTENTS: list[str]` — the six intent strings, order fixed, index is the class label
  - `CONFIDENCE_THRESHOLD: float = 0.5`
  - `load_head(models_dir: pathlib.Path) -> torch.nn.Linear` — raises `RuntimeError` if missing
  - `classify(head, vec: np.ndarray) -> tuple[str, float]` — returns `("out_of_scope", conf)` when max softmax is below threshold

- [ ] **Step 1: Write the failing test**

`advisor-service/tests/test_intent.py`:
```python
import pathlib

import numpy as np
import pytest
import torch

from app.encoder import embed, load_encoder
from app.intent import INTENTS, classify, load_head

MODELS = pathlib.Path(__file__).resolve().parent.parent / "models"


def test_intents_are_exactly_the_six_agreed_strings():
    assert INTENTS == [
        "recommend_courses",
        "check_eligibility",
        "degree_progress",
        "course_info",
        "plan_feedback",
        "out_of_scope",
    ]


def test_load_head_rejects_missing_file(tmp_path):
    with pytest.raises(RuntimeError, match="missing"):
        load_head(tmp_path)


def test_low_confidence_becomes_out_of_scope():
    head = torch.nn.Linear(384, 6)
    # Uniform logits -> softmax 1/6 = 0.167, well under the 0.5 threshold.
    with torch.no_grad():
        head.weight.zero_()
        head.bias.zero_()
    intent, confidence = classify(head, np.zeros(384, dtype=np.float32))
    assert intent == "out_of_scope"
    assert confidence < 0.5


@pytest.mark.parametrize(
    "text,expected",
    [
        ("what should I take next term", "recommend_courses"),
        ("can I take CS 480?", "check_eligibility"),
        ("am I on track to graduate", "degree_progress"),
        ("what is CS 486 about", "course_info"),
        ("does my fall term look reasonable", "plan_feedback"),
        ("what's the weather today", "out_of_scope"),
    ],
)
def test_classifies_canonical_examples(text, expected):
    encoder = load_encoder()
    head = load_head(MODELS)
    intent, _ = classify(head, embed(encoder, text))
    assert intent == expected
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd advisor-service && python -m pytest tests/test_intent.py -v`
Expected: FAIL with `ModuleNotFoundError: No module named 'app.intent'`

- [ ] **Step 3: Write minimal implementation**

`advisor-service/app/intent.py`:
```python
"""Intent classification: frozen MiniLM embedding -> linear head -> softmax."""
from __future__ import annotations

import pathlib

import numpy as np
import torch
import torch.nn as nn

from app.encoder import DIM

# Order is the class-label order. Never reorder without retraining.
INTENTS: list[str] = [
    "recommend_courses",
    "check_eligibility",
    "degree_progress",
    "course_info",
    "plan_feedback",
    "out_of_scope",
]

CONFIDENCE_THRESHOLD = 0.5


def load_head(models_dir: pathlib.Path) -> nn.Linear:
    path = models_dir / "intent_head.pt"
    if not path.exists():
        raise RuntimeError(f"missing intent head at {path}")
    head = nn.Linear(DIM, len(INTENTS))
    head.load_state_dict(torch.load(path, map_location="cpu", weights_only=True))
    head.eval()
    return head


def classify(head: nn.Linear, vec: np.ndarray) -> tuple[str, float]:
    """Returns (intent, confidence). Below threshold falls back to out_of_scope,
    which is how the advisor stays honest instead of answering a misread
    question."""
    with torch.no_grad():
        logits = head(torch.from_numpy(vec.astype(np.float32)).unsqueeze(0))
        probs = torch.softmax(logits, dim=1)[0]
    idx = int(probs.argmax())
    confidence = float(probs[idx])
    if confidence < CONFIDENCE_THRESHOLD:
        return "out_of_scope", confidence
    return INTENTS[idx], confidence
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd advisor-service && python -m pytest tests/test_intent.py -v`
Expected: PASS, 9 tests

- [ ] **Step 5: Commit**

```bash
git add advisor-service/app/intent.py advisor-service/tests/test_intent.py
git commit -m "feat(advisor-service): intent inference with confidence threshold"
```

---

### Task 9: The `/understand` endpoint

**Files:**
- Modify: `advisor-service/app/main.py` (full rewrite of the file from Task 1)
- Test: `advisor-service/tests/test_understand.py`

**Interfaces:**
- Consumes: `entities` (Task 2), `CourseIndex` (Task 4), `encoder` (Task 5), `intent` (Task 8)
- Produces: `POST /understand` accepting `{"text": str}` and returning
  `{intent: str, confidence: float, codes: list[str], subject: str | null, termHint: str | null, candidates: [{code: str, score: float}], indexTerm: str}`

- [ ] **Step 1: Write the failing test**

`advisor-service/tests/test_understand.py`:
```python
from fastapi.testclient import TestClient

from app.main import app, startup_load


def client() -> TestClient:
    startup_load()
    return TestClient(app)


def test_understand_returns_full_contract():
    res = client().post("/understand", json={"text": "suggest machine learning electives"})
    assert res.status_code == 200
    body = res.json()
    assert set(body) == {
        "intent", "confidence", "codes", "subject",
        "termHint", "candidates", "indexTerm",
    }
    assert body["intent"] == "recommend_courses"
    assert 0.0 <= body["confidence"] <= 1.0
    assert len(body["candidates"]) > 0
    assert all(set(c) == {"code", "score"} for c in body["candidates"])
    assert body["indexTerm"]


def test_explicit_codes_are_extracted():
    res = client().post("/understand", json={"text": "can I take CS 341?"})
    body = res.json()
    assert body["intent"] == "check_eligibility"
    assert body["codes"] == ["CS 341"]
    # Eligibility needs entities, not search.
    assert body["candidates"] == []


def test_course_info_without_codes_still_searches():
    res = client().post("/understand", json={"text": "tell me about databases"})
    body = res.json()
    assert len(body["candidates"]) > 0


def test_rejects_text_over_500_chars():
    res = client().post("/understand", json={"text": "x" * 501})
    assert res.status_code == 422


def test_rejects_empty_text():
    res = client().post("/understand", json={"text": ""})
    assert res.status_code == 422


def test_rejects_non_string_text():
    res = client().post("/understand", json={"text": 42})
    assert res.status_code == 422


def test_rejects_missing_field():
    res = client().post("/understand", json={})
    assert res.status_code == 422


def test_health_ready_after_load():
    res = client().get("/health")
    assert res.json()["ready"] is True
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd advisor-service && python -m pytest tests/test_understand.py -v`
Expected: FAIL with `ImportError: cannot import name 'startup_load' from 'app.main'`

- [ ] **Step 3: Write the implementation**

Replace `advisor-service/app/main.py` entirely:
```python
"""Advisor NLU service.

Stateless by design: the request body carries exactly one field, `text`. No
grades, no plan, no uid ever cross this boundary — which is why the endpoint
needs no authentication.
"""
from __future__ import annotations

import logging
import os
import pathlib
import time
from functools import lru_cache
from typing import Any

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from app.encoder import embed, load_encoder
from app.entities import extract_codes, extract_subject, extract_term_hint
from app.intent import classify, load_head
from app.search import CourseIndex

MODELS = pathlib.Path(__file__).resolve().parent.parent / "models"
MAX_BODY_BYTES = 4096
SEARCH_K = 25

# Intents that benefit from semantic candidates. Eligibility, progress, and
# plan feedback are driven by entities and the student's own data instead.
SEARCH_INTENTS = {"recommend_courses", "course_info"}

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("advisor")

limiter = Limiter(key_func=get_remote_address)
app = FastAPI(title="UW Advisor NLU", version="1.0.0")
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        o.strip()
        for o in os.environ.get("ALLOWED_ORIGINS", "http://localhost:5173").split(",")
        if o.strip()
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

STATE: dict[str, Any] = {"encoder": None, "index": None, "head": None}


class UnderstandRequest(BaseModel):
    text: str = Field(min_length=1, max_length=500)


class Candidate(BaseModel):
    code: str
    score: float


class UnderstandResponse(BaseModel):
    intent: str
    confidence: float
    codes: list[str]
    subject: str | None
    termHint: str | None
    candidates: list[Candidate]
    indexTerm: str


@app.middleware("http")
async def cap_body_size(request: Request, call_next):
    length = request.headers.get("content-length")
    if length and int(length) > MAX_BODY_BYTES:
        return JSONResponse({"detail": "request body too large"}, status_code=413)
    return await call_next(request)


def startup_load() -> None:
    """Load models once. Raises on failure rather than serving garbage — an
    unhandled exception here aborts uvicorn startup, which is the intent.

    ponytail: models live in this process, which is correct for one replica.
    If concurrency ever matters, move inference to a worker pool rather than
    loading a second copy per worker.
    """
    if STATE["head"] is not None:
        return
    STATE["encoder"] = load_encoder()
    STATE["index"] = CourseIndex.load(MODELS)
    STATE["head"] = load_head(MODELS)
    log.info("models loaded, index term %s", STATE["index"].term_code)


@app.on_event("startup")
def on_startup() -> None:
    startup_load()


@app.get("/health")
def health() -> dict[str, Any]:
    index = STATE.get("index")
    ready = all(STATE.get(k) is not None for k in ("encoder", "index", "head"))
    return {"ready": ready, "indexTerm": index.term_code if index else None}


@lru_cache(maxsize=512)
def _understand_cached(text: str) -> tuple:
    """Identical text yields an identical answer, so cache the whole pipeline.
    Returns a tuple because lru_cache requires hashable values."""
    encoder, index, head = STATE["encoder"], STATE["index"], STATE["head"]

    codes = tuple(extract_codes(text, index.subjects))
    subject = extract_subject(text, index.subjects)
    term_hint = extract_term_hint(text)

    vec = embed(encoder, text)
    intent, confidence = classify(head, vec)

    candidates: tuple = ()
    if intent in SEARCH_INTENTS and not (intent == "course_info" and codes):
        candidates = tuple(index.search(vec, k=SEARCH_K))

    return intent, confidence, codes, subject, term_hint, candidates


@app.post("/understand", response_model=UnderstandResponse)
@limiter.limit("30/minute")
def understand(request: Request, body: UnderstandRequest) -> UnderstandResponse:
    started = time.perf_counter()
    intent, confidence, codes, subject, term_hint, candidates = _understand_cached(
        body.text.strip()
    )
    elapsed_ms = round((time.perf_counter() - started) * 1000, 1)

    # Never log user text — it is student-authored and may name their program,
    # grades, or personal situation.
    log.info("intent=%s confidence=%.3f latency_ms=%s", intent, confidence, elapsed_ms)

    return UnderstandResponse(
        intent=intent,
        confidence=round(confidence, 4),
        codes=list(codes),
        subject=subject,
        termHint=term_hint,
        candidates=[Candidate(code=c, score=round(s, 4)) for c, s in candidates],
        indexTerm=STATE["index"].term_code,
    )
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd advisor-service && python -m pytest tests/test_understand.py -v`
Expected: PASS, 8 tests

- [ ] **Step 5: Run the whole Python suite**

Run: `cd advisor-service && python -m pytest -v`
Expected: all tests pass

- [ ] **Step 6: Smoke-test the running service**

```bash
cd advisor-service && uvicorn app.main:app --port 8000
```
Then in another shell:
```bash
curl -s -X POST localhost:8000/understand -H "Content-Type: application/json" -d '{"text":"suggest machine learning electives"}'
```
Expected: JSON with `intent: "recommend_courses"` and a populated `candidates` array. Confirm the server log line contains no user text.

- [ ] **Step 7: Commit**

```bash
git add advisor-service/app/main.py advisor-service/tests/test_understand.py
git commit -m "feat(advisor-service): /understand endpoint with validation, CORS, rate limit"
```

---

### Task 10: CI job and HuggingFace Spaces deploy

**Files:**
- Modify: `.github/workflows/ci.yml`
- Create: `advisor-service/README.md`

**Interfaces:**
- Consumes: the full service from Tasks 1–9
- Produces: a public HTTPS URL for the deployed service, to be used as `VITE_ADVISOR_URL` in Task 15

- [ ] **Step 1: Add the CI job**

Add to `.github/workflows/ci.yml`, as a sibling of the existing `build` job (same indentation level, under `jobs:`):
```yaml
  advisor-service:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: advisor-service
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.11"
          cache: pip
      - name: Install CPU-only torch
        run: pip install torch --index-url https://download.pytorch.org/whl/cpu
      - run: pip install -r requirements.txt
      - run: python -m pytest -v
```

Model artifacts are committed, so CI never trains — training stays a local, deliberate act.

- [ ] **Step 2: Push and confirm CI passes**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: run advisor-service pytest suite"
git push
```
Expected: both `build` and `advisor-service` jobs green. If `advisor-service` fails on model download timeouts, the `sentence-transformers` cache step is the cause — add `HF_HUB_DISABLE_TELEMETRY: 1` to the job `env` and retry.

- [ ] **Step 3: Create the Space**

Manual, in a browser at huggingface.co:
1. New Space → SDK **Docker** → hardware **CPU basic (free)** → visibility **Public**
2. Name it `uw-advisor-nlu`
3. In Space Settings → Variables, add `ALLOWED_ORIGINS` with your Firebase domains, comma-separated, e.g. `https://uw-course-planner-b2e70.web.app,https://uw-course-planner-b2e70.firebaseapp.com,http://localhost:5173`

- [ ] **Step 4: Push the service to the Space**

```bash
cd advisor-service
git init -b main .hf-deploy 2>/dev/null || true
git remote add space https://huggingface.co/spaces/<your-username>/uw-advisor-nlu 2>/dev/null || true
git subtree push --prefix advisor-service space main
```

If `git subtree` complains about the working directory, run it from the repo root instead:
```bash
cd .. && git subtree push --prefix advisor-service space main
```

- [ ] **Step 5: Verify the deployment**

```bash
curl -s https://<your-username>-uw-advisor-nlu.hf.space/health
curl -s -X POST https://<your-username>-uw-advisor-nlu.hf.space/understand \
  -H "Content-Type: application/json" -d '{"text":"am I on track to graduate"}'
```
Expected: `{"ready":true,...}` then `{"intent":"degree_progress",...}`. The first call after idle takes 15–30 s — that is the cold start the client warms up around in Task 15.

- [ ] **Step 6: Write the service README**

`advisor-service/README.md`:
```markdown
---
title: UW Advisor NLU
emoji: 🎓
colorFrom: yellow
colorTo: gray
sdk: docker
app_port: 7860
pinned: false
---

# UW Advisor NLU

Intent classification, entity extraction, and semantic course search for the
UW Course Planner. Stateless — no student data is accepted or stored.

## Endpoints

- `GET /health` → `{ready, indexTerm}`
- `POST /understand` `{text}` → `{intent, confidence, codes, subject, termHint, candidates, indexTerm}`

## Local development

```bash
pip install torch --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Rebuilding artifacts

Course index, once per term:
```bash
UW_API_KEY=... python -m train.build_index
```

Intent head, after editing `data/intents.jsonl`:
```bash
python -m train.train_intent
```

Release gate: macro F1 >= 0.85 and `out_of_scope` recall >= 0.90.
Current scores are in `models/intent_eval.json`.
```

The YAML frontmatter is required by HuggingFace Spaces — it will not build without it.

- [ ] **Step 7: Commit**

```bash
git add advisor-service/README.md
git commit -m "docs(advisor-service): Space config and local development notes"
```

---

### Task 11: Client service module

**Files:**
- Create: `src/lib/advisor/service.ts`
- Test: `src/lib/advisor/service.test.ts`
- Modify: `.env` (add `VITE_ADVISOR_URL`)

**Interfaces:**
- Consumes: the deployed URL from Task 10
- Produces:
  - `type AdvisorIntent = "recommend_courses" | "check_eligibility" | "degree_progress" | "course_info" | "plan_feedback" | "out_of_scope"`
  - `type Candidate = { code: string; score: number }`
  - `type Understanding = { intent: AdvisorIntent; confidence: number; codes: string[]; subject: string | null; termHint: string | null; candidates: Candidate[]; indexTerm: string }`
  - `understand(text: string, signal?: AbortSignal): Promise<Understanding>`
  - `warmUp(): Promise<void>`
  - `TIMEOUT_MS = 8000`

- [ ] **Step 1: Write the failing test**

`src/lib/advisor/service.test.ts`:
```ts
import { afterEach, describe, expect, it, vi } from "vitest"
import { understand, warmUp } from "./service"

const OK = {
  intent: "recommend_courses",
  confidence: 0.94,
  codes: [],
  subject: null,
  termHint: "next",
  candidates: [{ code: "CS 486", score: 0.71 }],
  indexTerm: "1259",
}

afterEach(() => vi.unstubAllGlobals())

describe("understand", () => {
  it("returns the parsed contract on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => OK })
    )
    const result = await understand("suggest ML electives")
    expect(result.intent).toBe("recommend_courses")
    expect(result.candidates[0].code).toBe("CS 486")
    expect(result.indexTerm).toBe("1259")
  })

  it("throws on a non-ok response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }))
    await expect(understand("hi")).rejects.toThrow(/500/)
  })

  it("throws when the payload is missing required fields", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ intent: "x" }) })
    )
    await expect(understand("hi")).rejects.toThrow(/malformed/i)
  })

  it("rejects an unknown intent string", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ ...OK, intent: "delete_everything" }),
      })
    )
    await expect(understand("hi")).rejects.toThrow(/malformed/i)
  })

  it("sends only the text field", async () => {
    const spy = vi.fn().mockResolvedValue({ ok: true, json: async () => OK })
    vi.stubGlobal("fetch", spy)
    await understand("suggest ML electives")
    const body = JSON.parse(spy.mock.calls[0][1].body)
    expect(Object.keys(body)).toEqual(["text"])
  })
})

describe("warmUp", () => {
  it("never throws when the service is down", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")))
    await expect(warmUp()).resolves.toBeUndefined()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/advisor/service.test.ts`
Expected: FAIL — cannot resolve `./service`

- [ ] **Step 3: Write minimal implementation**

`src/lib/advisor/service.ts`:
```ts
/**
 * HTTP client for the advisor NLU service.
 *
 * The request carries exactly one field — `text`. No student data ever leaves
 * the browser through this path; grades, plan, and uid stay client-side and are
 * applied by the tool layer after the intent comes back.
 */

export type AdvisorIntent =
  | "recommend_courses"
  | "check_eligibility"
  | "degree_progress"
  | "course_info"
  | "plan_feedback"
  | "out_of_scope"

const INTENTS: readonly AdvisorIntent[] = [
  "recommend_courses",
  "check_eligibility",
  "degree_progress",
  "course_info",
  "plan_feedback",
  "out_of_scope",
]

export type Candidate = { code: string; score: number }

export type Understanding = {
  intent: AdvisorIntent
  confidence: number
  codes: string[]
  subject: string | null
  termHint: string | null
  candidates: Candidate[]
  indexTerm: string
}

export const TIMEOUT_MS = 8000

const BASE = (import.meta.env.VITE_ADVISOR_URL as string | undefined)?.replace(/\/$/, "")

function parse(raw: unknown): Understanding {
  const o = raw as Record<string, unknown>
  const intent = o?.intent
  if (
    typeof intent !== "string" ||
    !INTENTS.includes(intent as AdvisorIntent) ||
    typeof o.confidence !== "number" ||
    !Array.isArray(o.codes) ||
    !Array.isArray(o.candidates) ||
    typeof o.indexTerm !== "string"
  ) {
    throw new Error("Advisor service returned a malformed response.")
  }
  return {
    intent: intent as AdvisorIntent,
    confidence: o.confidence,
    codes: o.codes as string[],
    subject: (o.subject as string | null) ?? null,
    termHint: (o.termHint as string | null) ?? null,
    candidates: o.candidates as Candidate[],
    indexTerm: o.indexTerm,
  }
}

export async function understand(
  text: string,
  signal?: AbortSignal
): Promise<Understanding> {
  if (!BASE) throw new Error("VITE_ADVISOR_URL is not configured.")

  const res = await fetch(`${BASE}/understand`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
    signal,
  })
  if (!res.ok) throw new Error(`Advisor service returned ${res.status}.`)
  return parse(await res.json())
}

/**
 * Fired when the advisor page mounts, not when the user sends. Free-tier
 * containers sleep; users spend a few seconds reading the starter prompts, and
 * the container wakes during that window. Failure is not interesting here.
 */
export async function warmUp(): Promise<void> {
  if (!BASE) return
  try {
    await fetch(`${BASE}/health`)
  } catch {
    // Service asleep or unreachable — the send path handles it.
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/advisor/service.test.ts`
Expected: PASS, 6 tests

- [ ] **Step 5: Add the env var**

Append to `.env` (which is gitignored — never commit it):
```
# Advisor NLU service (see advisor-service/)
VITE_ADVISOR_URL=https://<your-username>-uw-advisor-nlu.hf.space
```

Also add the same key with a placeholder value to `.github/workflows/ci.yml` under the existing `build` job's `env:` block, so the client builds deterministically in CI:
```yaml
      VITE_ADVISOR_URL: https://ci-dummy.invalid
```

- [ ] **Step 6: Commit**

```bash
git add src/lib/advisor/service.ts src/lib/advisor/service.test.ts .github/workflows/ci.yml
git commit -m "feat(advisor): typed HTTP client for the NLU service"
```

---

### Task 12: Keyword fallback

**Files:**
- Create: `src/lib/advisor/fallback.ts`
- Test: `src/lib/advisor/fallback.test.ts`

**Interfaces:**
- Consumes: `Understanding`, `AdvisorIntent` from `service.ts` (Task 11)
- Produces: `fallbackUnderstand(text: string): Understanding` — always returns `candidates: []` and `indexTerm: ""`, and `confidence: 0.4` to mark it as degraded

- [ ] **Step 1: Write the failing test**

`src/lib/advisor/fallback.test.ts`:
```ts
import { describe, expect, it } from "vitest"
import { fallbackUnderstand } from "./fallback"

describe("fallbackUnderstand", () => {
  it("extracts course codes in normalized form", () => {
    expect(fallbackUnderstand("can I take cs341?").codes).toEqual(["CS 341"])
    expect(fallbackUnderstand("CS 486 vs CS 480").codes).toEqual(["CS 486", "CS 480"])
  })

  it("does not treat bare numbers as codes", () => {
    expect(fallbackUnderstand("I got 135 on the midterm").codes).toEqual([])
  })

  it.each([
    ["can I take CS 341", "check_eligibility"],
    ["do I meet the prereqs for MATH 239", "check_eligibility"],
    ["am I on track to graduate", "degree_progress"],
    ["how many units do I need", "degree_progress"],
    ["what is CS 486 about", "course_info"],
    ["what should I take next term", "recommend_courses"],
    ["is my schedule too heavy", "plan_feedback"],
  ] as const)("classifies %s as %s", (text, expected) => {
    expect(fallbackUnderstand(text).intent).toBe(expected)
  })

  it("returns out_of_scope when nothing matches", () => {
    expect(fallbackUnderstand("what's the weather").intent).toBe("out_of_scope")
  })

  it("never returns candidates, and marks itself degraded", () => {
    const u = fallbackUnderstand("what should I take")
    expect(u.candidates).toEqual([])
    expect(u.indexTerm).toBe("")
    expect(u.confidence).toBeLessThan(0.5)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/advisor/fallback.test.ts`
Expected: FAIL — cannot resolve `./fallback`

- [ ] **Step 3: Write minimal implementation**

`src/lib/advisor/fallback.ts`:
```ts
/**
 * Offline fallback for when the NLU service is unreachable or cold.
 *
 * Deliberately dumber than the service: no semantic search, so
 * `recommend_courses` has no candidates to work with. Intents that run on
 * entities alone — eligibility, progress — still work, which is the point:
 * the advisor degrades instead of dying.
 */
import type { AdvisorIntent, Understanding } from "./service"

// A conservative subject list. Unlike the service, there is no catalog here to
// validate against, so this covers the common Math/CS faculty subjects.
const SUBJECTS = new Set([
  "CS", "MATH", "STAT", "AMATH", "PMATH", "CO", "ACTSC", "CFM", "COMM",
  "ECE", "SE", "ECON", "PHYS", "CHEM", "BIOL", "MSCI", "SYDE", "ENGL",
])

const CODE_RE = /\b([A-Za-z]{2,6})\s*(\d{3}[A-Za-z]?)\b/g

const RULES: [AdvisorIntent, RegExp][] = [
  ["check_eligibility", /\b(can i take|prereq|prerequisite|eligible|allowed to|qualify)\b/i],
  ["degree_progress", /\b(on track|graduat|units? (do|left|remain)|requirements? (am i|left)|degree progress)\b/i],
  ["plan_feedback", /\b(my (schedule|plan|term)|too (heavy|many|much)|conflicts?|workload)\b/i],
  ["recommend_courses", /\b(recommend|suggest|what should i take|good courses?|electives?)\b/i],
  ["course_info", /\b(what is|tell me about|about|how hard|vs\.?|compare)\b/i],
]

export function fallbackUnderstand(text: string): Understanding {
  const codes: string[] = []
  const seen = new Set<string>()
  for (const m of text.matchAll(CODE_RE)) {
    const subject = m[1].toUpperCase()
    if (!SUBJECTS.has(subject)) continue
    const code = `${subject} ${m[2].toUpperCase()}`
    if (!seen.has(code)) {
      seen.add(code)
      codes.push(code)
    }
  }

  let intent: AdvisorIntent = "out_of_scope"
  for (const [candidate, pattern] of RULES) {
    if (pattern.test(text)) {
      intent = candidate
      break
    }
  }

  return {
    intent,
    // Below the 0.5 threshold on purpose: callers can tell this came from the
    // degraded path and soften the reply accordingly.
    confidence: 0.4,
    codes,
    subject: null,
    termHint: null,
    candidates: [],
    indexTerm: "",
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/advisor/fallback.test.ts`
Expected: PASS, 12 tests

- [ ] **Step 5: Commit**

```bash
git add src/lib/advisor/fallback.ts src/lib/advisor/fallback.test.ts
git commit -m "feat(advisor): keyword fallback for when the NLU service is down"
```

---

### Task 13: Intent routing

**Files:**
- Create: `src/lib/advisor/routeIntent.ts`
- Test: `src/lib/advisor/routeIntent.test.ts`

**Interfaces:**
- Consumes: `Understanding`, `AdvisorIntent` from `service.ts` (Task 11)
- Produces:
  - `type LastContext = { intent: AdvisorIntent; codes: string[]; candidates: string[] }`
  - `type AdvisorRequest = { kind: "recommend"; candidates: string[]; subject: string | null; termHint: string | null } | { kind: "eligibility"; codes: string[] } | { kind: "progress" } | { kind: "courseInfo"; codes: string[] } | { kind: "planFeedback" } | { kind: "unsure"; degraded: boolean }`
  - `routeIntent(u: Understanding, last: LastContext | null): AdvisorRequest`
  - `nextContext(u: Understanding, request: AdvisorRequest): LastContext | null`

- [ ] **Step 1: Write the failing test**

`src/lib/advisor/routeIntent.test.ts`:
```ts
import { describe, expect, it } from "vitest"
import { nextContext, routeIntent, type LastContext } from "./routeIntent"
import type { Understanding } from "./service"

const base: Understanding = {
  intent: "recommend_courses",
  confidence: 0.9,
  codes: [],
  subject: null,
  termHint: null,
  candidates: [],
  indexTerm: "1259",
}

const u = (over: Partial<Understanding>): Understanding => ({ ...base, ...over })

describe("routeIntent", () => {
  it("routes recommend_courses with candidate codes", () => {
    const r = routeIntent(
      u({ candidates: [{ code: "CS 486", score: 0.7 }], termHint: "next" }),
      null
    )
    expect(r).toEqual({
      kind: "recommend",
      candidates: ["CS 486"],
      subject: null,
      termHint: "next",
    })
  })

  it("routes check_eligibility with its codes", () => {
    const r = routeIntent(u({ intent: "check_eligibility", codes: ["CS 341"] }), null)
    expect(r).toEqual({ kind: "eligibility", codes: ["CS 341"] })
  })

  it("routes degree_progress", () => {
    expect(routeIntent(u({ intent: "degree_progress" }), null)).toEqual({ kind: "progress" })
  })

  it("routes plan_feedback", () => {
    expect(routeIntent(u({ intent: "plan_feedback" }), null)).toEqual({ kind: "planFeedback" })
  })

  it("routes course_info with explicit codes", () => {
    const r = routeIntent(u({ intent: "course_info", codes: ["CS 486", "CS 480"] }), null)
    expect(r).toEqual({ kind: "courseInfo", codes: ["CS 486", "CS 480"] })
  })

  it("resolves a pronoun follow-up against the last context", () => {
    const last: LastContext = {
      intent: "course_info",
      codes: ["CS 486"],
      candidates: [],
    }
    const r = routeIntent(u({ intent: "course_info", codes: [] }), last)
    expect(r).toEqual({ kind: "courseInfo", codes: ["CS 486"] })
  })

  it("uses top candidates for course_info when there is no context and no codes", () => {
    const r = routeIntent(
      u({
        intent: "course_info",
        candidates: [
          { code: "CS 348", score: 0.6 },
          { code: "CS 448", score: 0.5 },
        ],
      }),
      null
    )
    expect(r).toEqual({ kind: "courseInfo", codes: ["CS 348", "CS 448"] })
  })

  it("falls to unsure below the confidence threshold", () => {
    const r = routeIntent(u({ intent: "out_of_scope", confidence: 0.2 }), null)
    expect(r).toEqual({ kind: "unsure", degraded: true })
  })

  it("marks unsure as not degraded when confidence was high", () => {
    const r = routeIntent(u({ intent: "out_of_scope", confidence: 0.88 }), null)
    expect(r).toEqual({ kind: "unsure", degraded: false })
  })

  it("falls to unsure when eligibility has no course code", () => {
    const r = routeIntent(u({ intent: "check_eligibility", codes: [] }), null)
    expect(r.kind).toBe("unsure")
  })
})

describe("nextContext", () => {
  it("remembers codes from a courseInfo answer", () => {
    const request = { kind: "courseInfo", codes: ["CS 486"] } as const
    expect(nextContext(u({ intent: "course_info" }), request)).toEqual({
      intent: "course_info",
      codes: ["CS 486"],
      candidates: [],
    })
  })

  it("returns null for unsure so a bad turn does not poison the next one", () => {
    const request = { kind: "unsure", degraded: true } as const
    expect(nextContext(u({ intent: "out_of_scope" }), request)).toBeNull()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/advisor/routeIntent.test.ts`
Expected: FAIL — cannot resolve `./routeIntent`

- [ ] **Step 3: Write minimal implementation**

`src/lib/advisor/routeIntent.ts`:
```ts
/**
 * Pure routing from an NLU result to the work the client should do.
 *
 * This replaces Gemini's multi-round tool loop: the classifier says in one shot
 * what that loop was discovering iteratively.
 */
import type { AdvisorIntent, Understanding } from "./service"

const CONFIDENCE_THRESHOLD = 0.5
const COURSE_INFO_FALLBACK_COUNT = 2

export type LastContext = {
  intent: AdvisorIntent
  codes: string[]
  candidates: string[]
}

export type AdvisorRequest =
  | { kind: "recommend"; candidates: string[]; subject: string | null; termHint: string | null }
  | { kind: "eligibility"; codes: string[] }
  | { kind: "progress" }
  | { kind: "courseInfo"; codes: string[] }
  | { kind: "planFeedback" }
  | { kind: "unsure"; degraded: boolean }

export function routeIntent(u: Understanding, last: LastContext | null): AdvisorRequest {
  if (u.confidence < CONFIDENCE_THRESHOLD) {
    return { kind: "unsure", degraded: true }
  }

  switch (u.intent) {
    case "recommend_courses":
      return {
        kind: "recommend",
        candidates: u.candidates.map((c) => c.code),
        subject: u.subject,
        termHint: u.termHint,
      }

    case "check_eligibility":
      // No course named and nothing to inherit — asking is better than guessing.
      if (u.codes.length === 0 && !last?.codes.length) {
        return { kind: "unsure", degraded: false }
      }
      return { kind: "eligibility", codes: u.codes.length ? u.codes : last!.codes }

    case "degree_progress":
      return { kind: "progress" }

    case "plan_feedback":
      return { kind: "planFeedback" }

    case "course_info": {
      if (u.codes.length) return { kind: "courseInfo", codes: u.codes }
      // Shallow, two-turn coreference: "what about the other one?" inherits the
      // previous turn's codes. Deeper resolution needs a model — pretending
      // otherwise produces confident wrong answers.
      if (last?.codes.length) return { kind: "courseInfo", codes: last.codes }
      if (u.candidates.length) {
        return {
          kind: "courseInfo",
          codes: u.candidates.slice(0, COURSE_INFO_FALLBACK_COUNT).map((c) => c.code),
        }
      }
      return { kind: "unsure", degraded: false }
    }

    case "out_of_scope":
      return { kind: "unsure", degraded: false }
  }
}

export function nextContext(
  u: Understanding,
  request: AdvisorRequest
): LastContext | null {
  switch (request.kind) {
    case "courseInfo":
      return { intent: u.intent, codes: request.codes, candidates: [] }
    case "eligibility":
      return { intent: u.intent, codes: request.codes, candidates: [] }
    case "recommend":
      return { intent: u.intent, codes: [], candidates: request.candidates }
    default:
      return null
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/advisor/routeIntent.test.ts`
Expected: PASS, 12 tests

- [ ] **Step 5: Commit**

```bash
git add src/lib/advisor/routeIntent.ts src/lib/advisor/routeIntent.test.ts
git commit -m "feat(advisor): pure intent routing with two-turn context"
```

---

### Task 14: Recommendation ranking

**Files:**
- Create: `src/lib/advisor/rank.ts`
- Test: `src/lib/advisor/rank.test.ts`

**Interfaces:**
- Consumes: `PrereqClause`, `PrereqStatus`, `statusForClauses` from `../requirements`; `FlowRating` from `../uwflow`
- Produces:
  - `type RankInput = { candidates: string[]; passed: Set<string>; failed: Set<string>; bestGrades: Map<string, number>; plannedCodes: Set<string>; resolve: (code: string) => PrereqClause[]; requirementCodes: Set<string>; ratings: Map<string, FlowRating | null> }`
  - `type Ranked = { code: string; score: number; reasons: string[] }`
  - `rankRecommendations(input: RankInput, limit?: number): Ranked[]` — default limit 5

- [ ] **Step 1: Write the failing test**

`src/lib/advisor/rank.test.ts`:
```ts
import { describe, expect, it } from "vitest"
import { rankRecommendations, type RankInput } from "./rank"
import type { PrereqClause } from "../requirements"

const noPrereqs = (): PrereqClause[] => []

const base: RankInput = {
  candidates: ["CS 486", "CS 480", "STAT 341"],
  passed: new Set<string>(),
  failed: new Set<string>(),
  bestGrades: new Map<string, number>(),
  plannedCodes: new Set<string>(),
  resolve: noPrereqs,
  requirementCodes: new Set<string>(),
  ratings: new Map(),
}

describe("rankRecommendations", () => {
  it("excludes courses already passed", () => {
    const out = rankRecommendations({ ...base, passed: new Set(["CS 486"]) })
    expect(out.map((r) => r.code)).not.toContain("CS 486")
  })

  it("excludes courses already planned", () => {
    const out = rankRecommendations({ ...base, plannedCodes: new Set(["CS 480"]) })
    expect(out.map((r) => r.code)).not.toContain("CS 480")
  })

  it("excludes courses whose prerequisites are missing", () => {
    const out = rankRecommendations({
      ...base,
      resolve: (code) => (code === "CS 486" ? [[{ code: "CS 341" }]] : []),
    })
    expect(out.map((r) => r.code)).not.toContain("CS 486")
  })

  it("keeps a course whose prereqs are met", () => {
    const out = rankRecommendations({
      ...base,
      passed: new Set(["CS 341"]),
      resolve: (code) => (code === "CS 486" ? [[{ code: "CS 341" }]] : []),
    })
    expect(out.map((r) => r.code)).toContain("CS 486")
  })

  it("ranks a requirement-filling course above one that only matches the topic", () => {
    const out = rankRecommendations({
      ...base,
      candidates: ["CS 486", "STAT 341"],
      requirementCodes: new Set(["STAT 341"]),
    })
    expect(out[0].code).toBe("STAT 341")
  })

  it("preserves search order as a tiebreak", () => {
    const out = rankRecommendations(base)
    expect(out.map((r) => r.code)).toEqual(["CS 486", "CS 480", "STAT 341"])
  })

  it("explains why each course was picked", () => {
    const out = rankRecommendations({
      ...base,
      candidates: ["STAT 341"],
      requirementCodes: new Set(["STAT 341"]),
      ratings: new Map([
        ["STAT 341", { liked: 0.9, easy: 0.5, useful: 0.8, filled: 120, comments: 30 }],
      ]),
    })
    expect(out[0].reasons).toContain("fills a program requirement")
    expect(out[0].reasons.some((r) => r.includes("90%"))).toBe(true)
  })

  it("respects the limit", () => {
    const out = rankRecommendations(
      { ...base, candidates: ["CS 486", "CS 480", "STAT 341", "CS 348"] },
      2
    )
    expect(out).toHaveLength(2)
  })

  it("returns an empty array when nothing is eligible", () => {
    const out = rankRecommendations({
      ...base,
      resolve: () => [[{ code: "MISSING 999" }]],
    })
    expect(out).toEqual([])
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/advisor/rank.test.ts`
Expected: FAIL — cannot resolve `./rank`

- [ ] **Step 3: Write minimal implementation**

`src/lib/advisor/rank.ts`:
```ts
/**
 * Ranking is where the advice actually comes from.
 *
 * The NLU service only says what was asked; this decides what to answer with.
 * Every candidate is hard-filtered against the student's real record before it
 * is scored, so a recommendation can never name a course they cannot take.
 */
import { statusForClauses, type PrereqClause } from "../requirements"
import type { FlowRating } from "../uwflow"

const W_TOPIC = 3
const W_REQUIREMENT = 3
const W_LIKED = 2

export type RankInput = {
  /** Candidate codes in search-relevance order. */
  candidates: string[]
  passed: Set<string>
  failed: Set<string>
  bestGrades: Map<string, number>
  plannedCodes: Set<string>
  resolve: (code: string) => PrereqClause[]
  /** Codes appearing anywhere in the student's program requirements. */
  requirementCodes: Set<string>
  ratings: Map<string, FlowRating | null>
}

export type Ranked = { code: string; score: number; reasons: string[] }

export function rankRecommendations(input: RankInput, limit = 5): Ranked[] {
  const { candidates, passed, plannedCodes, bestGrades, resolve } = input
  const total = candidates.length || 1
  const out: Ranked[] = []

  candidates.forEach((code, i) => {
    // Hard filters.
    if (passed.has(code)) return
    if (plannedCodes.has(code)) return
    const status = statusForClauses(resolve(code), passed, bestGrades)
    if (status === "missing") return

    // Soft scoring. Search rank stands in for topic fit.
    const topic = 1 - i / total
    const fillsRequirement = input.requirementCodes.has(code)
    const rating = input.ratings.get(code) ?? null
    const liked = rating && rating.filled > 0 ? (rating.liked ?? 0) : 0

    const score =
      W_TOPIC * topic + W_REQUIREMENT * (fillsRequirement ? 1 : 0) + W_LIKED * liked

    const reasons: string[] = []
    if (fillsRequirement) reasons.push("fills a program requirement")
    if (rating && rating.filled > 0 && rating.liked !== null) {
      reasons.push(`${Math.round(rating.liked * 100)}% liked it on UW Flow`)
    }
    if (status === "met") reasons.push("you have the prerequisites")
    if (status === "grade") reasons.push("prerequisites need a grade check")

    out.push({ code, score, reasons })
  })

  // Stable sort: ties keep search-relevance order.
  return out.sort((a, b) => b.score - a.score).slice(0, limit)
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/advisor/rank.test.ts`
Expected: PASS, 9 tests

- [ ] **Step 5: Commit**

```bash
git add src/lib/advisor/rank.ts src/lib/advisor/rank.test.ts
git commit -m "feat(advisor): grounded recommendation ranking with reasons"
```

---

### Task 15: Reply templates

**Files:**
- Create: `src/lib/advisor/templates.ts`
- Test: `src/lib/advisor/templates.test.ts`

**Interfaces:**
- Consumes: `Ranked` from `rank.ts` (Task 14); `PrereqStatus` from `../requirements`
- Produces:
  - `renderRecommendations(ranked: Ranked[], titles: Map<string, string>): string`
  - `renderEligibility(rows: { code: string; status: PrereqStatus; prerequisites: string[] }[]): string`
  - `renderProgress(p: { program: string | null; passedUnits: number; totalUnits: number; unmetGroups: string[] }): string`
  - `renderCourseInfo(courses: { code: string; name: string; description: string; rating: { liked: number | null; filled: number } | null }[]): string`
  - `renderPlanFeedback(f: { term: string; courseCount: number; conflicts: string[]; alerts: string[] }): string`
  - `renderUnsure(degraded: boolean): string`
  - `staleIndexNote(indexTerm: string, currentTerm: string): string`

- [ ] **Step 1: Write the failing test**

`src/lib/advisor/templates.test.ts`:
```ts
import { describe, expect, it } from "vitest"
import {
  renderCourseInfo,
  renderEligibility,
  renderPlanFeedback,
  renderProgress,
  renderRecommendations,
  renderUnsure,
  staleIndexNote,
} from "./templates"

describe("renderRecommendations", () => {
  it("lists each course with its title and reasons", () => {
    const out = renderRecommendations(
      [{ code: "STAT 341", score: 5, reasons: ["fills a program requirement"] }],
      new Map([["STAT 341", "Computer Intensive Methods"]])
    )
    expect(out).toContain("STAT 341")
    expect(out).toContain("Computer Intensive Methods")
    expect(out).toContain("fills a program requirement")
  })

  it("says so plainly when nothing is eligible", () => {
    expect(renderRecommendations([], new Map())).toMatch(/couldn't find/i)
  })
})

describe("renderEligibility", () => {
  it("reports a met prerequisite", () => {
    const out = renderEligibility([{ code: "CS 341", status: "met", prerequisites: ["CS 240"] }])
    expect(out).toContain("CS 341")
    expect(out).toMatch(/can take/i)
  })

  it("reports a missing prerequisite and names it", () => {
    const out = renderEligibility([
      { code: "CS 486", status: "missing", prerequisites: ["CS 341 or CS 350"] },
    ])
    expect(out).toMatch(/not yet|missing/i)
    expect(out).toContain("CS 341 or CS 350")
  })

  it("flags the grade-unknown case rather than claiming eligibility", () => {
    const out = renderEligibility([
      { code: "MATH 239", status: "grade", prerequisites: ["MATH 138 (>=60%)"] },
    ])
    expect(out).toMatch(/grade/i)
  })
})

describe("renderProgress", () => {
  it("reports units and unmet groups", () => {
    const out = renderProgress({
      program: "Computational Mathematics",
      passedUnits: 12.5,
      totalUnits: 20,
      unmetGroups: ["Statistics core"],
    })
    expect(out).toContain("12.5")
    expect(out).toContain("20")
    expect(out).toContain("Statistics core")
  })

  it("asks for a program when none is set", () => {
    const out = renderProgress({ program: null, passedUnits: 0, totalUnits: 0, unmetGroups: [] })
    expect(out).toMatch(/program/i)
  })
})

describe("renderCourseInfo", () => {
  it("includes description and rating", () => {
    const out = renderCourseInfo([
      {
        code: "CS 486",
        name: "Intro to AI",
        description: "Search, knowledge representation.",
        rating: { liked: 0.88, filled: 210 },
      },
    ])
    expect(out).toContain("CS 486")
    expect(out).toContain("Search, knowledge representation.")
    expect(out).toContain("88%")
  })

  it("omits the rating line when there are no ratings", () => {
    const out = renderCourseInfo([
      { code: "CS 999", name: "New Course", description: "Brand new.", rating: null },
    ])
    expect(out).not.toMatch(/%/)
  })
})

describe("renderPlanFeedback", () => {
  it("names conflicts and alerts", () => {
    const out = renderPlanFeedback({
      term: "1B",
      courseCount: 6,
      conflicts: ["CS 136 overlaps MATH 138"],
      alerts: ["CS 135 has no grade recorded"],
    })
    expect(out).toContain("CS 136 overlaps MATH 138")
    expect(out).toContain("CS 135 has no grade recorded")
  })

  it("confirms a clean term", () => {
    const out = renderPlanFeedback({ term: "2A", courseCount: 5, conflicts: [], alerts: [] })
    expect(out).toMatch(/no conflicts/i)
  })
})

describe("renderUnsure", () => {
  it("names the capabilities so the user learns the shape of the tool", () => {
    const out = renderUnsure(false)
    expect(out).toMatch(/recommend/i)
    expect(out).toMatch(/prerequisit/i)
    expect(out).toMatch(/progress/i)
  })

  it("mentions limited mode when degraded", () => {
    expect(renderUnsure(true)).toMatch(/limited|offline|reduced/i)
  })
})

describe("staleIndexNote", () => {
  it("warns when the index is older than the current term", () => {
    expect(staleIndexNote("1249", "1259")).toMatch(/previous term|older/i)
  })

  it("stays silent when the index is current", () => {
    expect(staleIndexNote("1259", "1259")).toBe("")
  })

  it("stays silent when either term is unknown", () => {
    expect(staleIndexNote("", "1259")).toBe("")
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/advisor/templates.test.ts`
Expected: FAIL — cannot resolve `./templates`

- [ ] **Step 3: Write minimal implementation**

`src/lib/advisor/templates.ts`:
```ts
/**
 * Reply text lives client-side because this is where the student's data is.
 * Every number in these strings comes from the app's own state, so nothing here
 * can hallucinate a course, a grade, or a requirement.
 */
import type { PrereqStatus } from "../requirements"
import type { Ranked } from "./rank"

export function renderRecommendations(
  ranked: Ranked[],
  titles: Map<string, string>
): string {
  if (ranked.length === 0) {
    return "I couldn't find any courses you're eligible for that match what you asked about. Try widening the topic, or check whether the prerequisites are the blocker."
  }
  const lines = ranked.map((r) => {
    const title = titles.get(r.code) ?? ""
    const reason = r.reasons.length ? ` — ${r.reasons.join(" · ")}` : ""
    return `• ${r.code}${title ? ` ${title}` : ""}${reason}`
  })
  return `Here's what fits best:\n\n${lines.join("\n")}`
}

export function renderEligibility(
  rows: { code: string; status: PrereqStatus; prerequisites: string[] }[]
): string {
  const lines = rows.map((row) => {
    const prereqs = row.prerequisites.length
      ? ` Prerequisites: ${row.prerequisites.join("; ")}.`
      : " It has no listed prerequisites."
    if (row.status === "met") return `You can take ${row.code}.${prereqs}`
    if (row.status === "grade") {
      return `${row.code} needs a grade check — one prerequisite requires a minimum mark that isn't recorded yet.${prereqs}`
    }
    return `Not yet for ${row.code} — you're missing at least one prerequisite.${prereqs}`
  })
  return lines.join("\n\n")
}

export function renderProgress(p: {
  program: string | null
  passedUnits: number
  totalUnits: number
  unmetGroups: string[]
}): string {
  if (!p.program) {
    return "I don't have your program yet — set it on your profile and I can check your progress against its requirements."
  }
  const head = `You've passed ${p.passedUnits} of ${p.totalUnits} units toward ${p.program}.`
  if (p.unmetGroups.length === 0) {
    return `${head}\n\nEvery requirement group I track is satisfied by your passed and planned courses. Confirm graduation-critical details with your official advisor.`
  }
  return `${head}\n\nStill outstanding:\n${p.unmetGroups.map((g) => `• ${g}`).join("\n")}`
}

export function renderCourseInfo(
  courses: {
    code: string
    name: string
    description: string
    rating: { liked: number | null; filled: number } | null
  }[]
): string {
  return courses
    .map((c) => {
      const rating =
        c.rating && c.rating.filled > 0 && c.rating.liked !== null
          ? `\n${Math.round(c.rating.liked * 100)}% liked it across ${c.rating.filled} UW Flow ratings.`
          : ""
      return `${c.code} — ${c.name}\n\n${c.description}${rating}`
    })
    .join("\n\n---\n\n")
}

export function renderPlanFeedback(f: {
  term: string
  courseCount: number
  conflicts: string[]
  alerts: string[]
}): string {
  const parts = [`Your ${f.term} plan has ${f.courseCount} course${f.courseCount === 1 ? "" : "s"}.`]
  parts.push(
    f.conflicts.length
      ? `Scheduling conflicts:\n${f.conflicts.map((c) => `• ${c}`).join("\n")}`
      : "No conflicts in the scheduled sections."
  )
  if (f.alerts.length) {
    parts.push(`Worth a look:\n${f.alerts.map((a) => `• ${a}`).join("\n")}`)
  }
  return parts.join("\n\n")
}

export function renderUnsure(degraded: boolean): string {
  const base =
    "I'm not sure what you're asking. I can help with course recommendations, prerequisites, degree progress, or feedback on your term plan."
  return degraded
    ? `${base}\n\n(I'm running in limited mode right now — the language service is unreachable, so I'm matching on keywords only.)`
    : base
}

export function staleIndexNote(indexTerm: string, currentTerm: string): string {
  if (!indexTerm || !currentTerm) return ""
  if (indexTerm >= currentTerm) return ""
  return "\n\nNote: course data is from a previous term, so a few offerings may have changed."
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/advisor/templates.test.ts`
Expected: PASS, 15 tests

- [ ] **Step 5: Commit**

```bash
git add src/lib/advisor/templates.ts src/lib/advisor/templates.test.ts
git commit -m "feat(advisor): per-intent reply templates grounded in student data"
```

---

### Task 16: Wire the advisor page and delete Gemini

**Files:**
- Create: `src/lib/advisor/useAdvisor.ts`
- Modify: `src/pages/advisor.tsx`
- Modify: `src/lib/advisor/tools.ts:1-60` (add `requirementCodes` + `titles` helpers)
- Modify: `src/lib/advisor/types.ts`
- Modify: `src/lib/firebase.ts:5,20-26`
- Delete: `src/lib/advisor/agent.ts`, `src/lib/advisor/systemPrompt.ts`

`vite.config.ts` needs **no** change: its `manualChunks.firebase` array lists
`firebase/app`, `firebase/auth`, `firebase/firestore`, and `firebase/storage`
only — `firebase/ai` was never named there, so removing it needs no config edit.

**Interfaces:**
- Consumes: everything from Tasks 11–15, plus the existing hooks `useProfileMeta`, `useDegreePlan`, `useAcademicRecord`, `useAlerts`, `usePrereqIndex`, and the functions `getTermInfo`, `listAllCourses`, `getCourseWithSections`, `getRatings`, `getProgramRequirements`, `statusForClauses`, `estimateCredit`
- Produces: `useAdvisor(): { messages: ChatMessage[]; busy: boolean; error: string | null; send: (text: string) => Promise<void>; warm: () => void }`

- [ ] **Step 1: Write the hook**

`src/lib/advisor/useAdvisor.ts`:
```ts
/**
 * The advisor turn loop, without a model.
 *
 * One call to the NLU service tells us what was asked; everything after that
 * runs against the same hooks the UI uses, so answers cannot drift from what
 * the rest of the app shows.
 */
import { useCallback, useRef, useState } from "react"
import { useProfileMeta } from "../profile"
import { useDegreePlan } from "../degreePlan"
import { useAcademicRecord } from "../record"
import { useAlerts } from "../alerts"
import { usePrereqIndex } from "../usePrereq"
import { getCourseWithSections, getTermInfo, listAllCourses } from "../catalog"
import { getRatings } from "../uwflow"
import { estimateCredit, getProgramRequirements, statusForClauses } from "../requirements"
import { errorMessage } from "../errors"
import { understand, warmUp, TIMEOUT_MS, type Understanding } from "./service"
import { fallbackUnderstand } from "./fallback"
import { nextContext, routeIntent, type LastContext } from "./routeIntent"
import { rankRecommendations } from "./rank"
import {
  renderCourseInfo,
  renderEligibility,
  renderPlanFeedback,
  renderProgress,
  renderRecommendations,
  renderUnsure,
  staleIndexNote,
} from "./templates"
import type { ChatMessage } from "./types"

export function useAdvisor() {
  const { meta } = useProfileMeta()
  const { plan } = useDegreePlan()
  const { passedCodes, failedCodes, bestGrades } = useAcademicRecord()
  const { resolve } = usePrereqIndex()
  const alerts = useAlerts()

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const lastContext = useRef<LastContext | null>(null)

  const warm = useCallback(() => {
    void warmUp()
  }, [])

  const answer = useCallback(
    async (u: Understanding): Promise<string> => {
      const request = routeIntent(u, lastContext.current)
      lastContext.current = nextContext(u, request)

      const term = await getTermInfo()
      const stale = staleIndexNote(u.indexTerm, term.termCode)

      const plannedCodes = new Set<string>()
      for (const list of Object.values(plan)) {
        for (const c of list) plannedCodes.add(c.code)
      }

      switch (request.kind) {
        case "recommend": {
          const requirements = getProgramRequirements(meta?.program)
          const requirementCodes = new Set<string>()
          for (const group of requirements?.groups ?? []) {
            if (group.kind !== "choose") {
              for (const c of group.courses) requirementCodes.add(c.code)
            }
          }
          const ratings = await getRatings(request.candidates.slice(0, 25))
          const ranked = rankRecommendations({
            candidates: request.candidates,
            passed: passedCodes,
            failed: failedCodes,
            bestGrades,
            plannedCodes,
            resolve,
            requirementCodes,
            ratings,
          })
          const all = await listAllCourses(term.termCode)
          const titles = new Map(all.map((c) => [c.code, c.name]))
          return renderRecommendations(ranked, titles) + stale
        }

        case "eligibility": {
          const rows = request.codes.map((code) => {
            const clauses = resolve(code)
            return {
              code,
              status: statusForClauses(clauses, passedCodes, bestGrades),
              prerequisites: clauses.map((clause) =>
                clause
                  .map((alt) => alt.code + (alt.minGrade ? ` (>=${alt.minGrade}%)` : ""))
                  .join(" or ")
              ),
            }
          })
          return renderEligibility(rows) + stale
        }

        case "progress": {
          const requirements = getProgramRequirements(meta?.program)
          if (!requirements) {
            return renderProgress({
              program: null,
              passedUnits: 0,
              totalUnits: 0,
              unmetGroups: [],
            })
          }
          const have = new Set(passedCodes)
          for (const list of Object.values(plan)) {
            for (const c of list) if (!failedCodes.has(c.code)) have.add(c.code)
          }
          const unmetGroups: string[] = []
          for (const group of requirements.groups) {
            if (group.kind === "choose") continue
            const satisfied =
              group.kind === "all"
                ? group.courses.every((c) => have.has(c.code))
                : group.courses.some((c) => have.has(c.code))
            if (!satisfied) {
              unmetGroups.push(group.courses.map((c) => c.code).join(group.kind === "all" ? " + " : " or "))
            }
          }
          let passedUnits = 0
          for (const code of passedCodes) passedUnits += estimateCredit(code)
          return (
            renderProgress({
              program: requirements.program,
              passedUnits: Math.round(passedUnits * 10) / 10,
              totalUnits: requirements.totalUnits,
              unmetGroups,
            }) + stale
          )
        }

        case "courseInfo": {
          const ratings = await getRatings(request.codes)
          const courses = []
          for (const code of request.codes.slice(0, 4)) {
            const course = await getCourseWithSections(term.termCode, code)
            if (!course) continue
            const r = ratings.get(code) ?? null
            courses.push({
              code,
              name: course.name,
              description: course.description,
              rating: r ? { liked: r.liked, filled: r.filled } : null,
            })
          }
          if (courses.length === 0) {
            return "I couldn't find that course in this term's catalog."
          }
          return renderCourseInfo(courses) + stale
        }

        case "planFeedback": {
          const currentTerm = meta?.currentTerm ?? ""
          const list = plan[currentTerm] ?? []
          return renderPlanFeedback({
            term: currentTerm || "current",
            courseCount: list.length,
            // ponytail: section-level conflicts need the timetable slice; the
            // alert list already surfaces the cases students hit in practice.
            conflicts: [],
            alerts: alerts.map((a) => a.detail),
          })
        }

        case "unsure":
          return renderUnsure(request.degraded)
      }
    },
    [meta, plan, passedCodes, failedCodes, bestGrades, resolve, alerts]
  )

  const send = useCallback(
    async (text: string) => {
      const question = text.trim()
      if (!question || busy) return
      setError(null)
      setMessages((m) => [...m, { role: "user", text: question }])
      setBusy(true)

      try {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
        let u: Understanding
        try {
          u = await understand(question, controller.signal)
        } catch {
          // Service cold, down, or misconfigured — degrade, do not die.
          u = fallbackUnderstand(question)
        } finally {
          clearTimeout(timer)
        }
        const reply = await answer(u)
        setMessages((m) => [...m, { role: "model", text: reply }])
      } catch (err) {
        setError(errorMessage(err, "The advisor is unavailable right now."))
      } finally {
        setBusy(false)
      }
    },
    [answer, busy]
  )

  return { messages, busy, error, send, warm }
}
```

- [ ] **Step 2: Rewire the advisor page**

In `src/pages/advisor.tsx`, replace the imports and state block. Delete these imports:
```ts
import type { Content } from "firebase/ai"
import { useAdvisorTools } from "../lib/advisor/tools"
import { runAdvisorTurn } from "../lib/advisor/agent"
```
Add:
```ts
import { useAdvisor } from "../lib/advisor/useAdvisor"
```

Replace the component's state and `send` (everything from `const { declarations, execute } = useAdvisorTools()` through the closing brace of `const send = async (text: string) => {...}`) with:
```ts
  const { messages, busy, error, send, warm } = useAdvisor()
  const [input, setInput] = useState("")
  const endRef = useRef<HTMLDivElement | null>(null)

  // Free-tier containers sleep. Wake it while the user reads the starters.
  useEffect(() => {
    warm()
  }, [warm])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, busy])
```

Delete the `SESSION_KEY`, `loadSession`, and the sessionStorage `useEffect` — history lives in the hook now, and there is no `Content[]` to persist. Delete the `const [session] = useState(loadSession)` line. The JSX below is unchanged; `send`, `busy`, `error`, and `messages` keep the same shapes.

In the form's `onSubmit` and the textarea's `onKeyDown`, change `send(input)` to:
```ts
              void send(input)
              setInput("")
```

- [ ] **Step 3: Remove the Gemini dependency**

In `src/lib/firebase.ts`, delete the import line:
```ts
import { getAI, GoogleAIBackend } from "firebase/ai"
```
and the export block at the end:
```ts
export const ai = getAI(app, { backend: new GoogleAIBackend() })
```
(including its comment).

In `src/lib/advisor/types.ts`, delete the `ToolExecutor` type — nothing imports it once `agent.ts` is gone. Keep `ChatMessage`.

Delete the dead files:
```bash
git rm src/lib/advisor/agent.ts src/lib/advisor/systemPrompt.ts src/lib/advisor/tools.ts
```

`tools.ts` goes too: every executor it held is now inlined in `useAdvisor.ts` against the same hooks, and keeping a second copy invites drift.

- [ ] **Step 4: Verify the build and full suite**

```bash
npm run build
```
Expected: `tsc -b` clean, build succeeds. Any error naming `firebase/ai`, `agent`, `systemPrompt`, or `tools` means a leftover import — remove it.

```bash
npm run test
```
Expected: all tests pass, including the pre-existing `src/lib/*.test.ts` suite.

- [ ] **Step 5: Confirm the Firebase chunk shrank**

Compare the `dist/assets/firebase-*.js` size against the pre-change baseline of **360.22 kB / 112.38 kB gzipped**. It should drop noticeably now that `firebase/ai` is gone. If it did not, `firebase/ai` is still reachable from some import — grep for it:
```bash
grep -rn "firebase/ai" src/
```

- [ ] **Step 6: Verify in the browser**

Start the dev server via the Browser pane's `preview_start` (never `npm run dev` in Bash), sign in, and open `/app/advisor`. Check:
- the four starter prompts each produce a grounded reply
- "can I take CS 341?" reports prerequisite status matching what the planner shows
- with `VITE_ADVISOR_URL` pointed at an unreachable host, the advisor still answers eligibility questions and says it is in limited mode
- the browser console has no errors and the network tab shows the request body contains only `text`

- [ ] **Step 7: Update the knowledge graph and commit**

```bash
graphify update .
git add -A
git commit -m "feat(advisor): replace Gemini with the self-hosted NLU service

The advisor now calls advisor-service for intent, entities, and semantic
search, then answers entirely from client-side domain logic. Removes
firebase/ai, the Gemini turn loop, and the system prompt."
```

---

### Task 17: Documentation

**Files:**
- Modify: `CLAUDE.md`
- Modify: `README.md`
- Create: `docs/advisor-eval.md`

**Interfaces:**
- Consumes: the finished system
- Produces: documentation only

- [ ] **Step 1: Update CLAUDE.md**

Replace the `### AI Advisor (src/lib/advisor/, src/pages/advisor.tsx)` section with:
```markdown
### AI Advisor (`src/lib/advisor/`, `src/pages/advisor.tsx`)

No third-party LLM. A self-hosted Python service (`advisor-service/`, deployed
to HuggingFace Spaces) handles language understanding only; all reasoning stays
in the TypeScript domain layer.

- `service.ts` — HTTP client for `POST /understand`. The request body carries
  exactly one field, `text`. **No student data may ever be added to it.**
- `fallback.ts` — keyword classifier used when the service is unreachable,
  producing the same `Understanding` shape so downstream code is unaware.
- `routeIntent.ts` — pure mapping from an `Understanding` to the work to do,
  including shallow two-turn coreference.
- `rank.ts` — pure recommendation ranking. Hard-filters on the student's real
  record before scoring, so a suggestion can never name an ineligible course.
- `templates.ts` — pure per-intent reply rendering.
- `useAdvisor.ts` — the turn loop, wiring the above to the existing read hooks.

Retraining and index rebuilds are documented in `advisor-service/README.md`.
The release gate is macro F1 >= 0.85 and `out_of_scope` recall >= 0.90.
```

Add to the Commands section:
```markdown
- `cd advisor-service && python -m pytest` — advisor service tests
```

- [ ] **Step 2: Update README.md**

Add a section describing `advisor-service/`, the `VITE_ADVISOR_URL` env var, and a pointer to `advisor-service/README.md` for setup. Match the README's existing tone and heading level.

- [ ] **Step 3: Create the manual evaluation sheet**

`docs/advisor-eval.md`:
```markdown
# Advisor Evaluation

No automated test can tell you whether a recommendation was *good*. This file
is the manual check. Re-run it after any change to `rank.ts`, the intent
dataset, or the course index.

## How to run

For each row: set up the profile state described, ask the question in
`/app/advisor`, and record whether the answer was useful. A "no" is a bug in
ranking, not in the model.

## Cases

| # | Student state | Question | Expected shape of a good answer | Pass? |
|---|---|---|---|---|
| 1 | 1B CompMath, passed CS 135/136, MATH 135/136/137/138 | what should I take next term | Courses whose prereqs they hold; 2A requirement courses ranked first | |
| 2 | Same as 1 | can I take CS 341 | "Not yet" — CS 240 missing, and it names CS 240 | |
| 3 | 3A, failed CS 240 once then passed | can I take CS 341 | "You can take it" — the later pass overrides the earlier fail | |
| 4 | 2A, no program set | am I on track to graduate | Asks them to set a program; does not invent one | |
| 5 | 4A, all requirements met | am I on track to graduate | Confirms, with the advisor-confirmation caveat | |
| 6 | Any | tell me about CS 486 | Real description plus a UW Flow rating | |
| 7 | Any | CS 486 vs CS 480 | Both courses, side by side | |
| 8 | Any | what's the weather | Declines and names its four capabilities | |
| 9 | Any, service unreachable | can I take CS 341 | Correct prerequisite answer plus a limited-mode note | |
| 10 | Any, service unreachable | suggest ML electives | Admits it cannot search topics right now | |

Extend to 20 rows as real usage surfaces cases worth pinning.
```

- [ ] **Step 4: Run the evaluation**

Work through all ten rows in the browser. Any "no" is a ranking or routing bug — fix it before considering the plan done.

- [ ] **Step 5: Commit**

```bash
git add CLAUDE.md README.md docs/advisor-eval.md
git commit -m "docs: advisor architecture, service setup, and manual eval sheet"
```

---

## Verification Checklist

Run before declaring the plan complete:

- [ ] `cd advisor-service && python -m pytest` — all green
- [ ] `npm run build` — `tsc -b` clean
- [ ] `npm run test` — all green
- [ ] `npm run lint` — no *new* warnings (12 pre-existing `set-state-in-effect` warnings are out of scope)
- [ ] `grep -rn "firebase/ai" src/` — no matches
- [ ] `grep -rn "VITE_ADVISOR_URL" .env` — set to the deployed Space URL
- [ ] `models/intent_eval.json` — macro F1 >= 0.85, `out_of_scope` recall >= 0.90
- [ ] `docs/advisor-eval.md` — all ten rows pass
- [ ] The deployed `/understand` request body contains only `text`, confirmed in the browser network tab
- [ ] Service logs contain no user text
