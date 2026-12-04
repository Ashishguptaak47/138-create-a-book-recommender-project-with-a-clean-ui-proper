from typing import List, Dict, Any, Optional
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


class BookRecommender:
    """
    Content-based recommendation engine for books using TF-IDF and Cosine Similarity.
    Supports single-item queries, multi-item profile blending, and genre/text filtering.
    """
    def __init__(self):
        self.df: Optional[pd.DataFrame] = None
        self.vectorizer: Optional[TfidfVectorizer] = None
        self.tfidf_matrix = None
        self.similarity_matrix = None
        self._id_to_idx: Dict[int, int] = {}

    @staticmethod
    def _create_feature_soup(row: pd.Series) -> str:
        tags_str = " ".join(row.get("tags", []))
        return (
            f"{row['title']} {row['author']} {row['genre']} "
            f"{row['description']} {tags_str}"
        ).lower()

    def fit(self, books: List[Dict[str, Any]]) -> "BookRecommender":
        if not books:
            raise ValueError("Book corpus cannot be empty.")

        self.df = pd.DataFrame(books)
        self._id_to_idx = {row["id"]: idx for idx, row in self.df.iterrows()}

        soup_series = self.df.apply(self._create_feature_soup, axis=1)
        self.vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
        self.tfidf_matrix = self.vectorizer.fit_transform(soup_series)
        self.similarity_matrix = cosine_similarity(self.tfidf_matrix, self.tfidf_matrix)
        return self

    def get_all_books(self, genre: Optional[str] = None, search: Optional[str] = None) -> List[Dict[str, Any]]:
        if self.df is None:
            return []
        
        subset = self.df.copy()
        if genre and genre.strip().lower() != "all":
            subset = subset[subset["genre"].str.lower() == genre.strip().lower()]

        if search and search.strip():
            q = search.strip().lower()
            mask = (
                subset["title"].str.lower().str.contains(q, na=False) |
                subset["author"].str.lower().str.contains(q, na=False) |
                subset["description"].str.lower().str.contains(q, na=False) |
                subset["tags"].apply(lambda tags: any(q in t.lower() for t in tags))
            )
            subset = subset[mask]

        return subset.to_dict(orient="records")

    def get_book_by_id(self, book_id: int) -> Optional[Dict[str, Any]]:
        if self.df is None or book_id not in self._id_to_idx:
            return None
        idx = self._id_to_idx[book_id]
        return self.df.iloc[idx].to_dict()

    def get_genres(self) -> List[str]:
        if self.df is None:
            return []
        return sorted(list(self.df["genre"].unique()))

    def recommend_for_book(self, book_id: int, top_n: int = 5) -> List[Dict[str, Any]]:
        """Recommend top_n books most similar to a single book_id."""
        if self.df is None or book_id not in self._id_to_idx:
            return []

        idx = self._id_to_idx[book_id]
        sim_scores = list(enumerate(self.similarity_matrix[idx]))
        # Filter out self
        sim_scores = [item for item in sim_scores if item[0] != idx]
        sim_scores.sort(key=lambda x: x[1], reverse=True)

        results = []
        for rec_idx, score in sim_scores[:top_n]:
            book = self.df.iloc[rec_idx].to_dict()
            book["similarity_score"] = round(float(score) * 100, 1)
            results.append(book)
        return results

    def recommend_for_favorites(self, book_ids: List[int], top_n: int = 6) -> List[Dict[str, Any]]:
        """
        Recommend books based on a combined profile of multiple favorite books.
        Averages vectors of the target items, then ranks unseen books by similarity.
        """
        if self.df is None or not book_ids or self.tfidf_matrix is None:
            return []

        valid_indices = [self._id_to_idx[b_id] for b_id in book_ids if b_id in self._id_to_idx]
        if not valid_indices:
            return []

        # Profile vector: average the TF-IDF representation of selected books
        sub_matrix = self.tfidf_matrix[valid_indices]
        profile_vector = np.asarray(sub_matrix.mean(axis=0))

        scores = cosine_similarity(profile_vector, self.tfidf_matrix).flatten()
        ranked_indices = np.argsort(scores)[::-1]

        results = []
        for idx in ranked_indices:
            if idx in valid_indices:
                continue  # skip books user already liked
            book = self.df.iloc[idx].to_dict()
            book["similarity_score"] = round(float(scores[idx]) * 100, 1)
            results.append(book)
            if len(results) >= top_n:
                break

        return results
