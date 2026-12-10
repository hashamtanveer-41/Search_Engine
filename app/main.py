"""FastAPI app, STUB version. Endpoints return fake data in the agreed
contract shape so the frontend can be built now. Real engine calls replace
the stubs later (see the TODO lines)."""
from typing import Optional
from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel

app = FastAPI(title="arXiv Search Engine")
PAGE_SIZE = 10

_STUB_PAPERS = [
    {"id": i, "title": f"Sample paper {i} about data structures",
     "abstract": f"This is the abstract of sample paper {i}. It discusses data structures and algorithms.",
     "authors": "A. Author, B. Author", "categories": "cs.DS", "date": "2007-01-01"}
    for i in range(1, 36)
]
_WORDS = ["algorithm", "algorithms", "data", "database", "structure", "structures",
          "search", "semantic", "graph", "graphs", "network", "networks"]


class NewPaper(BaseModel):
    title: str
    abstract: str
    authors: str = ""


@app.get("/search")
def search(q: str = Query(..., min_length=1), mode: str = "keyword", page: int = Query(1, ge=1)):
    if mode not in ("keyword", "semantic"):
        raise HTTPException(400, "mode must be keyword or semantic")
    # TODO (Hasham): keyword -> engine.search + ranking; semantic -> engine.semantic
    hits = _STUB_PAPERS
    start = (page - 1) * PAGE_SIZE
    results = [{"id": p["id"], "title": p["title"], "snippet": p["abstract"][:120],
                "score": round(1.0 - p["id"] / 100, 3)} for p in hits[start:start + PAGE_SIZE]]
    return {"total": len(hits), "page": page, "results": results}


@app.get("/suggest")
def suggest(prefix: str = ""):
    # TODO (Hasham): engine.trie
    p = prefix.lower()
    return {"suggestions": [w for w in _WORDS if p and w.startswith(p)][:8]}


@app.get("/paper/{paper_id}")
def paper(paper_id: int):
    # TODO (Hasham): read from metadata.jsonl via metadata.offsets
    for p in _STUB_PAPERS:
        if p["id"] == paper_id:
            return p
    raise HTTPException(404, "paper not found")


@app.post("/add")
def add(p: NewPaper):
    # TODO (Salman): engine.delta add_paper
    new_id = 100000 + len(_STUB_PAPERS)
    return {"id": new_id, "status": "added"}
