"""Dashboard route definitions (/api/v1/dashboard)."""

from __future__ import annotations

from flask import Blueprint
from flask_jwt_extended import jwt_required

from app.controllers import dashboard_controller

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api/v1/dashboard")


@dashboard_bp.get("/summary")
@jwt_required()
def summary_route():
    return dashboard_controller.summary()


@dashboard_bp.get("/trends")
@jwt_required()
def trends_route():
    return dashboard_controller.trends()


@dashboard_bp.get("/category-breakdown")
@jwt_required()
def category_breakdown_route():
    return dashboard_controller.category_breakdown()
