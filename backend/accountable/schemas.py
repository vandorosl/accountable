"""Request models and their validation rules. Messages are shown to people as they are."""

from datetime import date, datetime
from typing import Annotated, Literal

from email_validator import EmailNotValidError, validate_email
from fastapi import Path
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]

# The largest whole number a browser holds exactly (2^53 - 1). It's also well inside
# what SQLite stores, so a bigger number gets a message instead of a server error.
MAX_INT = 2**53 - 1
# $10 trillion, in cents.
MAX_VALUE_CENTS = 10**15
# The longest text any field takes: room for long notes, but not megabytes.
MAX_TEXT = 10_000
Id = Annotated[int, Field(le=MAX_INT)]
# An id in a URL. One too big to exist answers 404 (see errors.validation_handler).
PathId = Annotated[int, Path(le=MAX_INT)]


class Model(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="ignore", str_max_length=MAX_TEXT)


# These run before type checking. Anything that isn't text is passed on unchanged,
# so the type check answers "Enter text." instead of the server failing.


def _required_text(value, message: str):
    if not isinstance(value, str) and value is not None:
        return value
    if value is None or not value.strip():
        raise ValueError(message)
    return value.strip()


def _optional_text(value):
    if not isinstance(value, str):
        return value
    value = value.strip()
    return value or None


def _email(value):
    value = _optional_text(value)
    if not isinstance(value, str):
        return value
    try:
        validate_email(value, check_deliverability=False)
    except EmailNotValidError:
        raise ValueError("Enter an email address like name@company.com.") from None
    return value.lower()


# Organizations


class OrganizationCreate(Model):
    name: str
    website: str | None = None
    industry: str | None = None
    notes: str | None = None

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, v):
        return _required_text(v, "Enter the organization's name.")

    @field_validator("website", "industry", "notes", mode="before")
    @classmethod
    def _optional(cls, v):
        return _optional_text(v)


class OrganizationUpdate(OrganizationCreate):
    name: str | None = None


# Contacts


class ContactCreate(Model):
    name: str
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: Id | None = None
    status: Status = "lead"

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, v):
        return _required_text(v, "Enter the contact's name.")

    @field_validator("email", mode="before")
    @classmethod
    def _email(cls, v):
        return _email(v)

    @field_validator("phone", "job_title", mode="before")
    @classmethod
    def _optional(cls, v):
        return _optional_text(v)


class ContactUpdate(ContactCreate):
    name: str | None = None
    status: Status | None = None


# Deals


class DealCreate(Model):
    name: str
    organization_id: Id | None = None
    main_contact_id: Id | None = None
    stage: Stage = "new"
    value_cents: int = 0
    probability: int | None = None
    close_date: date | None = None

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, v):
        return _required_text(v, "Enter the deal's name.")

    @field_validator("value_cents")
    @classmethod
    def _value(cls, v):
        if v is not None and v < 0:
            raise ValueError("The value can't be negative.")
        if v is not None and v > MAX_VALUE_CENTS:
            raise ValueError("Enter a value under $10 trillion.")
        return v

    @field_validator("probability")
    @classmethod
    def _probability(cls, v):
        if v is not None and not 0 <= v <= 100:
            raise ValueError("Enter a probability from 0% to 100%.")
        return v

    @model_validator(mode="after")
    def _organization_required(self):
        if type(self) is DealCreate and self.organization_id is None:
            raise ValueError("organization_id|Choose an organization.")
        return self


class DealUpdate(DealCreate):
    name: str | None = None
    stage: Stage | None = None
    value_cents: int | None = None


class DealMove(Model):
    stage: Stage
    index: Id = 0


# Activities


class ActivityCreate(Model):
    type: ActivityType = "note"
    contact_id: Id | None = None
    deal_id: Id | None = None
    description: str
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool = False

    @field_validator("description", mode="before")
    @classmethod
    def _description(cls, v):
        return _required_text(v, "Describe what happened.")

    @model_validator(mode="after")
    def _one_link(self):
        if type(self) is ActivityCreate and (self.contact_id is None) == (
            self.deal_id is None
        ):
            raise ValueError("contact_id|Log the activity on one contact or one deal.")
        return self


class ActivityUpdate(Model):
    type: ActivityType | None = None
    description: str | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool | None = None

    @field_validator("description", mode="before")
    @classmethod
    def _description(cls, v):
        return _required_text(v, "Describe what happened.")
