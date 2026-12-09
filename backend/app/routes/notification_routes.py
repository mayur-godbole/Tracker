"""Notification route definitions (/api/v1/notifications)."""

from __future__ import annotations

from flask import Blueprint
from flask_jwt_extended import jwt_required

from app.controllers import notification_controller

notification_bp = Blueprint(
    "notifications", __name__, url_prefix="/api/v1/notifications"
)


@notification_bp.get("")
@jwt_required()
def list_notifications_route():
    return notification_controller.list_notifications()


@notification_bp.patch("/<notification_id>/read")
@jwt_required()
def mark_read_route(notification_id: str):
    return notification_controller.mark_read(notification_id)


@notification_bp.post("/read-all")
@jwt_required()
def mark_all_read_route():
    return notification_controller.mark_all_read()
