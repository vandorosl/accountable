"""One error shape for the whole API: {"detail": "...", "fields": {...}}."""

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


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
    fields: dict[str, str] = {}
    for error in exc.errors():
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
