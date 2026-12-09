"""Integration tests for M5-T1: summary/category reports, TC-14 CSV, 413 caps, and PDF."""

from __future__ import annotations

import csv
import io

import pytest

from app import create_app
from app.errors import PayloadTooLargeError
from app.services import report_service


def _setup_user(client, full_name: str, email: str):
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "password": "ExampleStrongPass!29",
        },
    ).get_json()["data"]["user"]
    token = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "ExampleStrongPass!29"},
    ).get_json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    cats = client.get("/api/v1/categories", headers=headers).get_json()["data"][
        "items"
    ]
    return headers, cats, reg["id"]


def test_reports_auth_and_export_413_caps(tmp_path):
    app = create_app(
        "testing",
        config_overrides={"DATABASE_PATH": str(tmp_path / "reports_caps.db")},
    )
    client = app.test_client()

    assert client.get("/api/v1/reports/summary").status_code == 401
    assert client.get("/api/v1/reports/categories").status_code == 401
    assert client.get("/api/v1/reports/export.csv").status_code == 401
    assert client.get("/api/v1/reports/export.pdf").status_code == 401

    headers, _, _ = _setup_user(client, "Cap User", "rep_cap@example.com")

    # > 366 days -> 413 Payload Too Large
    over_span = client.get(
        "/api/v1/reports/export.csv?start_date=2025-01-01&end_date=2026-12-31",
        headers=headers,
    )
    assert over_span.status_code == 413

    over_span_pdf = client.get(
        "/api/v1/reports/export.pdf?start_date=2025-01-01&end_date=2026-12-31",
        headers=headers,
    )
    assert over_span_pdf.status_code == 413


def test_tc14_csv_escaping_reconciliation_pdf_and_isolation(tmp_path):
    app = create_app(
        "testing",
        config_overrides={"DATABASE_PATH": str(tmp_path / "reports_tc14.db")},
    )
    client = app.test_client()

    headers_a, cats_a, user_a_id = _setup_user(
        client, "User A", "rep_a@example.com"
    )
    headers_b, cats_b, _ = _setup_user(client, "User B", "rep_b@example.com")

    sal_a = next(c for c in cats_a if c["name"] == "Salary")
    groc_a = next(c for c in cats_a if c["name"] == "Groceries")
    sal_b = next(c for c in cats_b if c["name"] == "Salary")

    assert (
        client.post(
            "/api/v1/income",
            headers=headers_a,
            json={
                "title": "Monthly Salary",
                "amount": "50000.00",
                "category_id": sal_a["id"],
                "date": "2026-12-01",
                "payment_method": "bank_transfer",
            },
        ).status_code
        == 201
    )
    assert (
        client.post(
            "/api/v1/expenses",
            headers=headers_a,
            json={
                "title": '=SUM(A1), "Fresh" Foods',
                "amount": "2450.50",
                "category_id": groc_a["id"],
                "date": "2026-12-03",
                "payment_method": "upi",
                "description": "Line 1\nLine 2, notes",
            },
        ).status_code
        == 201
    )
    # User B record must NEVER appear in User A's reports/exports
    assert (
        client.post(
            "/api/v1/income",
            headers=headers_b,
            json={
                "title": "User B Secret Salary",
                "amount": "99999.00",
                "category_id": sal_b["id"],
                "date": "2026-12-02",
                "payment_method": "bank_transfer",
            },
        ).status_code
        == 201
    )

    # Summary & Category reports reconcile
    sum_resp = client.get(
        "/api/v1/reports/summary?start_date=2026-12-01&end_date=2026-12-31",
        headers=headers_a,
    )
    assert sum_resp.status_code == 200
    sum_data = sum_resp.get_json()["data"]
    assert sum_data["income"] == "50000.00"
    assert sum_data["expenses"] == "2450.50"
    assert sum_data["net_savings"] == "47549.50"

    cat_resp = client.get(
        "/api/v1/reports/categories?start_date=2026-12-01&end_date=2026-12-31&type=expense",
        headers=headers_a,
    )
    assert cat_resp.status_code == 200
    assert cat_resp.get_json()["data"]["total"] == "2450.50"

    # TC-14: CSV export escapes commas, quotes, newlines, formula prefixes, and isolates owner
    csv_resp = client.get(
        "/api/v1/reports/export.csv?start_date=2026-12-01&end_date=2026-12-31",
        headers=headers_a,
    )
    assert csv_resp.status_code == 200
    assert csv_resp.mimetype == "text/csv"
    assert "attachment;" in csv_resp.headers["Content-Disposition"]

    csv_text = csv_resp.get_data(as_text=True)
    assert "User B Secret Salary" not in csv_text

    parsed = list(csv.reader(io.StringIO(csv_text)))
    assert parsed[0] == [
        "Date",
        "Type",
        "Category",
        "Title",
        "Amount",
        "Currency",
        "Payment Method",
        "Description",
    ]
    expense_row = parsed[1]
    assert expense_row[3] == '\'=SUM(A1), "Fresh" Foods'
    assert expense_row[7] == "Line 1\nLine 2, notes"
    assert ["SUMMARY", "net", "", "Net Savings", "47549.50", "INR", "", ""] in parsed

    # Row-count cap enforcement -> 413
    with app.app_context():
        with pytest.raises(PayloadTooLargeError):
            report_service.export_csv(
                user_a_id,
                {"start_date": "2026-12-01", "end_date": "2026-12-31"},
                max_rows=1,
            )

    # PDF export returns valid %PDF- bytes
    pdf_resp = client.get(
        "/api/v1/reports/export.pdf?start_date=2026-12-01&end_date=2026-12-31",
        headers=headers_a,
    )
    assert pdf_resp.status_code == 200
    assert pdf_resp.mimetype == "application/pdf"
    assert "attachment;" in pdf_resp.headers["Content-Disposition"]
    assert pdf_resp.data.startswith(b"%PDF-")
