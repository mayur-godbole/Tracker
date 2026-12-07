"""Authentication route definitions (/api/v1/auth)."""

from __future__ import annotations

from flask import Blueprint
from flask_jwt_extended import jwt_required

from app.controllers import auth_controller
from app.extensions import limiter

auth_bp = Blueprint("auth", __name__, url_prefix="/api/v1/auth")


@auth_bp.post("/register")
def register_route():
    return auth_controller.register()


@auth_bp.post("/login")
@limiter.limit("10 per minute")
def login_route():
    return auth_controller.login()


@auth_bp.post("/logout")
@jwt_required()
def logout_route():
    return auth_controller.logout()


@auth_bp.get("/me")
@jwt_required()
def me_route():
    return auth_controller.me()


@auth_bp.post("/forgot-password")
@limiter.limit("5 per minute")
def forgot_password_route():
    return auth_controller.forgot_password()


@auth_bp.post("/reset-password")
@limiter.limit("10 per minute")
def reset_password_route():
    return auth_controller.reset_password()


@auth_bp.post("/change-password")
@jwt_required()
def change_password_route():
    return auth_controller.change_password()
