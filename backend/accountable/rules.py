"""Business rules: stages, probabilities, moving deals, and what's late or overdue."""

import os
from datetime import date, datetime, timedelta

from sqlalchemy import insert, select, update
from sqlalchemy.engine import Connection

from .db import deals, stage_changes

STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
OPEN_STAGES = ["new", "qualified", "proposal", "negotiation"]
CLOSED_STAGES = ["won", "lost"]
# The order used for "furthest stage reached". Lost isn't a stage reached.
REACH_ORDER = ["new", "qualified", "proposal", "negotiation", "won"]

STAGE_LABELS = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}
DEFAULT_PROBABILITY = {
    "new": 5,
    "qualified": 20,
    "proposal": 40,
    "negotiation": 70,
    "won": 100,
    "lost": 0,
}
STATUSES = ["lead", "qualified", "customer"]
UPCOMING_DAYS = 14


def today() -> date:
    """Today's local date. Tests can fix it with ACCOUNTABLE_TODAY=YYYY-MM-DD."""
    fixed = os.environ.get("ACCOUNTABLE_TODAY")
    if fixed:
        return date.fromisoformat(fixed)
    return date.today()


def now() -> datetime:
    """The current local time, on today()'s date."""
    current = datetime.now().replace(microsecond=0)
    return datetime.combine(today(), current.time())


def expected_cents(value_cents: int, probability: int) -> int:
    return round(value_cents * probability / 100)


def is_late(stage: str, close_date: date | None, on: date | None = None) -> bool:
    on = on or today()
    return stage in OPEN_STAGES and close_date is not None and close_date < on


def follow_up_state(
    follow_up_date: date | None, done: bool, on: date | None = None
) -> str | None:
    """'overdue', 'upcoming', 'later', or None when there's nothing to follow up."""
    if follow_up_date is None or done:
        return None
    on = on or today()
    if follow_up_date < on:
        return "overdue"
    if follow_up_date <= on + timedelta(days=UPCOMING_DAYS):
        return "upcoming"
    return "later"


def furthest_stage(current: str, history: list[str]) -> str | None:
    """The furthest stage, New to Won, this deal was ever in."""
    reached = [s for s in [current, *history] if s in REACH_ORDER]
    if not reached:
        return None
    return max(reached, key=REACH_ORDER.index)


def _column_ids(conn: Connection, stage: str, exclude: int | None = None) -> list[int]:
    rows = conn.execute(
        select(deals.c.id)
        .where(deals.c.stage == stage)
        .order_by(deals.c.position, deals.c.id)
    ).scalars()
    return [i for i in rows if i != exclude]


def _renumber(conn: Connection, ids: list[int]) -> None:
    for position, deal_id in enumerate(ids):
        conn.execute(update(deals).where(deals.c.id == deal_id).values(position=position))


def column_order(conn: Connection, stage: str) -> list[int]:
    return _column_ids(conn, stage)


def create_deal(conn: Connection, data: dict) -> int:
    """Insert a deal at the top of its column and record its first stage."""
    stage = data.get("stage") or "new"
    probability = data.get("probability")
    if probability is None:
        probability = DEFAULT_PROBABILITY[stage]
    at = now()
    values = {
        "name": data["name"],
        "organization_id": data.get("organization_id"),
        "main_contact_id": data.get("main_contact_id"),
        "stage": stage,
        "value_cents": data.get("value_cents", 0),
        "probability": probability,
        "close_date": data.get("close_date"),
        "position": 0,
        "created_at": data.get("created_at", at),
        "updated_at": data.get("created_at", at),
    }
    if stage in CLOSED_STAGES and values["close_date"] is None:
        values["close_date"] = today()
    deal_id = conn.execute(insert(deals).values(**values)).inserted_primary_key[0]
    _renumber(conn, [deal_id, *_column_ids(conn, stage, exclude=deal_id)])
    conn.execute(
        insert(stage_changes).values(
            deal_id=deal_id, from_stage=None, to_stage=stage, changed_at=values["created_at"]
        )
    )
    return deal_id


def move_deal(conn: Connection, deal_id: int, stage: str, index: int) -> dict:
    """Put a deal at `index` in `stage`'s column, and apply the stage-change rules.

    Returns the new order of the columns that changed.
    """
    deal = conn.execute(select(deals).where(deals.c.id == deal_id)).mappings().one()
    old_stage = deal["stage"]

    target = _column_ids(conn, stage, exclude=deal_id)
    index = max(0, min(index, len(target)))
    target.insert(index, deal_id)

    changes: dict = {"stage": stage}
    if stage != old_stage:
        changes["probability"] = DEFAULT_PROBABILITY[stage]
        changes["updated_at"] = now()
        if stage in CLOSED_STAGES:
            changes["close_date"] = today()
        conn.execute(
            insert(stage_changes).values(
                deal_id=deal_id, from_stage=old_stage, to_stage=stage, changed_at=now()
            )
        )
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**changes))
    _renumber(conn, target)

    orders = {stage: target}
    if stage != old_stage:
        source = _column_ids(conn, old_stage)
        _renumber(conn, source)
        orders[old_stage] = source
    return orders


def update_deal(conn: Connection, deal_id: int, data: dict) -> None:
    """Apply an edit. A new stage behaves like a move to the top of that column.

    A probability sent along with a new stage is kept only if it differs from the
    old one, which means the person set it by hand in the same edit.
    """
    deal = conn.execute(select(deals).where(deals.c.id == deal_id)).mappings().one()
    data = dict(data)
    new_stage = data.pop("stage", None)
    stage_changed = new_stage is not None and new_stage != deal["stage"]
    hand_probability = data.get("probability")

    if stage_changed:
        data.pop("probability", None)
        move_deal(conn, deal_id, new_stage, 0)
        if hand_probability is not None and hand_probability != deal["probability"]:
            data["probability"] = hand_probability
        if new_stage in CLOSED_STAGES and "close_date" in data:
            # Moving to Won or Lost sets today, unless a different date was typed.
            if data["close_date"] == deal["close_date"]:
                data.pop("close_date")
    if data:
        data["updated_at"] = now()
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**data))
