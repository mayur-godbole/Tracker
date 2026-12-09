"""Report route definitions (/api/v1/reports)."""

from __future__ import annotations

from flask import Blueprint
from flask_jwt_extended import jwt_required

from app.controllers import report_controller

report_bp = Blueprint("reports", __name__, url_prefix="/api/v1/reports")


@report_bp.get("/summary")
@jwt_required()
def summary_route():
    return report_controller.summary()


@report_bp.get("/categories")
@jwt_required()
def categories_route():
    return report_controller.categories()


@report_bp.get("/export.csv")
@jwt_required()
def export_csv_route():
    return report_controller.export_csv()


@report_bp.get("/export.pdf")
@jwt_required()
def export_pdf_route():
    return report_controller.export_pdf()
