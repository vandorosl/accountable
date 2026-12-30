from datetime import date

from fastapi import APIRouter
from sqlalchemy import select

from .. import queries, rules
from ..db import deals, get_engine, stage_changes
from .pipeline import column_totals

router = APIRouter(tags=["dashboard"])


def month_starts(on: date, count: int = 12) -> list[date]:
    """The first day of each of the last `count` months, oldest first, ending with this one."""
    months = []
    year, month = on.year, on.month
    for _ in range(count):
        months.append(date(year, month, 1))
        month -= 1
        if month == 0:
            year, month = year - 1, 12
    return list(reversed(months))


def month_key(d: date) -> str:
    return f"{d.year:04d}-{d.month:02d}"


def build_dashboard(conn) -> dict:
    on = rules.today()
    months = month_starts(on)
    window_start = months[0]
    keys = [month_key(m) for m in months]
    this_month = keys[-1]

    all_deals = conn.execute(select(deals)).mappings().all()
    history: dict[int, list[str]] = {}
    for deal_id, to_stage in conn.execute(select(stage_changes.c.deal_id, stage_changes.c.to_stage)):
        history.setdefault(deal_id, []).append(to_stage)

    open_deals = [d for d in all_deals if d["stage"] in rules.OPEN_STAGES]
    open_totals = column_totals(open_deals)

    by_month = {k: {"won_cents": 0, "won_count": 0, "lost_cents": 0, "lost_count": 0} for k in keys}
    for d in all_deals:
        if d["stage"] in rules.CLOSED_STAGES and d["close_date"] is not None:
            k = month_key(d["close_date"])
            if k in by_month:
                by_month[k][f"{d['stage']}_cents"] += d["value_cents"]
                by_month[k][f"{d['stage']}_count"] += 1

    won_12 = sum(m["won_count"] for m in by_month.values())
    lost_12 = sum(m["lost_count"] for m in by_month.values())
    # Halves round up, as everywhere else in the app (12.5% is 13%, not 12%).
    win_rate = (200 * won_12 + won_12 + lost_12) // (2 * (won_12 + lost_12)) if won_12 + lost_12 else None

    pipeline_by_stage = []
    for stage in rules.OPEN_STAGES:
        cards = [d for d in open_deals if d["stage"] == stage]
        pipeline_by_stage.append(
            {"stage": stage, "label": rules.STAGE_LABELS[stage], **column_totals(cards)}
        )

    funnel_values = {s: 0 for s in rules.REACH_ORDER}
    funnel_counts = {s: 0 for s in rules.REACH_ORDER}
    for d in all_deals:
        if d["created_at"].date() < window_start:
            continue
        furthest = rules.furthest_stage(d["stage"], history.get(d["id"], []))
        if furthest is None:
            continue
        for s in rules.REACH_ORDER[: rules.REACH_ORDER.index(furthest) + 1]:
            funnel_values[s] += d["value_cents"]
            funnel_counts[s] += 1
    funnel = [
        {
            "stage": s,
            "label": rules.STAGE_LABELS[s],
            "value_cents": funnel_values[s],
            "count": funnel_counts[s],
        }
        for s in rules.REACH_ORDER
    ]

    follow_ups = queries.follow_ups(conn)
    return {
        "today": on.isoformat(),
        "headline": {
            "open_pipeline_cents": open_totals["value_cents"],
            "open_count": open_totals["count"],
            "expected_revenue_cents": open_totals["expected_revenue_cents"],
            "won_this_month_cents": by_month[this_month]["won_cents"],
            "won_this_month_count": by_month[this_month]["won_count"],
            "win_rate": win_rate,
            "won_12": won_12,
            "lost_12": lost_12,
        },
        "months": [{"month": k, **by_month[k]} for k in keys],
        "pipeline_by_stage": pipeline_by_stage,
        "funnel": funnel,
        "follow_ups": follow_ups,
        "follow_up_counts": {
            "overdue": sum(1 for f in follow_ups if f["follow_up_state"] == "overdue"),
            "upcoming": sum(1 for f in follow_ups if f["follow_up_state"] == "upcoming"),
        },
        "recent_activity": queries.recent_activity(conn),
    }


@router.get("/dashboard")
def get_dashboard():
    with get_engine().connect() as conn:
        return build_dashboard(conn)
