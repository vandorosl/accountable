"""The Accountable API."""

from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .db import ensure_database
from .errors import ApiError, api_error_handler, http_error_handler, validation_handler
from .routers import activities, contacts, dashboard, deals, meta, organizations, pipeline


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_database()
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)
app.add_exception_handler(RequestValidationError, validation_handler)
app.add_exception_handler(ApiError, api_error_handler)
app.add_exception_handler(HTTPException, http_error_handler)
# Only answer requests addressed to this computer, so a web page can't reach the
# API through DNS rebinding. The Vite proxy passes "localhost" through.
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])

api = APIRouter(prefix="/api")
for module in (organizations, contacts, deals, activities, pipeline, dashboard, meta):
    api.include_router(module.router)
app.include_router(api)
