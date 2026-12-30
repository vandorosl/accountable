from fastapi import APIRouter

from .. import queries, rules
from ..db import get_engine

router = APIRouter(tags=["pipeline"])


def column_totals(cards: list[dict]) -> dict:
    return {
        "count": len(cards),
        "value_cents": sum(c["value_cents"] for c in cards),
        # The sum of the cards' own figures, so a column always adds up.
        "expected_revenue_cents": sum(
            rules.expected_cents(c["value_cents"], c["probability"]) for c in cards
        ),
    }


@router.get("/pipeline")
def get_pipeline():
    with get_engine().connect() as conn:
        rows = queries.deal_rows(conn)
    columns = []
    for stage in rules.STAGES:
        cards = sorted(
            (d for d in rows if d["stage"] == stage), key=lambda d: (d["position"], d["id"])
        )
        columns.append(
            {"stage": stage, "label": rules.STAGE_LABELS[stage], "deals": cards, **column_totals(cards)}
        )
    open_cards = [d for d in rows if d["stage"] in rules.OPEN_STAGES]
    return {"columns": columns, "open": column_totals(open_cards)}
