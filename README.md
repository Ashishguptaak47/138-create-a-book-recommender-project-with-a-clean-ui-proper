# LitMatch - Intelligent Book Recommender

A modern, responsive Book Recommendation engine built with Python, Flask, and scikit-learn. LitMatch utilizes TF-IDF text vectorization and cosine similarity to deliver content-based and multi-item personalized recommendations across a curated multi-genre library.

## Features

- **Hybrid Content-Based Filtering**: Recommends similar titles using book summaries, author signatures, genres, and contextual thematic tags.
- **Multi-Favorite Profile Recommendations**: Combine multiple liked books into a centroid profile vector to discover cross-genre matches.
- **Instant Keyword & Genre Search**: Filter by catalog genres or instant text queries with real-time feedback.
- **Clean, Modern UI**: Dark-mode aesthetic built with Tailwind CSS, custom transitions, modal detail viewer, and active reading list shelf.
- **RESTful API**: Clean API endpoints for programmatic search, detail inspection, and recommendation queries.

## Project Structure

```text
├── app/
│   ├── __init__.py
│   ├── data.py           # Preloaded curated book corpus
│   ├── recommender.py    # TF-IDF & Cosine Similarity vector engine
│   ├── routes.py         # Flask HTTP & JSON API endpoints
│   ├── static/
│   │   ├── css/style.css
│   │   └── js/app.js
│   └── templates/
│       └── index.html    # Single-page interface
├── tests/
│   └── test_main.py      # Engine and endpoint test suite
├── main.py               # Application entrypoint
├── requirements.txt
└── README.md
```

## Quickstart

1. **Clone & install dependencies**:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   pip install -r requirements.txt
   ```

2. **Run the application**:
   ```bash
   python main.py
   ```
   Open [http://localhost:5000](http://localhost:5000) in your browser.

3. **Run tests**:
   ```bash
   pytest tests/
   ```

## API Overview

- `GET /api/books`: List all books with optional `?search=` and `?genre=` params.
- `GET /api/books/<int:id>`: Retrieve specific book details.
- `GET /api/genres`: List available genre categories.
- `GET /api/recommend/<int:id>?top_n=5`: Get top similar recommendations for a specific book.
- `POST /api/recommend/favorites`: Post `{"book_ids": [1, 5, 12]}` to receive blended recommendations based on multiple favorites.
