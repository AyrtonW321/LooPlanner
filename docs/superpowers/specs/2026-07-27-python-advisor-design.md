# Self-Hosted Python Advisor — Design

**Date:** 2026-07-27
**Status:** Approved for planning
**Replaces:** Gemini via Firebase AI Logic (`firebase/ai`) in `src/lib/advisor/`

## Goal

Replace the Gemini-backed AI advisor with a Python service the project owns
outright, running at zero recurring cost. Learning the backend and ML side is an
explicit goal, so Python and PyTorch are requirements rather than incidental
choices.

## Constraints

| Constraint | Source |
|---|---|
| Written in Python | Explicit user requirement |
| Zero recurring hosting cost | Explicit user requirement |
| No third-party LLM API | Explicit user requirement |
| Slow cold starts acceptable | Accepted trade-off |
| Existing TypeScript domain logic stays authoritative | Avoids dual implementations |

## Key insight

The current advisor's reasoning already lives in the tool layer, not the model.
`src/lib/advisor/tools.ts` performs catalog search, prerequisite resolution,
requirement satisfaction, and alert surfacing. Gemini only parses the question,
selects tools, and phrases the reply.

Replacing the model therefore means replacing *language understanding*, not
replacing *reasoning*. This is a substantially smaller problem than it appears.

A second advantage over any hosted API: the app already holds the student's
grades, failed courses, plan, and graduation target. An LLM must be told these
facts in the prompt; this system simply has them.

## Architecture

One stateless FastAPI service with a single endpoint. No database, no
authentication, no student data.

```
POST /understand
  { "text": "suggest some ML electives for next term" }

→ { "intent": "recommend_courses",
    "confidence": 0.94,
    "codes": [],
    "subject": null,
    "termHint": "next",
    "candidates": [
      {"code": "CS 480", "score": 0.71},
      {"code": "CS 486", "score": 0.68},
      {"code": "STAT 341", "score": 0.55}
    ] }
```

Nothing about the student crosses the wire — no grades, no plan, no uid.
Consequences: no auth to build, no PII in transit, no Firebase Admin
credentials on a free host, and the endpoint is safe to leave open behind a rate
limit.

### Responsibility split

| | Python service | React client |
|---|---|---|
| Owns | intent, entities, semantic search | student data, eligibility, requirements, ranking, wording |
| Knows about | the course catalog | everything |
| Deployed to | HuggingFace Spaces (free Docker tier) | Firebase, unchanged |

### Repository layout

```
advisor-service/
  app/main.py            FastAPI, one route
  app/intent.py          classifier inference
  app/search.py          embedding search
  app/entities.py        regex extraction
  train/train_intent.py  PyTorch fine-tune
  train/build_index.py   offline: UW API -> embeddings.npz
  data/intents.jsonl     labeled examples
  models/                checked-in artifacts (~90 MB)
  tests/
  Dockerfile
  requirements.txt
```

Artifacts shipped in the image:

- **one** pretrained `all-MiniLM-L6-v2` encoder (22M params, ~80 MB), loaded
  once and shared by both the classifier and semantic search
- a trained linear classification head (~20 KB)
- `embeddings.npz` + `codes.json` (~3 MB)

The encoder is frozen; only the head is trained. This keeps a single model in
memory rather than two divergent copies, and with roughly 240 training examples
a frozen encoder generalizes better than a fine-tuned one. Upgrade path if
held-out accuracy proves insufficient: unfreeze the last two encoder layers,
accepting a second encoder copy (~160 MB total) since search must continue using
the pretrained weights its index was built with.

Course embeddings are precomputed offline; the service never calls the UW API at
runtime and holds no API key.

### Client-side changes

- `src/lib/advisor/agent.ts` is deleted and replaced by `local.ts`.
- `src/lib/advisor/systemPrompt.ts` is deleted.
- `src/lib/advisor/tools.ts` is largely retained. `search_courses` gains a
  variant accepting service-supplied candidate codes instead of a keyword
  filter. `check_eligibility`, `get_requirements`, and `get_course_details` are
  called unchanged.
