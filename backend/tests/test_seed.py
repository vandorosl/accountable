from collections import Counter

from accountable.db import get_engine, recreate_database


def _load(client):
    recreate_database(seed=True)
    return {
        "orgs": client.get("/api/organizations").json(),
        "contacts": client.get("/api/contacts").json(),
        "deals": client.get("/api/deals").json(),
        "dash": client.get("/api/dashboard").json(),
    }


def test_seed_counts_and_spread(client):
    d = _load(client)
    assert len(d["orgs"]) == 15
    assert len({o["industry"] for o in d["orgs"]}) >= 6
    assert len(d["contacts"]) == 40
    assert Counter(c["status"] for c in d["contacts"]) == {"lead": 15, "qualified": 10, "customer": 15}
    assert sum(c["organization"] is None for c in d["contacts"]) == 3
    assert len({c["email"] for c in d["contacts"]}) == 40
    stages = Counter(x["stage"] for x in d["deals"])
    assert len(d["deals"]) == 30
    assert all(stages[s] >= 3 for s in ("new", "qualified", "proposal", "negotiation"))
    assert stages["won"] == 8 and stages["lost"] == 4
    assert sum(x["late"] for x in d["deals"]) == 3
    assert d["dash"]["follow_up_counts"] == {"overdue": 6, "upcoming": 6}
    months_with_closed = [m for m in d["dash"]["months"] if m["won_count"] or m["lost_count"]]
    assert len(months_with_closed) >= 8
    assert d["dash"]["funnel"][-1]["value_cents"] > 0


def test_seed_activities(client):
    _load(client)
    with get_engine().connect() as conn:
        from sqlalchemy import text

        assert conn.execute(text("SELECT count(*) FROM activities")).scalar() == 80
        assert conn.execute(text("SELECT count(*) FROM activities WHERE done")).scalar() == 12
        future = conn.execute(text("SELECT count(*) FROM activities WHERE occurred_at > '2026-06-16'")).scalar()
        assert future == 0


def test_new_database_is_seeded_on_start(tmp_path, monkeypatch):
    from accountable import db

    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "brand-new.db"))
    db.reset_engine()
    db.ensure_database()
    with db.get_engine().connect() as conn:
        from sqlalchemy import text

        assert conn.execute(text("SELECT count(*) FROM deals")).scalar() == 30


def test_seed_is_the_same_every_time(client):
    first = _load(client)
    second = _load(client)
    strip = lambda rows: [{k: v for k, v in r.items() if k != "created_at"} for r in rows]
    assert strip(first["deals"]) == strip(second["deals"])
    assert first["contacts"] == second["contacts"]
