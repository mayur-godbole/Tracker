"""Dashboard aggregation and financial reconciliation service."""

from __future__ import annotations

from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
from typing import Any

from app.errors import UnauthorizedError
from app.models import dashboard_model, user_model
from app.utils.money import format_minor_to_decimal
from app.validators.dashboard_validators import (
    validate_category_breakdown_query,
    validate_dashboard_date_range,
    validate_trends_query,
)


def _get_user_currency(owner_id: int) -> str:
    user = user_model.get_by_id(owner_id)
    if user is None:
        raise UnauthorizedError("Authentication required.")
    return str(user["currency"])


def _calc_savings_rate(income_minor: int, net_minor: int) -> float | None:
    if income_minor <= 0:
        return None
    rate = (Decimal(net_minor) / Decimal(income_minor)) * Decimal(100)
    return float(rate.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def _calc_pct_change(current_minor: int, previous_minor: int) -> float | None:
    if previous_minor == 0:
        return None
    pct = (
        (Decimal(current_minor) - Decimal(previous_minor)) / Decimal(previous_minor)
    ) * Decimal(100)
    return float(pct.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def get_summary(owner_id: int, args: Any) -> dict[str, Any]:
    currency = _get_user_currency(owner_id)
    start_date, end_date = validate_dashboard_date_range(args)

    totals = dashboard_model.fetch_period_totals(owner_id, start_date, end_date)
    income_minor = totals["income_minor"]
    expenses_minor = totals["expenses_minor"]
    net_minor = income_minor - expenses_minor

    start_dt = date.fromisoformat(start_date)
    end_dt = date.fromisoformat(end_date)
    span_days = (end_dt - start_dt).days + 1
    prev_end = start_dt - timedelta(days=1)
    prev_start = prev_end - timedelta(days=span_days - 1)
    prev_totals = dashboard_model.fetch_period_totals(
        owner_id, prev_start.isoformat(), prev_end.isoformat()
    )
    prev_net = prev_totals["income_minor"] - prev_totals["expenses_minor"]

    return {
        "currency": currency,
        "period": {"start_date": start_date, "end_date": end_date},
        "income": format_minor_to_decimal(income_minor, currency),
        "income_minor": income_minor,
        "expenses": format_minor_to_decimal(expenses_minor, currency),
        "expenses_minor": expenses_minor,
        "net_savings": format_minor_to_decimal(net_minor, currency),
        "net_savings_minor": net_minor,
        "savings_rate": _calc_savings_rate(income_minor, net_minor),
        "transaction_count": totals["transaction_count"],
        "comparison": {
            "previous_period": {
                "start_date": prev_start.isoformat(),
                "end_date": prev_end.isoformat(),
            },
            "previous_income": format_minor_to_decimal(
                prev_totals["income_minor"], currency
            ),
            "previous_expenses": format_minor_to_decimal(
                prev_totals["expenses_minor"], currency
            ),
            "previous_net_savings": format_minor_to_decimal(prev_net, currency),
            "income_change_pct": _calc_pct_change(
                income_minor, prev_totals["income_minor"]
            ),
            "expenses_change_pct": _calc_pct_change(
                expenses_minor, prev_totals["expenses_minor"]
            ),
        },
        "recent_transactions": dashboard_model.fetch_recent_transactions(
            owner_id, limit=5
        ),
    }


def get_trends(owner_id: int, args: Any) -> dict[str, Any]:
    currency = _get_user_currency(owner_id)
    params = validate_trends_query(args)
    rows = dashboard_model.fetch_trends(
        owner_id, params["start_date"], params["end_date"], params["bucket"]
    )

    points = []
    for row in rows:
        inc = int(row["income_minor"])
        exp = int(row["expenses_minor"])
        points.append(
            {
                "label": row["bucket"],
                "income_minor": inc,
                "expenses_minor": exp,
                "net_minor": inc - exp,
                "income": format_minor_to_decimal(inc, currency),
                "expenses": format_minor_to_decimal(exp, currency),
            }
        )

    return {
        "currency": currency,
        "period": {
            "start_date": params["start_date"],
            "end_date": params["end_date"],
            "bucket": params["bucket"],
        },
        "items": points,
    }


def get_category_breakdown(owner_id: int, args: Any) -> dict[str, Any]:
    currency = _get_user_currency(owner_id)
    params = validate_category_breakdown_query(args)
    rows = dashboard_model.fetch_category_breakdown(
        owner_id, params["start_date"], params["end_date"], params["type"]
    )
    grand_total_minor = sum(int(r["total_minor"]) for r in rows)

    items = []
    for row in rows:
        cat_minor = int(row["total_minor"])
        pct = (
            float(
                (
                    (Decimal(cat_minor) / Decimal(grand_total_minor)) * Decimal(100)
                ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            )
            if grand_total_minor > 0
            else 0.0
        )
        items.append(
            {
                "category_id": row["category_id"],
                "name": row["category_name"],
                "icon": row["category_icon"],
                "color": row["category_color"],
                "total_minor": cat_minor,
                "total": format_minor_to_decimal(cat_minor, currency),
                "percentage": pct,
                "transaction_count": int(row["transaction_count"]),
            }
        )

    return {
        "currency": currency,
        "type": params["type"],
        "period": {"start_date": params["start_date"], "end_date": params["end_date"]},
        "total_minor": grand_total_minor,
        "total": format_minor_to_decimal(grand_total_minor, currency),
        "items": items,
    }
