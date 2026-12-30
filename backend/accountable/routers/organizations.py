from fastapi import APIRouter, Response
from sqlalchemy import delete, insert, select, update

from .. import queries, rules
from ..db import contacts, deals, get_engine, organizations
from ..errors import not_found
from ..schemas import PathId, OrganizationCreate, OrganizationUpdate

router = APIRouter(prefix="/organizations", tags=["organizations"])


def _exists(conn, org_id: int) -> None:
    if conn.execute(select(organizations.c.id).where(organizations.c.id == org_id)).first() is None:
        raise not_found("organization")


def _one(conn, org_id: int) -> dict:
    rows = queries.organization_rows(conn, organizations.c.id == org_id)
    if not rows:
        raise not_found("organization")
    return rows[0]


@router.get("")
def list_organizations():
    with get_engine().connect() as conn:
        return queries.organization_rows(conn)


@router.post("", status_code=201)
def create_organization(body: OrganizationCreate):
    at = rules.now()
    with get_engine().begin() as conn:
        org_id = conn.execute(
            insert(organizations).values(**body.model_dump(), created_at=at, updated_at=at)
        ).inserted_primary_key[0]
        return _one(conn, org_id)


@router.get("/{org_id}")
def get_organization(org_id: PathId):
    with get_engine().connect() as conn:
        org = _one(conn, org_id)
        org["contacts"] = queries.contact_rows(conn, contacts.c.organization_id == org_id)
        org["deals"] = queries.deal_rows(conn, deals.c.organization_id == org_id)
        org["timeline"] = queries.organization_timeline(conn, org_id)
        org["delete_impact"] = {
            "contacts": len(org["contacts"]),
            "deals": len(org["deals"]),
        }
        return org


@router.patch("/{org_id}")
def update_organization(org_id: PathId, body: OrganizationUpdate):
    data = body.model_dump(exclude_unset=True)
    with get_engine().begin() as conn:
        _exists(conn, org_id)
        if data:
            conn.execute(
                update(organizations)
                .where(organizations.c.id == org_id)
                .values(**data, updated_at=rules.now())
            )
        return _one(conn, org_id)


@router.delete("/{org_id}", status_code=204)
def delete_organization(org_id: PathId):
    with get_engine().begin() as conn:
        _exists(conn, org_id)
        conn.execute(delete(organizations).where(organizations.c.id == org_id))
    return Response(status_code=204)
