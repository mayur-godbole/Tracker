"""Report aggregation and CSV/PDF export generation service."""

from __future__ import annotations

import csv
import io
from typing import Any

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.errors import PayloadTooLargeError, UnauthorizedError
from app.models import report_model, user_model
from app.services import dashboard_service
from app.utils.money import format_minor_to_decimal
from app.validators.report_validators import (
    MAX_EXPORT_ROWS,
    validate_export_query,
    validate_report_summary_query,
)

_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def _safe_csv_cell(value: Any) -> str:
    text = "" if value is None else str(value)
    if text.startswith(_FORMULA_PREFIXES):
        return f"'{text}"
    return text


def _get_user_currency(owner_id: int) -> str:
    user = user_model.get_by_id(owner_id)
    if user is None:
        raise UnauthorizedError("Authentication required.")
    return str(user["currency"])


def get_summary_report(owner_id: int, args: Any) -> dict[str, Any]:
    params = validate_report_summary_query(args)
    resolved_args = {
        "start_date": params["start_date"],
        "end_date": params["end_date"],
        "period": params["bucket"],
    }
    summary = dashboard_service.get_summary(owner_id, resolved_args)
    trends = dashboard_service.get_trends(owner_id, resolved_args)
    return {
        **summary,
        "bucket": trends["period"]["bucket"],
        "trends": trends["items"],
    }


def get_categories_report(owner_id: int, args: Any) -> dict[str, Any]:
    return dashboard_service.get_category_breakdown(owner_id, args)


def _load_export_rows(
    owner_id: int, filters: dict[str, Any], *, max_rows: int = MAX_EXPORT_ROWS
) -> tuple[list[dict[str, Any]], int, int, str]:
    row_count = report_model.count_export_transactions(
        owner_id,
        start_date=filters["start_date"],
        end_date=filters["end_date"],
        tx_type=filters["type"],
        category_id=filters["category_id"],
    )
    if row_count > max_rows:
        raise PayloadTooLargeError(
            f"Export exceeds maximum limit of {max_rows} rows."
        )

    rows = report_model.fetch_export_transactions(
        owner_id,
        start_date=filters["start_date"],
        end_date=filters["end_date"],
        tx_type=filters["type"],
        category_id=filters["category_id"],
    )
    income_minor = sum(
        int(r["amount_minor"]) for r in rows if r["type"] == "income"
    )
    expenses_minor = sum(
        int(r["amount_minor"]) for r in rows if r["type"] == "expense"
    )
    currency = rows[0]["currency"] if rows else _get_user_currency(owner_id)
    return rows, income_minor, expenses_minor, currency


def export_csv(
    owner_id: int, args: Any, *, max_rows: int = MAX_EXPORT_ROWS
) -> tuple[str, str]:
    filters = validate_export_query(args)
    rows, income_minor, expenses_minor, currency = _load_export_rows(
        owner_id, filters, max_rows=max_rows
    )
    net_minor = income_minor - expenses_minor

    buf = io.StringIO(newline="")
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Date",
            "Type",
            "Category",
            "Title",
            "Amount",
            "Currency",
            "Payment Method",
            "Description",
        ]
    )

    for tx in rows:
        writer.writerow(
            [
                tx["date"],
                tx["type"],
                _safe_csv_cell(tx["category"]["name"]),
                _safe_csv_cell(tx["title"]),
                tx["amount"],
                tx["currency"],
                tx["payment_method"],
                _safe_csv_cell(tx["description"]),
            ]
        )

    writer.writerow([])
    writer.writerow(
        [
            "SUMMARY",
            "income",
            "",
            "Total Income",
            format_minor_to_decimal(income_minor, currency),
            currency,
            "",
            "",
        ]
    )
    writer.writerow(
        [
            "SUMMARY",
            "expense",
            "",
            "Total Expenses",
            format_minor_to_decimal(expenses_minor, currency),
            currency,
            "",
            "",
        ]
    )
    writer.writerow(
        [
            "SUMMARY",
            "net",
            "",
            "Net Savings",
            format_minor_to_decimal(net_minor, currency),
            currency,
            "",
            "",
        ]
    )

    filename = (
        f"expense-report-{filters['start_date']}-to-{filters['end_date']}.csv"
    )
    return buf.getvalue(), filename


def export_pdf(
    owner_id: int, args: Any, *, max_rows: int = MAX_EXPORT_ROWS
) -> tuple[bytes, str]:
    filters = validate_export_query(args)
    rows, income_minor, expenses_minor, currency = _load_export_rows(
        owner_id, filters, max_rows=max_rows
    )
    net_minor = income_minor - expenses_minor

    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=36,
        title="Personal Expense Tracker Report",
    )
    styles = getSampleStyleSheet()
    elements: list[Any] = [
        Paragraph("Personal Expense Tracker — Financial Report", styles["Title"]),
        Spacer(1, 6),
        Paragraph(
            f"Period: {filters['start_date']} to {filters['end_date']} | Currency: {currency}",
            styles["Normal"],
        ),
        Spacer(1, 8),
        Paragraph(
            f"Income: {format_minor_to_decimal(income_minor, currency)} {currency} | "
            f"Expenses: {format_minor_to_decimal(expenses_minor, currency)} {currency} | "
            f"Net: {format_minor_to_decimal(net_minor, currency)} {currency}",
            styles["Heading4"],
        ),
        Spacer(1, 12),
    ]

    table_data: list[list[str]] = [
        ["Date", "Type", "Category", "Title", "Amount", "Method"]
    ]
    for tx in rows:
        table_data.append(
            [
                str(tx["date"]),
                str(tx["type"]).capitalize(),
                str(tx["category"]["name"])[:22],
                str(tx["title"])[:30],
                f"{tx['amount']} {tx['currency']}",
                str(tx["payment_method"]),
            ]
        )

    if len(table_data) == 1:
        elements.append(
            Paragraph("No matching transactions in this period.", styles["Normal"])
        )
    else:
        table = Table(table_data, repeatRows=1)
        table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f294a")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                    ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
                    (
                        "ROWBACKGROUNDS",
                        (0, 1),
                        (-1, -1),
                        [colors.white, colors.HexColor("#f8fafc")],
                    ),
                    ("ALIGN", (4, 1), (4, -1), "RIGHT"),
                    ("PADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        elements.append(table)

    doc.build(elements)
    filename = (
        f"expense-report-{filters['start_date']}-to-{filters['end_date']}.pdf"
    )
    return buf.getvalue(), filename
