"""HTTP orchestration for dashboard endpoints."""

from __future__ import annotations

from flask import request
from flask_jwt_extended import get_jwt_identity

from app.services import dashboard_service
from app.utils.response import success_response


def summary():
    user_id = int(get_jwt_identity())
    data = dashboard_service.get_summary(user_id, request.args)
    return success_response("Dashboard summary retrieved.", data=data)


def trends():
    user_id = int(get_jwt_identity())
    data = dashboard_service.get_trends(user_id, request.args)
    return success_response("Dashboard trends retrieved.", data=data)


def category_breakdown():
    user_id = int(get_jwt_identity())
    data = dashboard_service.get_category_breakdown(user_id, request.args)
    return success_response("Category breakdown retrieved.", data=data)
