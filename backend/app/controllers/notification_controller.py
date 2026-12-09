"""HTTP orchestration for notification endpoints."""

from __future__ import annotations

from flask import request
from flask_jwt_extended import get_jwt_identity

from app.services import notification_service
from app.utils.response import success_response


def list_notifications():
    user_id = int(get_jwt_identity())
    result = notification_service.list_notifications(user_id, request.args)
    return success_response(
        "Notifications retrieved.",
        data={
            "items": result["items"],
            "unread_count": result["unread_count"],
        },
        meta=result["meta"],
    )


def mark_read(notification_id: str):
    user_id = int(get_jwt_identity())
    notif = notification_service.mark_notification_read(user_id, notification_id)
    return success_response(
        "Notification marked as read.",
        data={"notification": notif},
    )


def mark_all_read():
    user_id = int(get_jwt_identity())
    result = notification_service.mark_all_notifications_read(user_id)
    return success_response(
        "All notifications marked as read.",
        data=result,
    )
