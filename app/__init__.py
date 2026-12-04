from flask import Flask
from app.recommender import BookRecommender
from app.data import BOOKS_DATA

def create_app(test_config=None):
    app = Flask(__name__, template_folder='templates', static_folder='static')
    
    recommender = BookRecommender()
    recommender.fit(BOOKS_DATA)
    app.recommender = recommender

    if test_config:
        app.config.update(test_config)

    from app.routes import main_bp
    app.register_blueprint(main_bp)

    return app
