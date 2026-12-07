"""Application exceptions and global Flask JSON error handlers."""

from __future__ import annotations

from typing import Any

from flask import Flask, current_app, g
from werkzeug.exceptions import HTTPException

from app.utils.response import error_response


class AppError(Exception):
    """Base domain exception mapped to a consistent HTTP status and JSON envelope."""

    def __init__(
        self,
        message: str,
        status_code: int = 400,
        errors: list[dict[str, Any]] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.errors = errors or []


class BadRequestError(AppError):
    """400 Bad Request for malformed JSON or invalid query/body syntax."""

    def __init__(
        self, message: str = "Bad request.", errors: list[dict[str, Any]] | None = None
    ) -> None:
        super().__init__(message, status_code=400, errors=errors)


class UnauthorizedError(AppError):
    """401 Unauthorized for missing, invalid, or expired authentication."""

    def __init__(
        self,
        message: str = "Authentication required.",
        errors: list[dict[str, Any]] | None = None,
    ) -> None:
        super().__init__(message, status_code=401, errors=errors)


class ForbiddenError(AppError):
    """403 Forbidden for authenticated but disallowed actions."""

    def __init__(
        self,
        message: str = "You do not have permission to perform this action.",
        errors: list[dict[str, Any]] | None = None,
    ) -> None:
        super().__init__(message, status_code=403, errors=errors)


class NotFoundError(AppError):
    """404 Not Found for absent or non-owned resources (prevents IDOR leakage)."""

    def __init__(
        self,
        message: str = "Resource not found.",
        errors: list[dict[str, Any]] | None = None,
    ) -> None:
        super().__init__(message, status_code=404, errors=errors)


class ConflictError(AppError):
    """409 Conflict for duplicate emails/categories/budgets or referenced deletes."""

    def __init__(
        self,
        message: str = "Resource conflict.",
        errors: list[dict[str, Any]] | None = None,
    ) -> None:
        super().__init__(message, status_code=409, errors=errors)


class PayloadTooLargeError(AppError):
    """413 Payload Too Large for oversized requests or capped report exports."""

    def __init__(
        self,
        message: str = "Requested export or payload exceeds the allowed limit.",
        errors: list[dict[str, Any]] | None = None,
    ) -> None:
        super().__init__(message, status_code=413, errors=errors)


class ValidationError(AppError):
    """422 Unprocessable Entity for domain/business validation failures."""

    def __init__(
        self,
        message: str = "Validation failed.",
        errors: list[dict[str, Any]] | None = None,
    ) -> None:
        super().__init__(message, status_code=422, errors=errors)


class RateLimitError(AppError):
    """429 Too Many Requests."""

    def __init__(
        self,
        message: str = "Too many requests. Please try again later.",
        errors: list[dict[str, Any]] | None = None,
    ) -> None:
        super().__init__(message, status_code=429, errors=errors)


class ServiceUnavailableError(AppError):
    """503 Service Unavailable when a required dependency check fails."""

    def __init__(
        self,
        message: str = "Service temporarily unavailable.",
        errors: list[dict[str, Any]] | None = None,
    ) -> None:
        super().__init__(message, status_code=503, errors=errors)


def register_error_handlers(app: Flask) -> None:
    """Attach consistent JSON error handlers for domain, HTTP, and unexpected errors."""

    @app.errorhandler(AppError)
    def handle_app_error(err: AppError):
        return error_response(err.message, status_code=err.status_code, errors=err.errors)

    @app.errorhandler(HTTPException)
    def handle_http_exception(err: HTTPException):
        status = err.code or 500
        message = err.description if status < 500 else "Internal server error."
        return error_response(message, status_code=status, errors=[])

    @app.errorhandler(Exception)
    def handle_unexpected_error(err: Exception):
        request_id = getattr(g, "request_id", "unknown")
        current_app.logger.exception(
            "Unhandled exception [request_id=%s]: %s", request_id, type(err).__name__
        )
        return error_response(
            f"An unexpected error occurred. Reference ID: {request_id}",
            status_code=500,
            errors=[],
        )
