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
