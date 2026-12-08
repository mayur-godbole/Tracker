"""Budget route definitions (/api/v1/budgets)."""

from __future__ import annotations

from flask import Blueprint
from flask_jwt_extended import jwt_required

from app.controllers import budget_controller

budget_bp = Blueprint("budgets", __name__, url_prefix="/api/v1/budgets")


@budget_bp.get("")
@jwt_required()
def list_budgets_route():
    return budget_controller.list_budgets()


@budget_bp.post("")
@jwt_required()
def create_budget_route():
    return budget_controller.create_budget()


@budget_bp.get("/<budget_id>")
@jwt_required()
def get_budget_route(budget_id: str):
    return budget_controller.get_budget(budget_id)


@budget_bp.patch("/<budget_id>")
@jwt_required()
def update_budget_route(budget_id: str):
    return budget_controller.update_budget(budget_id)


@budget_bp.delete("/<budget_id>")
@jwt_required()
def delete_budget_route(budget_id: str):
    return budget_controller.delete_budget(budget_id)
