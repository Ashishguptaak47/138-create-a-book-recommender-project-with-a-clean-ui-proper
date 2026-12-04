from flask import Blueprint, render_template, request, jsonify, current_app

main_bp = Blueprint('main', __name__)


@main_bp.route('/')
def index():
    return render_template('index.html')


@main_bp.route('/api/genres', methods=['GET'])
def api_genres():
    recommender = current_app.recommender
    genres = recommender.get_genres()
    return jsonify({"genres": genres})


@main_bp.route('/api/books', methods=['GET'])
def api_books():
    recommender = current_app.recommender
    genre = request.args.get('genre')
    search = request.args.get('search')
    books = recommender.get_all_books(genre=genre, search=search)
    return jsonify({"count": len(books), "books": books})


@main_bp.route('/api/books/<int:book_id>', methods=['GET'])
def api_book_detail(book_id: int):
    recommender = current_app.recommender
    book = recommender.get_book_by_id(book_id)
    if not book:
        return jsonify({"error": "Book not found"}), 404
    return jsonify({"book": book})


@main_bp.route('/api/recommend/<int:book_id>', methods=['GET'])
def api_recommend_book(book_id: int):
    top_n = request.args.get('top_n', 5, type=int)
    top_n = max(1, min(20, top_n))
    recommender = current_app.recommender

    target = recommender.get_book_by_id(book_id)
    if not target:
        return jsonify({"error": "Target book not found"}), 404

    recommendations = recommender.recommend_for_book(book_id, top_n=top_n)
    return jsonify({
        "target_book": target,
        "recommendations": recommendations
    })


@main_bp.route('/api/recommend/favorites', methods=['POST'])
def api_recommend_favorites():
    payload = request.get_json(silent=True) or {}
    book_ids = payload.get('book_ids', [])
    top_n = payload.get('top_n', 6)

    if not isinstance(book_ids, list) or not book_ids:
        return jsonify({"error": "Please provide a non-empty list of book_ids"}), 400

    recommender = current_app.recommender
    recommendations = recommender.recommend_for_favorites(book_ids, top_n=top_n)
    return jsonify({
        "selected_ids": book_ids,
        "recommendations": recommendations
    })
