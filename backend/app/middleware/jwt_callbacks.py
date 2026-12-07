"""JWT validation callbacks for blocklist checking and standard 401 envelopes."""

from __future__ import annotations

from datetime import datetime, timezone

from flask import Flask

from app.extensions import jwt
from app.models.token_blocklist_model import is_token_revoked
from app.models.user_model import get_by_id
from app.utils.response import error_response


def _parse_utc_iso(value: str) -> datetime:
    normalized = value.replace("Z", "+00:00")
    dt = datetime.fromisoformat(normalized)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt


def register_jwt_callbacks(app: Flask) -> None:
    """Attach JWT error and blocklist callbacks returning standard JSON envelopes."""

    @jwt.token_in_blocklist_loader
    def check_if_token_revoked(_jwt_header, jwt_payload) -> bool:
        jti = jwt_payload.get("jti")
        if jti and is_token_revoked(str(jti)):
            return True

        sub = jwt_payload.get("sub")
        if sub is None:
            return True

        try:
            user_id = int(sub)
        except (TypeError, ValueError):
            return True

        user = get_by_id(user_id)
        if user is None:
            return True

        valid_after = user["token_valid_after"]
        if valid_after:
            auth_ts = jwt_payload.get("auth_ts")
            issued_epoch = auth_ts if isinstance(auth_ts, (int, float)) else jwt_payload.get("iat")
            if isinstance(issued_epoch, (int, float)):
                issued_dt = datetime.fromtimestamp(issued_epoch, tz=timezone.utc)
                if issued_dt < _parse_utc_iso(valid_after):
                    return True

        return False

    @jwt.unauthorized_loader
    def handle_missing_token(_reason: str):
        return error_response("Authentication token is missing.", status_code=401)

    @jwt.invalid_token_loader
    def handle_invalid_token(_reason: str):
        return error_response("Invalid authentication token.", status_code=401)

    @jwt.expired_token_loader
    def handle_expired_token(_jwt_header, _jwt_payload):
        return error_response("Authentication token has expired.", status_code=401)

    @jwt.revoked_token_loader
    def handle_revoked_token(_jwt_header, _jwt_payload):
        return error_response("Authentication token has been revoked.", status_code=401)
