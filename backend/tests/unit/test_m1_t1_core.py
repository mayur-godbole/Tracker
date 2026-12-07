"""Unit tests for M1-T1: configuration, response envelope, and error handlers."""

from __future__ import annotations

import pytest
from flask import Flask, g

from app.config import (
    DevelopmentConfig,
    ProductionConfig,
    TestingConfig,
    get_config,
    validate_config,
)
from app.errors import (
    ConflictError,
    NotFoundError,
    ValidationError,
    register_error_handlers,
)
from app.utils.response import error_response, pagination_meta, success_response


def test_get_config_resolves_environments():
    assert get_config("development") is DevelopmentConfig
    assert get_config("testing") is TestingConfig
    assert get_config("production") is ProductionConfig
    assert get_config("unknown") is DevelopmentConfig


def test_validate_config_rejects_missing_or_weak_production_secrets():
    class BadProd(ProductionConfig):
        SECRET_KEY = "replace-with-long-random-secret"
        JWT_SECRET_KEY = "x" * 40
        FRONTEND_ORIGINS = ["https://app.example.com"]

    with pytest.raises(RuntimeError, match="SECRET_KEY"):
        validate_config(BadProd)

    class SameSecretsProd(ProductionConfig):
        SECRET_KEY = "a" * 40
        JWT_SECRET_KEY = "a" * 40
        FRONTEND_ORIGINS = ["https://app.example.com"]

    with pytest.raises(RuntimeError, match="distinct"):
        validate_config(SameSecretsProd)

    class WildcardCorsProd(ProductionConfig):
        SECRET_KEY = "a" * 40
        JWT_SECRET_KEY = "b" * 40
        FRONTEND_ORIGINS = ["*"]

    with pytest.raises(RuntimeError, match="FRONTEND_ORIGIN"):
        validate_config(WildcardCorsProd)

    class ValidProd(ProductionConfig):
        SECRET_KEY = "a" * 40
        JWT_SECRET_KEY = "b" * 40
        FRONTEND_ORIGINS = ["https://tracker.vercel.app"]

    validate_config(ValidProd)


def test_response_envelopes_and_pagination_meta():
    app = Flask(__name__)
    with app.app_context():
        resp, status = success_response("Created.", data={"id": 1}, status_code=201)
        assert status == 201
        assert resp.get_json() == {
            "success": True,
            "message": "Created.",
            "data": {"id": 1},
            "meta": None,
        }

        meta = pagination_meta(page=2, page_size=20, total_items=45)
        assert meta == {
            "pagination": {
                "page": 2,
                "page_size": 20,
                "total_items": 45,
                "total_pages": 3,
            }
        }
        assert pagination_meta(page=1, page_size=20, total_items=0)["pagination"][
            "total_pages"
        ] == 0

        err_resp, err_status = error_response(
            "Validation failed.",
            status_code=422,
            errors=[{"field": "amount", "code": "must_be_positive", "message": "> 0"}],
        )
        assert err_status == 422
        assert err_resp.get_json()["success"] is False
        assert err_resp.get_json()["data"] is None
        assert len(err_resp.get_json()["errors"]) == 1


def test_error_handlers_map_domain_and_unexpected_errors_safely():
    app = Flask(__name__)
    app.config["PROPAGATE_EXCEPTIONS"] = False
    register_error_handlers(app)

    @app.get("/not-found")
    def trigger_not_found():
        raise NotFoundError()

    @app.get("/conflict")
    def trigger_conflict():
        raise ConflictError("Duplicate email.")

    @app.get("/invalid")
    def trigger_validation():
        raise ValidationError(
            errors=[{"field": "amount", "code": "invalid", "message": "Invalid amount."}]
        )

    @app.get("/crash")
    def trigger_crash():
        g.request_id = "req-123"
        raise RuntimeError("sensitive internal sqlite detail")

    client = app.test_client()

    r404 = client.get("/not-found")
    assert r404.status_code == 404
    assert r404.get_json()["success"] is False

    r409 = client.get("/conflict")
    assert r409.status_code == 409
    assert r409.get_json()["message"] == "Duplicate email."

    r422 = client.get("/invalid")
    assert r422.status_code == 422
    assert r422.get_json()["errors"][0]["field"] == "amount"

    r500 = client.get("/crash")
    assert r500.status_code == 500
    body = r500.get_json()
    assert body["success"] is False
    assert "sensitive internal sqlite detail" not in body["message"]
    assert "req-123" in body["message"]

    r405 = client.post("/not-found")
    assert r405.status_code == 405
    assert r405.get_json()["success"] is False
