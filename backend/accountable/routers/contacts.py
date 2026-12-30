from fastapi import APIRouter, Response
from sqlalchemy import delete, func, insert, select, update

from .. import queries, rules
from ..db import activities, contacts, deals, get_engine, organizations
from ..errors import ApiError, invalid, not_found
from ..schemas import PathId, ContactCreate, ContactUpdate, Status

router = APIRouter(prefix="/contacts", tags=["contacts"])

DUPLICATE = "Another contact already uses this email."


def _one(conn, contact_id: int) -> dict:
    rows = queries.contact_rows(conn, contacts.c.id == contact_id)
    if not rows:
        raise not_found("contact")
    return rows[0]


def _check(conn, data: dict, contact_id: int | None = None) -> None:
    email = data.get("email")
    if email:
        query = select(contacts.c.id).where(func.lower(contacts.c.email) == email)
        if contact_id is not None:
            query = query.where(contacts.c.id != contact_id)
        if conn.execute(query).first() is not None:
            raise ApiError(409, DUPLICATE, {"email": DUPLICATE})
    org_id = data.get("organization_id")
    if org_id is not None:
        if conn.execute(select(organizations.c.id).where(organizations.c.id == org_id)).first() is None:
            raise invalid("organization_id", "That organization no longer exists.")


@router.get("")
def list_contacts(status: Status | None = None):
    with get_engine().connect() as conn:
        return queries.contact_rows(conn, contacts.c.status == status if status else None)


@router.post("", status_code=201)
def create_contact(body: ContactCreate):
    data = body.model_dump()
    at = rules.now()
    with get_engine().begin() as conn:
        _check(conn, data)
        contact_id = conn.execute(
            insert(contacts).values(**data, created_at=at, updated_at=at)
        ).inserted_primary_key[0]
        return _one(conn, contact_id)


@router.get("/{contact_id}")
def get_contact(contact_id: PathId):
    with get_engine().connect() as conn:
        contact = _one(conn, contact_id)
        contact["deals"] = queries.deal_rows(conn, deals.c.main_contact_id == contact_id)
        contact["timeline"] = queries.contact_timeline(conn, contact_id)
        contact["delete_impact"] = {
            "deals": len(contact["deals"]),
            "activities": queries.count(conn, activities, activities.c.contact_id == contact_id),
        }
        return contact


@router.patch("/{contact_id}")
def update_contact(contact_id: PathId, body: ContactUpdate):
    data = body.model_dump(exclude_unset=True)
    with get_engine().begin() as conn:
        _one(conn, contact_id)
        if data.get("status", "x") is None:
            data.pop("status")
        _check(conn, data, contact_id)
        if data:
            conn.execute(
                update(contacts)
                .where(contacts.c.id == contact_id)
                .values(**data, updated_at=rules.now())
            )
        return _one(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: PathId):
    with get_engine().begin() as conn:
        _one(conn, contact_id)
        conn.execute(delete(contacts).where(contacts.c.id == contact_id))
    return Response(status_code=204)
