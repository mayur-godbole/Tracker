"""Attach a per-request correlation ID for safe logging and error tracking."""

from __future__ import annotations

import uuid

from flask import Flask, Response, g, request


def register_request_id_middleware(app: Flask) -> None:
    """Generate or validate X-Request-ID and echo it on every response."""

    @app.before_request
    def assign_request_id() -> None:
        incoming = (request.headers.get("X-Request-ID") or "").strip()
        if incoming and len(incoming) <= 64 and incoming.replace("-", "").isalnum():
            g.request_id = incoming
        else:
            g.request_id = uuid.uuid4().hex

    @app.after_request
    def attach_request_id_header(response: Response) -> Response:
        request_id = getattr(g, "request_id", None)
        if request_id:
            response.headers["X-Request-ID"] = request_id
        return response
