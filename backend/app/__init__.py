"""Personal Expense Tracker Flask application factory."""

from __future__ import annotations

from typing import Any

from flask import Flask

from app.config import get_config, validate_config
from app.db import init_app_db
from app.errors import register_error_handlers
from app.extensions import cors, jwt, limiter
from app.middleware.jwt_callbacks import register_jwt_callbacks
from app.middleware.request_id import register_request_id_middleware
from app.routes.auth_routes import auth_bp
from app.routes.budget_routes import budget_bp
from app.routes.category_routes import category_bp
from app.routes.dashboard_routes import dashboard_bp
from app.routes.goal_routes import goal_bp
from app.routes.health_routes import health_bp
from app.routes.notification_routes import notification_bp
from app.routes.report_routes import report_bp
from app.routes.transaction_routes import transaction_bp


def create_app(
    env_name: str | None = None,
    config_overrides: dict[str, Any] | None = None,
) -> Flask:
    """Create and configure a Flask application instance."""
    app = Flask(__name__)

    config_cls = get_config(env_name)
    app.config.from_object(config_cls)
    if config_overrides:
        app.config.update(config_overrides)

    if app.config.get("ENV_NAME") == "production":
        validate_config(config_cls)

    cors.init_app(
        app,
        resources={r"/api/*": {"origins": app.config["FRONTEND_ORIGINS"]}},
        supports_credentials=False,
    )
    jwt.init_app(app)
    register_jwt_callbacks(app)
    limiter.init_app(app)

    init_app_db(app)
    register_request_id_middleware(app)
    register_error_handlers(app)
    app.register_blueprint(health_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(category_bp)
    app.register_blueprint(transaction_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(notification_bp)
    app.register_blueprint(budget_bp)
    app.register_blueprint(goal_bp)
    app.register_blueprint(report_bp)

    return app
