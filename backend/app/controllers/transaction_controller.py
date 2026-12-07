"""HTTP orchestration for transactions, income, and expenses endpoints."""

from __future__ import annotations

from typing import Any

from flask import request
from flask_jwt_extended import get_jwt_identity

from app.errors import BadRequestError
from app.services import transaction_service
from app.utils.response import success_response


def _get_json_body() -> Any:
    payload = request.get_json(silent=True)
    if payload is None:
        raise BadRequestError("Request body must be valid JSON.")
    return payload


def list_transactions(forced_type: str | None = None):
    user_id = int(get_jwt_identity())
    data, meta = transaction_service.list_transactions(
        user_id, request.args, forced_type=forced_type
    )
    label = (
        "Income entries retrieved."
        if forced_type == "income"
        else "Expense entries retrieved."
        if forced_type == "expense"
        else "Transactions retrieved."
    )
    return success_response(label, data=data, meta=meta)


def create_transaction(forced_type: str | None = None):
    user_id = int(get_jwt_identity())
    tx = transaction_service.create_transaction(
        user_id, _get_json_body(), forced_type=forced_type
    )
    return success_response("Transaction created.", data=tx, status_code=201)


def get_transaction(raw_id: str):
    user_id = int(get_jwt_identity())
    tx = transaction_service.get_transaction(user_id, raw_id)
    return success_response("Transaction retrieved.", data=tx)


def update_transaction(raw_id: str):
    user_id = int(get_jwt_identity())
    tx = transaction_service.update_transaction(user_id, raw_id, _get_json_body())
    return success_response("Transaction updated.", data=tx)


def delete_transaction(raw_id: str):
    user_id = int(get_jwt_identity())
    transaction_service.delete_transaction(user_id, raw_id)
    return "", 204
