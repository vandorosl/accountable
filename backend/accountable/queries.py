"""Shared reads: rows for the lists, timelines, and delete-impact counts."""

from datetime import date

from sqlalchemy import and_, func, or_, select
from sqlalchemy.engine import Connection

from . import rules
from .db import activities, contacts, deals, organizations, stage_changes


def iso(value) -> str | None:
    return value.isoformat() if value is not None else None


def ref(id_, name):
    return {"id": id_, "name": name} if id_ is not None else None


# Lists


def organization_rows(conn: Connection, where=None) -> list[dict]:
    contact_count = (
        select(func.count())
        .where(contacts.c.organization_id == organizations.c.id)
        .scalar_subquery()
    )
    open_deals = (
        select(func.count())
        .where(
            deals.c.organization_id == organizations.c.id,
            deals.c.stage.in_(rules.OPEN_STAGES),
        )
        .scalar_subquery()
    )
    query = select(
        organizations, contact_count.label("contact_count"), open_deals.label("open_deal_count")
    ).order_by(organizations.c.name)
    if where is not None:
        query = query.where(where)
    return [
        {
            "id": r["id"],
            "name": r["name"],
            "website": r["website"],
            "industry": r["industry"],
            "notes": r["notes"],
            "contact_count": r["contact_count"],
            "open_deal_count": r["open_deal_count"],
            "created_at": iso(r["created_at"]),
        }
        for r in conn.execute(query).mappings()
    ]


def contact_rows(conn: Connection, where=None) -> list[dict]:
    query = (
        select(contacts, organizations.c.name.label("organization_name"))
        .select_from(contacts.outerjoin(organizations))
        .order_by(contacts.c.name)
    )
    if where is not None:
        query = query.where(where)
    return [
        {
            "id": r["id"],
            "name": r["name"],
            "email": r["email"],
            "phone": r["phone"],
            "job_title": r["job_title"],
            "status": r["status"],
            "organization": ref(r["organization_id"], r["organization_name"]),
            "created_at": iso(r["created_at"]),
        }
        for r in conn.execute(query).mappings()
    ]


def deal_rows(conn: Connection, where=None) -> list[dict]:
    main_contact = contacts.alias("main_contact")
    query = (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            main_contact.c.name.label("contact_name"),
        )
        .select_from(
            deals.outerjoin(organizations).outerjoin(
                main_contact, deals.c.main_contact_id == main_contact.c.id
            )
        )
        .order_by(deals.c.stage, deals.c.position, deals.c.id)
    )
    if where is not None:
        query = query.where(where)
    on = rules.today()
    return [deal_dict(r, on) for r in conn.execute(query).mappings()]


def deal_dict(r, on: date) -> dict:
    return {
        "id": r["id"],
        "name": r["name"],
        "organization": ref(r["organization_id"], r["organization_name"]),
        "main_contact": ref(r["main_contact_id"], r["contact_name"]),
        "stage": r["stage"],
        "position": r["position"],
        "value_cents": r["value_cents"],
        "probability": r["probability"],
        "expected_revenue_cents": rules.expected_cents(r["value_cents"], r["probability"]),
        "close_date": iso(r["close_date"]),
        "late": rules.is_late(r["stage"], r["close_date"], on),
        "created_at": iso(r["created_at"]),
    }


# Timelines


def _activity_query():
    return (
        select(
            activities,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
        )
        .select_from(
            activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
                deals, activities.c.deal_id == deals.c.id
            )
        )
    )


def activity_item(r, on: date) -> dict:
    return {
        "kind": "activity",
        "id": r["id"],
        "type": r["type"],
        "description": r["description"],
        "at": iso(r["occurred_at"]),
        "follow_up_date": iso(r["follow_up_date"]),
        "done": bool(r["done"]),
        "follow_up_state": rules.follow_up_state(r["follow_up_date"], bool(r["done"]), on),
        "contact": ref(r["contact_id"], r["contact_name"]),
        "deal": ref(r["deal_id"], r["deal_name"]),
    }


def stage_change_item(r) -> dict:
    return {
        "kind": "stage_change",
        "id": r["id"],
        "from_stage": r["from_stage"],
        "to_stage": r["to_stage"],
        "at": iso(r["changed_at"]),
        "deal": ref(r["deal_id"], r["deal_name"]),
    }


def _stage_change_query():
    return select(stage_changes, deals.c.name.label("deal_name")).select_from(
        stage_changes.join(deals)
    )


def timeline(
    conn: Connection, activity_where=None, stage_where=None, limit: int | None = None
) -> list[dict]:
    on = rules.today()
    items: list[dict] = []
    if activity_where is not None:
        query = _activity_query().where(activity_where)
        items += [activity_item(r, on) for r in conn.execute(query).mappings()]
    if stage_where is not None:
        query = _stage_change_query().where(stage_where)
        items += [stage_change_item(r) for r in conn.execute(query).mappings()]
    # Newest first; at the same moment, stage changes after activities, then by id.
    items.sort(key=lambda i: (i["at"], i["kind"] == "activity", i["id"]), reverse=True)
    return items[:limit] if limit else items


def organization_timeline(conn: Connection, org_id: int) -> list[dict]:
    contact_ids = select(contacts.c.id).where(contacts.c.organization_id == org_id)
    deal_ids = select(deals.c.id).where(deals.c.organization_id == org_id)
    return timeline(
        conn,
        or_(activities.c.contact_id.in_(contact_ids), activities.c.deal_id.in_(deal_ids)),
        stage_changes.c.deal_id.in_(deal_ids),
    )


def contact_timeline(conn: Connection, contact_id: int) -> list[dict]:
    deal_ids = select(deals.c.id).where(deals.c.main_contact_id == contact_id)
    return timeline(
        conn,
        or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(deal_ids)),
    )


def deal_timeline(conn: Connection, deal_id: int) -> list[dict]:
    return timeline(conn, activities.c.deal_id == deal_id, stage_changes.c.deal_id == deal_id)


def recent_activity(conn: Connection, limit: int = 12) -> list[dict]:
    return timeline(conn, activities.c.id.isnot(None), stage_changes.c.id.isnot(None), limit)


# Follow-ups


def follow_ups(conn: Connection) -> list[dict]:
    on = rules.today()
    horizon = on.fromordinal(on.toordinal() + rules.UPCOMING_DAYS)
    query = _activity_query().where(
        and_(
            activities.c.follow_up_date.isnot(None),
            activities.c.done.is_(False),
            activities.c.follow_up_date <= horizon,
        )
    ).order_by(activities.c.follow_up_date, activities.c.id)
    return [activity_item(r, on) for r in conn.execute(query).mappings()]


def overdue_summary(conn: Connection) -> dict:
    on = rules.today()
    row = conn.execute(
        select(func.count(), func.min(activities.c.follow_up_date)).where(
            activities.c.follow_up_date < on, activities.c.done.is_(False)
        )
    ).one()
    return {"count": row[0], "oldest": iso(row[1])}


# Delete impact


def count(conn: Connection, table, where) -> int:
    return conn.execute(select(func.count()).select_from(table).where(where)).scalar_one()
