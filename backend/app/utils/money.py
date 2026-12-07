"""Decimal-safe currency and integer minor-unit helpers."""

from __future__ import annotations

from decimal import Decimal, InvalidOperation
from typing import Any

from app.errors import ValidationError

CURRENCY_MINOR_DIGITS: dict[str, int] = {
    "INR": 2,
    "USD": 2,
    "EUR": 2,
    "GBP": 2,
    "CAD": 2,
    "AUD": 2,
    "SGD": 2,
    "AED": 2,
    "JPY": 0,
}

MAX_MAJOR_AMOUNT = Decimal("999999999.99")


def get_minor_digits(currency: str) -> int:
    """Return minor-unit decimal places for an approved ISO 4217 currency."""
    code = (currency or "INR").strip().upper()
    if code not in CURRENCY_MINOR_DIGITS:
        raise ValidationError(
            errors=[
                {
                    "field": "currency",
                    "code": "unsupported_currency",
                    "message": f"Unsupported currency '{code}'.",
                }
            ]
        )
    return CURRENCY_MINOR_DIGITS[code]


def parse_amount_to_minor(
    raw_amount: Any, currency: str = "INR", field: str = "amount"
) -> int:
    """Convert a positive decimal amount into exact integer minor units."""
    if isinstance(raw_amount, bool) or raw_amount is None or raw_amount == "":
        raise ValidationError(
            errors=[
                {
                    "field": field,
                    "code": "required",
                    "message": "Amount is required.",
                }
            ]
        )

    try:
        dec = Decimal(str(raw_amount).strip())
    except (InvalidOperation, ValueError) as exc:
        raise ValidationError(
            errors=[
                {
                    "field": field,
                    "code": "invalid_amount",
                    "message": "Amount must be a valid decimal number.",
                }
            ]
        ) from exc

    if not dec.is_finite():
        raise ValidationError(
            errors=[
                {
                    "field": field,
                    "code": "invalid_amount",
                    "message": "Amount must be a finite number.",
                }
            ]
        )

    if dec <= 0:
        raise ValidationError(
            errors=[
                {
                    "field": field,
                    "code": "must_be_positive",
                    "message": "Amount must be greater than zero.",
                }
            ]
        )

    if dec > MAX_MAJOR_AMOUNT:
        raise ValidationError(
            errors=[
                {
                    "field": field,
                    "code": "exceeds_maximum",
                    "message": f"Amount cannot exceed {MAX_MAJOR_AMOUNT}.",
                }
            ]
        )

    minor_digits = get_minor_digits(currency)
    exponent = dec.as_tuple().exponent
    if isinstance(exponent, int) and exponent < -minor_digits:
        raise ValidationError(
            errors=[
                {
                    "field": field,
                    "code": "excess_precision",
                    "message": f"Amount cannot have more than {minor_digits} decimal places for {currency}.",
                }
            ]
        )

    minor_value = int((dec * (Decimal(10) ** minor_digits)).to_integral_exact())
    return minor_value


def format_minor_to_decimal(amount_minor: int, currency: str = "INR") -> str:
    """Format integer minor units as a fixed-precision decimal string."""
    minor_digits = CURRENCY_MINOR_DIGITS.get((currency or "INR").upper(), 2)
    scale = Decimal(10) ** minor_digits
    value = Decimal(amount_minor) / scale
    return f"{value:.{minor_digits}f}"
