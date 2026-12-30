from fastapi import APIRouter, Response
from sqlalchemy import delete, select

from .. import queries, rules
from ..db import activities, contacts, deals, get_engine, organizations
from ..errors import invalid, not_found
from ..schemas import PathId, DealCreate, DealMove, DealUpdate

router = APIRouter(prefix="/deals", tags=["deals"])


def _current(conn, deal_id: int):
    row = conn.execute(select(deals).where(deals.c.id == deal_id)).mappings().first()
    if row is None:
        raise not_found("deal")
    return row


def _one(conn, deal_id: int) -> dict:
    rows = queries.deal_rows(conn, deals.c.id == deal_id)
    if not rows:
        raise not_found("deal")
    return rows[0]


def _check_links(conn, data: dict) -> None:
    org_id = data.get("organization_id")
    if org_id is not None and conn.execute(
        select(organizations.c.id).where(organizations.c.id == org_id)
    ).first() is None:
        raise invalid("organization_id", "That organization no longer exists.")
    contact_id = data.get("main_contact_id")
    if contact_id is not None and conn.execute(
        select(contacts.c.id).where(contacts.c.id == contact_id)
    ).first() is None:
        raise invalid("main_contact_id", "That contact no longer exists.")


@router.get("")
def list_deals():
    with get_engine().connect() as conn:
        return queries.deal_rows(conn)


@router.post("", status_code=201)
def create_deal(body: DealCreate):
    data = body.model_dump()
    with get_engine().begin() as conn:
        _check_links(conn, data)
        deal_id = rules.create_deal(conn, data)
        return _one(conn, deal_id)


@router.get("/{deal_id}")
def get_deal(deal_id: PathId):
    with get_engine().connect() as conn:
        deal = _one(conn, deal_id)
        deal["timeline"] = queries.deal_timeline(conn, deal_id)
        deal["delete_impact"] = {
            "activities": queries.count(conn, activities, activities.c.deal_id == deal_id)
        }
        return deal


@router.patch("/{deal_id}")
def update_deal(deal_id: PathId, body: DealUpdate):
    data = body.model_dump(exclude_unset=True)
    for key in ("name", "stage", "value_cents", "probability"):
        if key in data and data[key] is None:
            data.pop(key)
    with get_engine().begin() as conn:
        current = _current(conn, deal_id)
        # Concern 7: an organization can be changed but not cleared, unless there's none.
        if "organization_id" in data and data["organization_id"] is None:
            if current["organization_id"] is not None:
                raise invalid("organization_id", "Choose an organization.")
            data.pop("organization_id")
        _check_links(conn, data)
        rules.update_deal(conn, deal_id, data)
        return _one(conn, deal_id)


@router.post("/{deal_id}/move")
def move_deal(deal_id: PathId, body: DealMove):
    with get_engine().begin() as conn:
        _current(conn, deal_id)
        columns = rules.move_deal(conn, deal_id, body.stage, body.index)
        return {"deal": _one(conn, deal_id), "columns": columns}


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: PathId):
    with get_engine().begin() as conn:
        _current(conn, deal_id)
        conn.execute(delete(deals).where(deals.c.id == deal_id))
    return Response(status_code=204)
