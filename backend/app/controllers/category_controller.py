"""HTTP orchestration for category endpoints."""

from __future__ import annotations

from typing import Any

from flask import request
from flask_jwt_extended import get_jwt_identity

from app.errors import BadRequestError
from app.services import category_service
from app.utils.response import success_response


def _get_json_body() -> Any:
    payload = request.get_json(silent=True)
    if payload is None:
        raise BadRequestError("Request body must be valid JSON.")
    return payload


def list_categories():
    user_id = int(get_jwt_identity())
    items = category_service.list_categories(user_id, request.args)
    return success_response("Categories retrieved.", data={"items": items})


def create_category():
    user_id = int(get_jwt_identity())
    category = category_service.create_category(user_id, _get_json_body())
    return success_response(
        "Category created.", data={"category": category}, status_code=201
    )


def get_category(raw_id: str):
    user_id = int(get_jwt_identity())
    category = category_service.get_category(user_id, raw_id)
    return success_response("Category retrieved.", data={"category": category})


def update_category(raw_id: str):
    user_id = int(get_jwt_identity())
    category = category_service.update_category(user_id, raw_id, _get_json_body())
    return success_response("Category updated.", data={"category": category})


def delete_category(raw_id: str):
    user_id = int(get_jwt_identity())
    category_service.delete_category(user_id, raw_id)
    return "", 204
