"""HTTP orchestration for savings goals and contribution endpoints."""

from __future__ import annotations

from flask import request
from flask_jwt_extended import get_jwt_identity

from app.services import goal_service
from app.utils.response import success_response


def list_goals():
    user_id = int(get_jwt_identity())
    result = goal_service.list_goals(user_id, request.args)
    return success_response(
        "Savings goals retrieved.",
        data={"items": result["items"]},
        meta=result["meta"],
    )


def create_goal():
    user_id = int(get_jwt_identity())
    goal = goal_service.create_goal(user_id, request.get_json(silent=True))
    return success_response(
        "Savings goal created.", data={"goal": goal}, status_code=201
    )


def get_goal(goal_id: str):
    user_id = int(get_jwt_identity())
    data = goal_service.get_goal(user_id, goal_id)
    return success_response("Savings goal retrieved.", data=data)


def update_goal(goal_id: str):
    user_id = int(get_jwt_identity())
    goal = goal_service.update_goal(
        user_id, goal_id, request.get_json(silent=True)
    )
    return success_response("Savings goal updated.", data={"goal": goal})


def add_contribution(goal_id: str):
    user_id = int(get_jwt_identity())
    data = goal_service.add_contribution(
        user_id, goal_id, request.get_json(silent=True)
    )
    return success_response("Contribution recorded.", data=data)


def delete_goal(goal_id: str):
    user_id = int(get_jwt_identity())
    goal_service.delete_goal(user_id, goal_id)
    return "", 204
