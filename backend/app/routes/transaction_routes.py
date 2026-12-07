"""Transaction, income, and expense route definitions (/api/v1)."""

from __future__ import annotations

from flask import Blueprint
from flask_jwt_extended import jwt_required

from app.controllers import transaction_controller

transaction_bp = Blueprint("transactions", __name__, url_prefix="/api/v1")


@transaction_bp.get("/transactions")
@jwt_required()
def list_transactions_route():
    return transaction_controller.list_transactions()


@transaction_bp.post("/transactions")
@jwt_required()
def create_transaction_route():
    return transaction_controller.create_transaction()


@transaction_bp.get("/transactions/<raw_id>")
@jwt_required()
def get_transaction_route(raw_id: str):
    return transaction_controller.get_transaction(raw_id)


@transaction_bp.patch("/transactions/<raw_id>")
@jwt_required()
def update_transaction_route(raw_id: str):
    return transaction_controller.update_transaction(raw_id)


@transaction_bp.delete("/transactions/<raw_id>")
@jwt_required()
def delete_transaction_route(raw_id: str):
    return transaction_controller.delete_transaction(raw_id)


@transaction_bp.get("/income")
@jwt_required()
def list_income_route():
    return transaction_controller.list_transactions(forced_type="income")


@transaction_bp.post("/income")
@jwt_required()
def create_income_route():
    return transaction_controller.create_transaction(forced_type="income")


@transaction_bp.get("/expenses")
@jwt_required()
def list_expenses_route():
    return transaction_controller.list_transactions(forced_type="expense")


@transaction_bp.post("/expenses")
@jwt_required()
def create_expense_route():
    return transaction_controller.create_transaction(forced_type="expense")
