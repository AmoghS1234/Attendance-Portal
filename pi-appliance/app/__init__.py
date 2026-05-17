import os
from flask import Flask
from app.config import Config
from app.database import init_db


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    # Ensure data directories exist
    os.makedirs(Config.DB_DIR, exist_ok=True)
    os.makedirs(Config.EXPORT_DIR, exist_ok=True)

    # Initialize database
    init_db()

    # Register blueprints
    from app.routes.portal import portal_bp
    from app.routes.admin import admin_bp
    from app.routes.api import api_bp

    app.register_blueprint(portal_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(api_bp)

    return app
