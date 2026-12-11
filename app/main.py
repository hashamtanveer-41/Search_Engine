"""FastAPI app. /search (keyword ranked, or semantic), /paper and /suggest use the real index.
/add is still a stub (see the TODO lines)."""
import os
from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel

from engine.glove import GloveVectors
from engine.ranking import Ranker
from engine.semantic import SemanticSearch
from engine.search import SearchEngine
from engine.trie import Trie

app = FastAPI(title="arXiv Search Engine")
PAGE_SIZE = 10


def _default_index_dir():
    if os.environ.get("INDEX_DIR"):
        return os.environ["INDEX_DIR"]
    return "index/full" if os.path.isdir("index/full") else "index/mini"


_state = {}


def get_ranker():
    """Opens the index once, on the first request (barrels are used if present)."""
    if "ranker" not in _state:
        d = _default_index_dir()
        engine = SearchEngine(d)
        _state["engine"] = engine
        _state["ranker"] = Ranker(engine, d)
        _state["trie"] = Trie(engine.lexicon)
        _state["semantic"] = None
        if os.path.exists(os.path.join(d, "docvecs.f32")) and os.path.exists(os.path.join(d, "glove.vec")):
            _state["semantic"] = SemanticSearch(engine, _state["ranker"], d, GloveVectors(d))
    return _state["ranker"]



class NewPaper(BaseModel):
    title: str
    abstract: str
    authors: str = ""


@app.get("/search")
def search(q: str = Query(..., min_length=1), mode: str = "keyword", page: int = Query(1, ge=1)):
    if mode not in ("keyword", "semantic"):
        raise HTTPException(400, "mode must be keyword or semantic")
    ranker = get_ranker()
    engine = ranker
    if mode == "semantic":
        if _state["semantic"] is None:
            raise HTTPException(503, "semantic search is not built: run scripts/build_glove_subset.py "
                                     "and scripts/build_docvecs.py")
        engine = _state["semantic"]
    r = engine.search_with_snippets(q, limit=PAGE_SIZE, offset=(page - 1) * PAGE_SIZE)
    return {"total": r["total"], "page": page, "results": r["results"]}


@app.get("/suggest")
def suggest(prefix: str = ""):
    """Completions of the last word in the box; earlier words are kept
    ('data stru' -> 'data structures'). Each suggestion replaces the whole box text."""
    get_ranker()
    return {"suggestions": _state["trie"].suggest(prefix, limit=8)}


@app.get("/paper/{paper_id}")
def paper(paper_id: int):
    try:
        p = get_ranker().papers.get(paper_id)
    except KeyError:
        raise HTTPException(404, "paper not found")
    return {k: p[k] for k in ("id", "title", "abstract", "authors", "categories", "date")}


@app.post("/add")
def add(p: NewPaper):
    # TODO (Salman): engine.delta add_paper
    new_id = 100000
    return {"id": new_id, "status": "added"}
