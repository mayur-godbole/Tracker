"""Validation helpers for transaction payloads and ledger query parameters."""

from __future__ import annotations

from typing import Any

from app.errors import BadRequestError, ValidationError
from app.utils.date_utils import parse_iso_date, validate_date_range
from app.utils.money import parse_amount_to_minor

ALLOWED_TRANSACTION_TYPES = {"income", "expense"}
ALLOWED_PAYMENT_METHODS = {
    "cash",
    "card",
    "upi",
    "bank_transfer",
    "wallet",
    "other",
}
ALLOWED_SORT_FIELDS = {"date", "amount", "title", "created_at"}
ALLOWED_SORT_ORDERS = {"asc", "desc"}
MAX_PAGE_SIZE = 100
MAX_SEARCH_LEN = 100


def _require_dict(payload: Any) -> dict[str, Any]:
    if not isinstance(payload, dict):
        raise BadRequestError("Request body must be a JSON object.")
    return payload


def _parse_int_param(raw: Any, field: str) -> int:
    try:
        return int(str(raw).strip())
    except (TypeError, ValueError) as exc:
        raise BadRequestError(
            f"Invalid integer parameter for '{field}'.",
            errors=[
                {
                    "field": field,
                    "code": "invalid_integer",
                    "message": f"{field} must be an integer.",
                }
            ],
        ) from exc


def validate_transaction_list_query(
    args: Any, *, forced_type: str | None = None
) -> dict[str, Any]:
    """Validate pagination, filters, search, and allowlisted sorting."""
    page = _parse_int_param(args.get("page", 1), "page")
    if page < 1:
        raise BadRequestError(
            "Invalid page parameter.",
            errors=[
                {
                    "field": "page",
                    "code": "invalid_range",
                    "message": "page must be at least 1.",
                }
            ],
        )

    page_size = _parse_int_param(args.get("page_size", 20), "page_size")
    if page_size < 1 or page_size > MAX_PAGE_SIZE:
        raise BadRequestError(
            f"page_size must be between 1 and {MAX_PAGE_SIZE}.",
            errors=[
                {
                    "field": "page_size",
                    "code": "invalid_range",
                    "message": f"page_size must be between 1 and {MAX_PAGE_SIZE}.",
                }
            ],
        )

    tx_type = forced_type
    if tx_type is None:
        raw_type = args.get("type")
        if raw_type not in (None, ""):
            if raw_type not in ALLOWED_TRANSACTION_TYPES:
                raise BadRequestError(
                    "Invalid transaction type filter.",
                    errors=[
                        {
                            "field": "type",
                            "code": "invalid_enum",
                            "message": "type must be 'income' or 'expense'.",
                        }
                    ],
                )
            tx_type = raw_type

    category_id: int | None = None
    raw_cat = args.get("category_id")
    if raw_cat not in (None, ""):
        category_id = _parse_int_param(raw_cat, "category_id")
        if category_id <= 0:
            raise BadRequestError(
                "Invalid category_id filter.",
                errors=[
                    {
                        "field": "category_id",
                        "code": "invalid_id",
                        "message": "category_id must be a positive integer.",
                    }
                ],
            )

    payment_method: str | None = None
    raw_pm = args.get("payment_method")
    if raw_pm not in (None, ""):
        if raw_pm not in ALLOWED_PAYMENT_METHODS:
            raise BadRequestError(
                "Invalid payment_method filter.",
                errors=[
                    {
                        "field": "payment_method",
                        "code": "invalid_enum",
                        "message": "Unsupported payment_method.",
                    }
                ],
            )
        payment_method = raw_pm

    search: str | None = None
    raw_search = args.get("search")
    if isinstance(raw_search, str):
        trimmed = raw_search.strip()
        if len(trimmed) > MAX_SEARCH_LEN:
            raise BadRequestError(
                f"search cannot exceed {MAX_SEARCH_LEN} characters.",
                errors=[
                    {
                        "field": "search",
                        "code": "invalid_length",
                        "message": f"search cannot exceed {MAX_SEARCH_LEN} characters.",
                    }
                ],
            )
        if trimmed:
            search = trimmed

    start_date, end_date = validate_date_range(
        args.get("start_date"), args.get("end_date")
    )

    sort_by = (args.get("sort_by") or "date").strip()
    if sort_by not in ALLOWED_SORT_FIELDS:
        raise BadRequestError(
            "Unsupported sort_by field.",
            errors=[
                {
                    "field": "sort_by",
                    "code": "invalid_sort",
                    "message": "sort_by must be one of date, amount, title, created_at.",
                }
            ],
        )

    sort_order = (args.get("sort_order") or "desc").strip().lower()
    if sort_order not in ALLOWED_SORT_ORDERS:
        raise BadRequestError(
            "Unsupported sort_order.",
            errors=[
                {
                    "field": "sort_order",
                    "code": "invalid_sort",
                    "message": "sort_order must be 'asc' or 'desc'.",
                }
            ],
        )

    return {
        "page": page,
        "page_size": page_size,
        "search": search,
        "type": tx_type,
        "category_id": category_id,
        "payment_method": payment_method,
        "start_date": start_date,
        "end_date": end_date,
        "sort_by": sort_by,
        "sort_order": sort_order,
    }