- The `firebase/ai` import is removed from `src/lib/firebase.ts`, reducing the
  Firebase bundle chunk (currently 360 kB raw / 112 kB gzipped) and removing the
  App Check requirement from the deployment checklist.

**Deliberate corner cut:** model artifacts are committed to git rather than
pulled from a registry. Roughly 90 MB in the repo; retraining requires a commit.
Acceptable at this scale. Upgrade path: HuggingFace Hub if repository size
becomes a problem.

## Components

### Intent taxonomy (v1)

| Intent | Example | Drives |
|---|---|---|
| `recommend_courses` | "suggest ML electives for next term" | search + eligibility + requirement fit + ranking |
| `check_eligibility` | "can I take CS 480?" | `resolve()` + `statusForClauses()` |
| `degree_progress` | "am I on track to graduate?" | `getProgramRequirements()` + unit totals |
| `course_info` | "what's CS 486 about?" / "CS 486 vs CS 480" | catalog + UW Flow ratings |
| `plan_feedback` | "does my fall term look reasonable?" | conflicts + workload + alerts |
| `out_of_scope` | "what's the weather" | honest refusal |

Course comparison is not a separate intent: `course_info` with two or more codes
is a comparison. One fewer class to train and label.

### 1. Intent classifier (PyTorch)

The shared frozen MiniLM encoder plus a linear head over six classes. Only the
head is trained. Training data is `data/intents.jsonl`, approximately 40
hand-written examples per intent. Trains on laptop CPU in under a minute.

Softmax maximum below **0.5** routes to `out_of_scope`. This threshold is how
the advisor stays honest rather than confidently answering a misread question.

### 2. Entity extraction (no model)

Course codes are extracted by regex — exact, where a trained NER model would be
worse. Subject codes match against the UW subject list already fetched by
`src/lib/catalog.ts`. Term references ("next term", "fall", "1B", "W26") use a
small keyword map.

### 3. Semantic search (pretrained, not fine-tuned)

The query is embedded and compared by cosine similarity against the precomputed
course matrix; the top 25 are returned. Out-of-the-box MiniLM already maps
"machine learning" onto CS 486 and STAT 341 correctly. Fine-tuning requires
labeled query-to-course pairs that do not exist yet, so v1 ships pretrained.
Fine-tuning is deferred until search measurably underperforms.

Two `ponytail:` comments mark known ceilings:
- brute-force cosine over a ~2,000 x 384 matrix — add FAISS past ~100k courses
- in-process model load — fine for one replica; needs a worker pool if
  concurrency ever matters

### 4. Reply generation (TypeScript templates)

Reply text is templated client-side, per intent, because that is where the
grades and plan live. A `recommend_courses` reply is a ranked list with a reason
line per course, e.g. "fills your Statistics requirement · 4.2 on UW Flow ·
you have the prereqs". Grounded and never hallucinated.

## Data flow

### Offline A — build the course index (once per term, ~3x/year)

```
train/build_index.py
  UW API -> all courses for term -> {code, name, description, requirements}
  -> MiniLM.encode(name + description) -> embeddings.npz  (2000 x 384 f32, ~3 MB)
  -> codes.json                          (row index -> course code)
```

### Offline B — train the classifier (when examples are added)

```
train/train_intent.py
  data/intents.jsonl -> 80/20 stratified split
  -> frozen MiniLM embeddings -> train linear head, 6 classes
  -> report per-class precision/recall on held-out set
  -> models/intent_head.pt
```

The per-class report is the release gate. Weak `out_of_scope` recall means the
advisor answers things it should not.

### Runtime — one round trip

