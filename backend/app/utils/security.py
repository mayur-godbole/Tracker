"""Password hashing and token digest utilities."""

from __future__ import annotations

import hashlib

from werkzeug.security import check_password_hash, generate_password_hash


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using Werkzeug's salted hashing."""
    return generate_password_hash(plain_password)


def verify_password(password_hash: str, candidate_password: str) -> bool:
    """Verify a plaintext candidate password against a stored Werkzeug hash."""
    if not password_hash or not candidate_password:
        return False
    return check_password_hash(password_hash, candidate_password)


def hash_token(raw_token: str) -> str:
    """Return a SHA-256 hex digest for storing reset tokens safely."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
