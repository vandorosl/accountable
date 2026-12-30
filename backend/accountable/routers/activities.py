from fastapi import APIRouter, Response
from sqlalchemy import delete, insert, select, update

from .. import queries, rules
from ..db import activities, contacts, deals, get_engine
from ..errors import invalid, not_found
from ..schemas import PathId, ActivityCreate, ActivityUpdate

router = APIRouter(prefix="/activities", tags=["activities"])


def _one(conn, activity_id: int) -> dict:
    row = (
        conn.execute(queries._activity_query().where(activities.c.id == activity_id))
        .mappings()
        .first()
    )
    if row is None:
        raise not_found("activity")
    return queries.activity_item(row, rules.today())


@router.post("", status_code=201)
def create_activity(body: ActivityCreate):
    data = body.model_dump()
    data["occurred_at"] = data["occurred_at"] or rules.now()
    if data["occurred_at"].tzinfo is not None:
        data["occurred_at"] = data["occurred_at"].astimezone().replace(tzinfo=None)
    at = rules.now()
    with get_engine().begin() as conn:
        if data["contact_id"] is not None and conn.execute(
            select(contacts.c.id).where(contacts.c.id == data["contact_id"])
        ).first() is None:
            raise invalid("contact_id", "That contact no longer exists.")
        if data["deal_id"] is not None and conn.execute(
            select(deals.c.id).where(deals.c.id == data["deal_id"])
        ).first() is None:
            raise invalid("deal_id", "That deal no longer exists.")
        activity_id = conn.execute(
            insert(activities).values(**data, created_at=at, updated_at=at)
        ).inserted_primary_key[0]
        return _one(conn, activity_id)


@router.patch("/{activity_id}")
def update_activity(activity_id: PathId, body: ActivityUpdate):
    data = body.model_dump(exclude_unset=True)
    for key in ("type", "occurred_at", "done"):
        if key in data and data[key] is None:
            data.pop(key)
    if data.get("occurred_at") is not None and data["occurred_at"].tzinfo is not None:
        data["occurred_at"] = data["occurred_at"].astimezone().replace(tzinfo=None)
    with get_engine().begin() as conn:
        _one(conn, activity_id)
        if data:
            conn.execute(
                update(activities)
                .where(activities.c.id == activity_id)
                .values(**data, updated_at=rules.now())
            )
        return _one(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: PathId):
    with get_engine().begin() as conn:
        _one(conn, activity_id)
        conn.execute(delete(activities).where(activities.c.id == activity_id))
    return Response(status_code=204)
