"""Category route definitions (/api/v1/categories)."""

from __future__ import annotations

from flask import Blueprint
from flask_jwt_extended import jwt_required

from app.controllers import category_controller

category_bp = Blueprint("categories", __name__, url_prefix="/api/v1/categories")


@category_bp.get("")
@jwt_required()
def list_categories_route():
    return category_controller.list_categories()


@category_bp.post("")
@jwt_required()
def create_category_route():
    return category_controller.create_category()


@category_bp.get("/<raw_id>")
@jwt_required()
def get_category_route(raw_id: str):
    return category_controller.get_category(raw_id)


@category_bp.patch("/<raw_id>")
@jwt_required()
def update_category_route(raw_id: str):
    return category_controller.update_category(raw_id)


@category_bp.delete("/<raw_id>")
@jwt_required()
def delete_category_route(raw_id: str):
    return category_controller.delete_category(raw_id)
