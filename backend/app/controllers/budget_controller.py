"""HTTP orchestration for monthly budget endpoints."""

from __future__ import annotations

from flask import request
from flask_jwt_extended import get_jwt_identity

from app.services import budget_service
from app.utils.response import success_response


def list_budgets():
    user_id = int(get_jwt_identity())
    data = budget_service.list_budgets(user_id, request.args)
    return success_response("Budgets retrieved.", data=data)


def create_budget():
    user_id = int(get_jwt_identity())
    budget = budget_service.create_budget(
        user_id, request.get_json(silent=True)
    )
    return success_response(
        "Budget created.", data={"budget": budget}, status_code=201
    )


def get_budget(budget_id: str):
    user_id = int(get_jwt_identity())
    budget = budget_service.get_budget(user_id, budget_id)
    return success_response("Budget retrieved.", data={"budget": budget})


def update_budget(budget_id: str):
    user_id = int(get_jwt_identity())
    budget = budget_service.update_budget(
        user_id, budget_id, request.get_json(silent=True)
    )
    return success_response("Budget updated.", data={"budget": budget})


def delete_budget(budget_id: str):
    user_id = int(get_jwt_identity())
    budget_service.delete_budget(user_id, budget_id)
    return "", 204
