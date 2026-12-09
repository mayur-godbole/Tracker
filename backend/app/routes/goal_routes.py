"""Savings goal route definitions (/api/v1/savings-goals)."""

from __future__ import annotations

from flask import Blueprint
from flask_jwt_extended import jwt_required

from app.controllers import goal_controller

goal_bp = Blueprint(
    "savings_goals", __name__, url_prefix="/api/v1/savings-goals"
)


@goal_bp.get("")
@jwt_required()
def list_goals_route():
    return goal_controller.list_goals()


@goal_bp.post("")
@jwt_required()
def create_goal_route():
    return goal_controller.create_goal()


@goal_bp.get("/<goal_id>")
@jwt_required()
def get_goal_route(goal_id: str):
    return goal_controller.get_goal(goal_id)


@goal_bp.patch("/<goal_id>")
@jwt_required()
def update_goal_route(goal_id: str):
    return goal_controller.update_goal(goal_id)


@goal_bp.post("/<goal_id>/contributions")
@jwt_required()
def add_contribution_route(goal_id: str):
    return goal_controller.add_contribution(goal_id)


@goal_bp.delete("/<goal_id>")
@jwt_required()
def delete_goal_route(goal_id: str):
    return goal_controller.delete_goal(goal_id)
