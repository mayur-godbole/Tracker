"""HTTP orchestration for authentication endpoints."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from flask import current_app, request
from flask_jwt_extended import get_jwt, get_jwt_identity

from app.errors import BadRequestError
from app.services import auth_service
from app.utils.response import success_response


def _get_json_body() -> Any:
    payload = request.get_json(silent=True)
    if payload is None:
        raise BadRequestError("Request body must be valid JSON.")
    return payload


def register():
    data = auth_service.register_user(_get_json_body())
    return success_response("Account created.", data=data, status_code=201)


def login():
    expires = current_app.config["JWT_ACCESS_TOKEN_EXPIRES"]
    expires_seconds = (
        int(expires.total_seconds()) if isinstance(expires, timedelta) else int(expires)
    )
    data = auth_service.login_user(_get_json_body(), expires_seconds)
    return success_response("Login successful.", data=data, status_code=200)


def logout():
    claims = get_jwt()
    user_id = int(get_jwt_identity())
    auth_service.logout_user(
        jti=str(claims["jti"]),
        user_id=user_id,
        exp_epoch=claims["exp"],
    )
    return success_response("Logged out successfully.", data=None, status_code=200)


def me():
    user_id = int(get_jwt_identity())
    data = auth_service.get_current_user(user_id)
    return success_response("Current user retrieved.", data=data, status_code=200)


def forgot_password():
    auth_service.request_password_reset(_get_json_body())
    return success_response(
        "If an account exists for this email, a password reset link has been sent.",
        data=None,
        status_code=200,
    )


def reset_password():
    auth_service.reset_password(_get_json_body())
    return success_response(
        "Password has been reset successfully.", data=None, status_code=200
    )


def change_password():
    user_id = int(get_jwt_identity())
    auth_service.change_password(user_id, _get_json_body())
    return success_response(
        "Password changed successfully.", data=None, status_code=200
    )