```
1. user types -> POST /understand { text }
2. service:  regex -> codes, subject, term hint
             classifier -> intent, confidence
             semantic search runs only for `recommend_courses`, and for
             `course_info` when no explicit codes were found; otherwise
             `candidates` is an empty array
             -> { intent, confidence, codes, subject, termHint, candidates }
3. client:   switch(intent) -> call existing tool functions from tools.ts
4. client:   rank + render via per-intent template
```

Gemini's up-to-six-round tool loop collapses into a single switch, because the
classifier determines in one shot what the loop discovered iteratively.

### Conversation state

Without a model there is no history to send, but follow-ups still need context
("what about the other one?"). The client keeps a shallow
`lastContext { intent, codes, candidates }`. When a new message contains no
course codes of its own and classifies to `course_info`, pronouns resolve
against that context. Two-turn memory only — deeper coreference requires a
model, and simulating it produces confident wrong answers.

### Caching

Identical query text yields an identical response, so `lru_cache` wraps the
classify-and-search path. This covers the four starter prompts in
`src/pages/advisor.tsx` that every new user clicks.

## Failure handling and abuse

Removing Gemini removes the safety net, so degradation is built in.

### Service unreachable

The client keeps a small keyword fallback in TypeScript: regex the message for
course codes and intent keywords, pick an intent, skip semantic search.
Noticeably weaker — no topic search — but `check_eligibility` and
`degree_progress` keep working, since those need entities rather than
embeddings.

### Cold start

HuggingFace Spaces sleeps after inactivity; the first request pays 15-30 s of
container boot. Mitigation: issue `GET /health` when the advisor page *mounts*,
not when the user sends. Users spend several seconds reading starter prompts,
and the container wakes during that window. The composer shows "waking up…" if a
send lands during boot.

Client timeout is 8 s, after which it aborts to the keyword fallback with a
quiet note that results are limited.

### Input validation (public, unauthenticated endpoint)

- `text` must be a string of 1-500 characters; otherwise 422. Long inputs are
  the cheapest denial-of-service vector against an embedding model.
- Rate limit 30 requests per minute per IP; 429 beyond that.
- CORS restricted to the Firebase deployment domains plus `localhost` for
  development — not `*`.
- Request body capped at 4 KB.
- **No user text in logs.** Log `{intent, confidence, latency_ms}` only. Query
  text is student-authored and may name their program, grades, or personal
  situation; it must not be written to a log file on third-party infrastructure.

### Startup

Models load once at boot. If `intent_head.pt` or `embeddings.npz` is missing, or
their shapes disagree with `codes.json`, the service exits immediately rather
than serving garbage. `/health` reports ready only after both load, which makes
the warmup ping meaningful.

### Low confidence

Below 0.5 confidence the reply is: "I'm not sure what you're asking — I can help
with course recommendations, prerequisites, degree progress, or your term plan."
Naming the capabilities teaches the user the system's shape. This path requires
explicit test coverage, because the tempting failure is to answer anyway.

### Stale index

`codes.json` records the term it was built for. If the client's current term is
newer, the reply footer notes that course data comes from the previous term.
Silent staleness across a term boundary surfaces as courses that no longer
exist — wrong in a way that looks right.

### Client-side tool errors

Continue flowing through the existing `src/lib/errors.ts` `errorMessage()` path,
unchanged.

## Testing

### Python (`pytest`, in CI)

- **Entity extraction** — table-driven and exhaustive: `CS135`, `cs 135`,
  `CS 135`, `MATH 137/138`, `AMATH 449`, `CO 250`, plus negatives such as
  "I got 135 on the midterm" and "COVID 19".
- **Intent classifier** — a quality gate rather than a unit test. Held-out eval
  set with asserted floors: macro F1 >= 0.85, and `out_of_scope` recall >= 0.90.
  CI fails if a retrain regresses either.
- **Semantic search** — golden queries asserting presence, not exact rank, so
  tests survive a model swap: "machine learning" -> CS 486 in top 10,
  "statistics" -> STAT 231, "operating systems" -> CS 350.
