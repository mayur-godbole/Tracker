"""Unit tests for M2-T7: money conversion, ISO dates, and transaction validators."""

from __future__ import annotations

import pytest

from app.errors import BadRequestError, NotFoundError, ValidationError
from app.utils.date_utils import parse_iso_date, parse_iso_month, validate_date_range
from app.utils.ids import parse_positive_int_id
from app.utils.money import format_minor_to_decimal, parse_amount_to_minor
from app.validators.transaction_validators import (
    validate_create_transaction_payload,
    validate_transaction_list_query,
)


def test_parse_amount_to_minor_and_format_decimal():
    assert parse_amount_to_minor("1000.00", "INR") == 100000
    assert parse_amount_to_minor("2450.5", "INR") == 245050
    assert parse_amount_to_minor("1500", "JPY") == 1500
    assert format_minor_to_decimal(245000, "INR") == "2450.00"
    assert format_minor_to_decimal(1500, "JPY") == "1500"


@pytest.mark.parametrize(
    "bad_amount",
    ["0", "-10.50", "NaN", "Infinity", "12.345", "abc", "", None, True, "1000000000.00"],
)
def test_parse_amount_to_minor_rejects_invalid_values(bad_amount):
    with pytest.raises(ValidationError):
        parse_amount_to_minor(bad_amount, "INR")


def test_iso_date_and_date_range_validation():
    assert parse_iso_date("2026-12-04") == "2026-12-04"
    assert parse_iso_month("2026-12") == "2026-12"

    with pytest.raises(ValidationError):
        parse_iso_date("2026-02-30")
    with pytest.raises(ValidationError):
        parse_iso_date("2026/12/04")
    with pytest.raises(ValidationError):
        validate_date_range("2026-12-31", "2026-12-01")


def test_parse_positive_int_id_raises_404_on_invalid():
    assert parse_positive_int_id("42") == 42
    for bad in ("abc", "0", "-5", "1.5"):
        with pytest.raises(NotFoundError):
            parse_positive_int_id(bad)


def test_transaction_list_query_boundaries():
    with pytest.raises(BadRequestError):
        validate_transaction_list_query({"page_size": "1000"})
    with pytest.raises(BadRequestError):
        validate_transaction_list_query({"sort_by": "password_hash"})

    parsed = validate_create_transaction_payload(
        {
            "title": "  Lunch ",
            "amount": "250.50",
            "type": "expense",
            "category_id": 4,
            "date": "2026-12-04",
            "payment_method": "upi",
            "description": "  Office cafe ",
        }
    )
    assert parsed["amount_minor"] == 25050
    assert parsed["title"] == "Lunch"
    assert parsed["description"] == "Office cafe"
