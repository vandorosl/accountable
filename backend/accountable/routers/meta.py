from fastapi import APIRouter

from .. import queries, rules
from ..db import get_engine

router = APIRouter(tags=["meta"])


@router.get("/meta")
def get_meta():
    with get_engine().connect() as conn:
        overdue = queries.overdue_summary(conn)
    return {
        "today": rules.today().isoformat(),
        "stages": [
            {
                "id": s,
                "label": rules.STAGE_LABELS[s],
                "probability": rules.DEFAULT_PROBABILITY[s],
                "open": s in rules.OPEN_STAGES,
            }
            for s in rules.STAGES
        ],
        "statuses": rules.STATUSES,
        "overdue": overdue,
    }
