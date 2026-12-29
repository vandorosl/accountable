"""Request models and their validation rules. Messages are shown to people as they are."""

from datetime import date, datetime
from typing import Literal

from email_validator import EmailNotValidError, validate_email
from pydantic import BaseModel, ConfigDict, field_validator, model_validator

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]


class Model(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="ignore")


def _required_text(value: str | None, message: str) -> str:
    if value is None or not value.strip():
        raise ValueError(message)
    return value.strip()


def _optional_text(value: str | None) -> str | None:
    if value is None:
        return None
    value = value.strip()
    return value or None


def _email(value: str | None) -> str | None:
    value = _optional_text(value)
    if value is None:
        return None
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
    organization_id: int | None = None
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
    organization_id: int | None = None
    main_contact_id: int | None = None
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
    index: int = 0


# Activities


class ActivityCreate(Model):
    type: ActivityType = "note"
    contact_id: int | None = None
    deal_id: int | None = None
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
