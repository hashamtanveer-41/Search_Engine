from fastapi.testclient import TestClient
from app.main import app
c = TestClient(app)

def test_search_shape():
    r = c.get("/search", params={"q": "data"}).json()
    assert set(r) == {"total", "page", "results"}
    assert len(r["results"]) == 10
    assert set(r["results"][0]) == {"id", "title", "snippet", "score"}

def test_search_bad_mode():
    assert c.get("/search", params={"q": "x", "mode": "bad"}).status_code == 400

def test_suggest():
    assert "algorithm" in c.get("/suggest", params={"prefix": "alg"}).json()["suggestions"]

def test_paper():
    assert c.get("/paper/1").json()["id"] == 1
    assert c.get("/paper/99999999").status_code == 404

def test_add():
    r = c.post("/add", json={"title": "t", "abstract": "a", "authors": "x"}).json()
    assert r["status"] == "added"
