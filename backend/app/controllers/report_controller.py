"""HTTP orchestration for reports and CSV/PDF export endpoints."""

from __future__ import annotations

from flask import Response, request
from flask_jwt_extended import get_jwt_identity

from app.services import report_service
from app.utils.response import success_response


def summary():
    user_id = int(get_jwt_identity())
    data = report_service.get_summary_report(user_id, request.args)
    return success_response("Summary report retrieved.", data=data)


def categories():
    user_id = int(get_jwt_identity())
    data = report_service.get_categories_report(user_id, request.args)
    return success_response("Category report retrieved.", data=data)


def export_csv():
    user_id = int(get_jwt_identity())
    csv_text, filename = report_service.export_csv(user_id, request.args)
    return Response(
        csv_text,
        status=200,
        mimetype="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
        },
    )


def export_pdf():
    user_id = int(get_jwt_identity())
    pdf_bytes, filename = report_service.export_pdf(user_id, request.args)
    return Response(
        pdf_bytes,
        status=200,
        mimetype="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
        },
    )