def validate_create_transaction_payload(
    payload: Any,
    *,
    currency: str = "INR",
    forced_type: str | None = None,
) -> dict[str, Any]:
    """Validate POST /transactions, /income, or /expenses payload."""
    data = _require_dict(payload)
    errors: list[dict[str, str]] = []

    raw_title = data.get("title")
    title = raw_title.strip() if isinstance(raw_title, str) else ""
    if not title or len(title) > 100:
        errors.append(
            {
                "field": "title",
                "code": "invalid_length",
                "message": "Title must be between 1 and 100 characters.",
            }
        )

    amount_minor = 0
    try:
        amount_minor = parse_amount_to_minor(data.get("amount"), currency=currency)
    except ValidationError as exc:
        errors.extend(exc.errors)

    tx_type = forced_type or data.get("type")
    if tx_type not in ALLOWED_TRANSACTION_TYPES:
        errors.append(
            {
                "field": "type",
                "code": "invalid_enum",
                "message": "Transaction type must be 'income' or 'expense'.",
            }
        )

    raw_cat_id = data.get("category_id")
    category_id = 0
    if isinstance(raw_cat_id, bool) or raw_cat_id in (None, ""):
        errors.append(
            {
                "field": "category_id",
                "code": "required",
                "message": "Category is required.",
            }
        )
    else:
        try:
            category_id = int(str(raw_cat_id).strip())
            if category_id <= 0:
                raise ValueError
        except (TypeError, ValueError):
            errors.append(
                {
                    "field": "category_id",
                    "code": "invalid_id",
                    "message": "Category ID must be a positive integer.",
                }
            )

    tx_date = ""
    try:
        tx_date = parse_iso_date(data.get("date"), field="date")
    except ValidationError as exc:
        errors.extend(exc.errors)

    payment_method = data.get("payment_method")
    if payment_method not in ALLOWED_PAYMENT_METHODS:
        errors.append(
            {
                "field": "payment_method",
                "code": "invalid_enum",
                "message": "Select a valid payment method.",
            }
        )

    raw_desc = data.get("description", "")
    if raw_desc is None:
        raw_desc = ""
    if not isinstance(raw_desc, str):
        errors.append(
            {
                "field": "description",
                "code": "invalid_type",
                "message": "Description must be text.",
            }
        )
        description = ""
    else:
        description = raw_desc.strip()
        if len(description) > 500:
            errors.append(
                {
                    "field": "description",
                    "code": "invalid_length",
                    "message": "Description cannot exceed 500 characters.",
                }
            )

    if errors:
        raise ValidationError("Validation failed.", errors=errors)

    return {
        "title": title,
        "amount_minor": amount_minor,
        "currency": currency,
        "type": str(tx_type),
        "category_id": category_id,
        "date": tx_date,
        "payment_method": str(payment_method),
        "description": description,
    }


def validate_update_transaction_payload(
    payload: Any, *, currency: str = "INR"
) -> dict[str, Any]:
    """Validate PATCH /transactions/{id} partial update payload."""
    data = _require_dict(payload)
    allowed = {
        "title",
        "amount",
        "type",
        "category_id",
        "date",
        "payment_method",
        "description",
    }
    updates: dict[str, Any] = {}
    errors: list[dict[str, str]] = []

    if "title" in data:
        raw_title = data.get("title")
        title = raw_title.strip() if isinstance(raw_title, str) else ""
        if not title or len(title) > 100:
            errors.append(
                {
                    "field": "title",
                    "code": "invalid_length",
                    "message": "Title must be between 1 and 100 characters.",
                }
            )
        else:
            updates["title"] = title

    if "amount" in data:
        try:
            updates["amount_minor"] = parse_amount_to_minor(
                data.get("amount"), currency=currency
            )
        except ValidationError as exc:
            errors.extend(exc.errors)

    if "type" in data:
        tx_type = data.get("type")
        if tx_type not in ALLOWED_TRANSACTION_TYPES:
            errors.append(
                {
                    "field": "type",
                    "code": "invalid_enum",
                    "message": "Transaction type must be 'income' or 'expense'.",
                }
            )
        else:
            updates["type"] = tx_type

    if "category_id" in data:
        raw_cat_id = data.get("category_id")
        try:
            if isinstance(raw_cat_id, bool):
                raise ValueError
            cat_id = int(str(raw_cat_id).strip())
            if cat_id <= 0:
                raise ValueError
            updates["category_id"] = cat_id
        except (TypeError, ValueError):
            errors.append(
                {
                    "field": "category_id",
                    "code": "invalid_id",
                    "message": "Category ID must be a positive integer.",
                }
            )

    if "date" in data:
        try:
            updates["date"] = parse_iso_date(data.get("date"), field="date")
        except ValidationError as exc:
            errors.extend(exc.errors)

    if "payment_method" in data:
        pm = data.get("payment_method")
        if pm not in ALLOWED_PAYMENT_METHODS:
            errors.append(
                {
                    "field": "payment_method",
                    "code": "invalid_enum",
                    "message": "Select a valid payment method.",
                }
            )
        else:
            updates["payment_method"] = pm

    if "description" in data:
        raw_desc = data.get("description")
        if raw_desc is None:
            updates["description"] = ""
        elif not isinstance(raw_desc, str):
            errors.append(
                {
                    "field": "description",
                    "code": "invalid_type",
                    "message": "Description must be text.",
                }
            )
        else:
            desc = raw_desc.strip()
            if len(desc) > 500:
                errors.append(
                    {
                        "field": "description",
                        "code": "invalid_length",
                        "message": "Description cannot exceed 500 characters.",
                    }
                )
            else:
                updates["description"] = desc

    if errors:
        raise ValidationError("Validation failed.", errors=errors)

    if not any(k in data for k in allowed):
        raise BadRequestError("No valid updatable transaction fields provided.")

    return updates
