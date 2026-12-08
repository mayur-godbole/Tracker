"""Notification business logic and owner-scoped read-state operations."""

from __future__ import annotations

from typing import Any

from app.models import notification_model
from app.utils.ids import parse_positive_int_id
from app.utils.response import pagination_meta
from app.validators.notification_validators import validate_notification_list_query


def list_notifications(owner_id: int, args: Any) -> dict[str, Any]:
    params = validate_notification_list_query(args)
    items, total_items, unread_count = notification_model.list_notifications(
        owner_id,
        page=params["page"],
        page_size=params["page_size"],
        unread_only=params["unread_only"],
    )
    return {
        "items": items,
        "unread_count": unread_count,
        "meta": pagination_meta(params["page"], params["page_size"], total_items),
    }


def mark_notification_read(owner_id: int, raw_notification_id: str) -> dict[str, Any]:
    notification_id = parse_positive_int_id(raw_notification_id, "Notification")
    return notification_model.mark_read(owner_id, notification_id)


def mark_all_notifications_read(owner_id: int) -> dict[str, int]:
    updated_count = notification_model.mark_all_read(owner_id)
    return {"updated_count": updated_count}


def create_system_notification(
    owner_id: int,
    *,
    notif_type: str,
    title: str,
    message: str,
    related_table: str | None = None,
    related_id: int | None = None,
    dedup_key: str | None = None,
    commit: bool = True,
) -> dict[str, Any] | None:
    """Create a deduplicated system notification for budgets or savings goals."""
    return notification_model.create_notification(
        owner_id,
        notif_type=notif_type,
        title=title,
        message=message,
        related_table=related_table,
        related_id=related_id,
        dedup_key=dedup_key,
        commit=commit,
    )