- **API contract** — 501 characters -> 422; non-string -> 422; empty -> 422;
  31st request within a minute -> 429; malformed JSON -> 400; `/health` false
  before models load.

### TypeScript (`vitest`, existing setup)

Following the pure-function-plus-thin-hook pattern established by
`src/lib/alerts.ts`, orchestration lives in a pure
`routeIntent(response, studentData)` that returns which tools to call. Testable
with plain objects, no React mocking.

- `routeIntent` — one case per intent, plus the low-confidence path
- keyword fallback classifier — pure function sharing the service response
  shape, so the same tests run against both
- per-intent reply templates — assertions on rendered output given fixed student
  data
- `local.ts` against a mocked `fetch`: success, 500, timeout-abort, malformed
  response

### CI

`.github/workflows/ci.yml` gains a parallel `advisor-service` job running
`pip install` and `pytest`. Model artifacts are committed, so no training occurs
in CI — training remains a local, deliberate act.

### Manual evaluation

No assertion captures whether a recommendation was *good*.
`docs/advisor-eval.md` holds 20 realistic student profiles paired with
questions, spot-checked by hand after any ranking change. Manual, and the most
valuable check in this list.

## Known limitations

**Compound constraints.** A question such as "I failed CS 240 and want a light
term but still finish the ML spec on time" classifies correctly as
`recommend_courses` and captures the topic, but v1 ignores the workload and
deadline constraints. The reply will be reasonable but not tailored to the full
question. This is the accepted cost of running without an LLM, and v2 addresses
it directly.

**Novel constraints.** Even in v2, the system handles constraints that were
enumerated in advance. A student inventing an unanticipated one ("avoid anything
with a group project") is ignored unless that slot exists. A hosted LLM
generalizes to unseen constraints; a slot system does not. The mitigation is
transparency: report which constraints were understood.

## v2 — constraint slots and solver

Deferred, but specified here so v2 is additive rather than a redesign.

Compound questions are constraint satisfaction problems, not reasoning problems.
Decomposing the example above:

| Fragment | Constraint | Source |
|---|---|---|
| "I failed CS 240" | avoid + retake | Already known — `failedCodes` |
| "want a light term" | workload ceiling | Slot: `workload=low` |
| "the ML spec" | topic + requirement group | Embedding search + `requirements.ts` |
| "on time" | deadline | Already known — `gradTerm` / `gradYear` |

Two of the four constraints are already held by the app.

### Changes in v2

The classifier gains multi-label constraint heads on the same encoder —
marginal additional cost. Slot *values* are largely keyword maps
("light" / "easy" / "manageable" / "chill" -> `low`), which is exact where a
model would be fuzzy.

Constraint vocabulary: `topic`, `workload`, `unit_count`, `term`,
`avoid_courses`, `require_courses`, `subject`, `difficulty`, `time_of_day`,
`days_off`, `online_only`, `prof`, `requirement_group`, `retake`, `deadline`.

A new client-side solver:

```
hard filter  -> offered in target term AND prereqs met AND no time conflict
                AND retakes included first
soft score   -> topic match           x3
                requirement fit       x3
                UW Flow easiness      x2   (weight raised when workload=low)
                graduation criticality x2
-> select the set whose total units respects the workload ceiling
```

Low-confidence slots surface explicitly: "I understood topic and workload — I
didn't catch anything about group projects." More honest than a plausible-
sounding but incomplete answer.

### v2 cost

Labeling becomes harder — each example needs slot annotations rather than a
single label — and the solver is a genuinely new component. Estimated at
several weekends rather than an afternoon.

## Sequencing

- **v1** — six intents, entity extraction, semantic search, per-intent
  templates, deployed end-to-end. Gemini deleted.
- **v2** — constraint slots and solver, layered on the same architecture.

## Out of scope

The separate question of which additional third-party APIs to integrate into the
site is a distinct project and will receive its own design document.
