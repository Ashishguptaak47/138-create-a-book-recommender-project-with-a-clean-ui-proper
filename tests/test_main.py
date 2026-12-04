import json
import pytest
from app import create_app
from app.recommender import BookRecommender
from app.data import BOOKS_DATA


@pytest.fixture
def app():
    app = create_app({"TESTING": True})
    return app


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def recommender():
    engine = BookRecommender()
    engine.fit(BOOKS_DATA)
    return engine


def test_recommender_fit_and_get_all(recommender):
    all_books = recommender.get_all_books()
    assert len(all_books) == len(BOOKS_DATA)
    
    sci_fi = recommender.get_all_books(genre="Science Fiction")
    assert len(sci_fi) > 0
    assert all(b["genre"] == "Science Fiction" for b in sci_fi)


def test_recommender_search(recommender):
    results = recommender.get_all_books(search="Dune")
    assert len(results) >= 1
    assert results[0]["title"] == "Dune"


def test_single_book_recommendation(recommender):
    # Recommending similar books for Dune (id: 1, Sci-Fi desert space opera)
    recs = recommender.recommend_for_book(1, top_n=3)
    assert len(recs) == 3
    # Dune should not recommend itself
    assert all(r["id"] != 1 for r in recs)
    assert "similarity_score" in recs[0]
    assert recs[0]["similarity_score"] >= 0


def test_favorites_blended_recommendation(recommender):
    # Blending fantasy books (The Name of the Wind, Mistborn)
    recs = recommender.recommend_for_favorites([7, 10], top_n=4)
    assert len(recs) == 4
    # Neither item in favorites should appear in recommendations
    rec_ids = [r["id"] for r in recs]
    assert 7 not in rec_ids
    assert 10 not in rec_ids


def test_api_books_index(client):
    res = client.get("/api/books")
    assert res.status_code == 200
    data = res.get_json()
    assert "books" in data
    assert data["count"] > 0


def test_api_genres(client):
    res = client.get("/api/genres")
    assert res.status_code == 200
    data = res.get_json()
    assert "genres" in data
    assert "Science Fiction" in data["genres"]


def test_api_book_detail(client):
    res = client.get("/api/books/1")
    assert res.status_code == 200
    data = res.get_json()
    assert data["book"]["title"] == "Dune"

    # Non-existent book
    res_404 = client.get("/api/books/9999")
    assert res_404.status_code == 404


def test_api_single_recommend(client):
    res = client.get("/api/recommend/1?top_n=4")
    assert res.status_code == 200
    data = res.get_json()
    assert len(data["recommendations"]) == 4
    assert data["target_book"]["id"] == 1


def test_api_favorites_recommend(client):
    payload = {"book_ids": [1, 2], "top_n": 3}
    res = client.post(
        "/api/recommend/favorites",
        data=json.dumps(payload),
        content_type="application/json"
    )
    assert res.status_code == 200
    data = res.get_json()
    assert len(data["recommendations"]) == 3
    for item in data["recommendations"]:
        assert item["id"] not in [1, 2]


def test_api_favorites_invalid_payload(client):
    res = client.post(
        "/api/recommend/favorites",
        data=json.dumps({"book_ids": []}),
        content_type="application/json"
    )
    assert res.status_code == 400


def test_home_page_rendered(client):
    res = client.get("/")
    assert res.status_code == 200
    assert b"LitMatch" in res.data
