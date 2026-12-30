"""One error shape for the whole API: {"detail": "...", "fields": {...}}."""

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException


class ApiError(Exception):
    def __init__(self, status: int, detail: str, fields: dict[str, str] | None = None):
        self.status = status
        self.detail = detail
        self.fields = fields or {}


def not_found(kind: str) -> ApiError:
    return ApiError(404, f"That {kind} doesn't exist. It may have been deleted.")


def invalid(field: str, message: str) -> ApiError:
    return ApiError(422, "Please check the highlighted fields.", {field: message})


GENERIC = {
    "missing": "This is required.",
    "int_parsing": "Enter a whole number.",
    "int_type": "Enter a whole number.",
    "int_from_float": "Enter a whole number.",
    "date_from_datetime_parsing": "Enter a date.",
    "date_parsing": "Enter a date.",
    "datetime_parsing": "Enter a date and time.",
    "datetime_from_date_parsing": "Enter a date and time.",
    "literal_error": "Choose one of the options.",
    "bool_parsing": "Choose yes or no.",
    "string_type": "Enter text.",
    "string_too_long": "That's too long. Keep it under 10,000 characters.",
    "less_than_equal": "That number is too large.",
}

# The record each id in a path names, for a 404 when the id can't exist.
PATH_KINDS = {
    "org_id": "organization",
    "contact_id": "contact",
    "deal_id": "deal",
    "activity_id": "activity",
}


def _message(error: dict) -> tuple[str, str]:
    loc = [str(p) for p in error.get("loc", []) if p not in ("body",)]
    field = loc[-1] if loc else "form"
    if error.get("type") == "value_error":
        text = str(error.get("ctx", {}).get("error", error.get("msg", "")))
        if "|" in text:  # model-level rules name their field: "field|message"
            field, text = text.split("|", 1)
        return field, text
    return field, GENERIC.get(error.get("type", ""), "Check this value.")


async def validation_handler(_request: Request, exc: RequestValidationError):
    errors = exc.errors()
    for error in errors:
        loc = error.get("loc", ())
        if len(loc) == 2 and loc[0] == "path":
            # /deals/abc or an id too big to store: no such record.
            missing = not_found(PATH_KINDS.get(str(loc[1]), "record"))
            return await api_error_handler(_request, missing)
    fields: dict[str, str] = {}
    for error in errors:
        field, text = _message(error)
        fields.setdefault(field, text)
    return JSONResponse(
        status_code=422,
        content={"detail": "Please check the highlighted fields.", "fields": fields},
    )


async def api_error_handler(_request: Request, exc: ApiError):
    return JSONResponse(
        status_code=exc.status, content={"detail": exc.detail, "fields": exc.fields}
    )


HTTP_DETAILS = {
    404: "There's nothing at this address.",
    405: "This address doesn't accept that kind of request.",
}


async def http_error_handler(_request: Request, exc: HTTPException):
    """Unknown paths and methods answer in the same shape as every other error."""
    detail = HTTP_DETAILS.get(exc.status_code, str(exc.detail))
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": detail, "fields": {}},
        headers=getattr(exc, "headers", None),
    )
