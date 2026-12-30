"""Dashboard figures against a small data set worked out by hand. Today is 2026-06-15."""

import pytest


def _move(client, deal, stage):
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": stage, "index": 0})


@pytest.fixture
def data(client, make):
    org = make.org()
    make.deal("A", org=org, value_cents=10_000_00)
    make.deal("B", org=org, value_cents=20_000_00, stage="proposal")
    make.deal("C", org=org, value_cents=30_000_00, stage="negotiation")
    w1 = make.deal("W1", org=org, value_cents=50_000_00)
    _move(client, w1, "won")
    w2 = make.deal("W2", org=org, value_cents=40_000_00, stage="qualified")
    _move(client, w2, "won")
    client.patch(f"/api/deals/{w2['id']}", json={"close_date": "2026-03-10"})
    l1 = make.deal("L1", org=org, value_cents=25_000_00)
    _move(client, l1, "negotiation")
    _move(client, l1, "lost")
    l2 = make.deal("L2", org=org, value_cents=5_000_00)
    _move(client, l2, "lost")
    client.patch(f"/api/deals/{l2['id']}", json={"close_date": "2025-01-10"})

    contact = make.contact()
    make.activity("Overdue", contact_id=contact["id"], follow_up_date="2026-06-10")
    make.activity("Upcoming", contact_id=contact["id"], follow_up_date="2026-06-20")
    make.activity("Later", contact_id=contact["id"], follow_up_date="2026-07-15")
    make.activity("Done", contact_id=contact["id"], follow_up_date="2026-06-01", done=True)
    return client.get("/api/dashboard").json()


def test_headline(data):
    h = data["headline"]
    assert h["open_pipeline_cents"] == 60_000_00
    assert h["open_count"] == 3
    assert h["expected_revenue_cents"] == 29_500_00
    assert h["won_this_month_cents"] == 50_000_00
    assert h["won_this_month_count"] == 1
    assert (h["won_12"], h["lost_12"], h["win_rate"]) == (2, 1, 67)


def test_months(data):
    months = data["months"]
    assert len(months) == 12
    assert months[0]["month"] == "2025-07" and months[-1]["month"] == "2026-06"
    by = {m["month"]: m for m in months}
    assert by["2026-06"]["won_cents"] == 50_000_00 and by["2026-06"]["lost_count"] == 1
    assert by["2026-03"]["won_cents"] == 40_000_00 and by["2026-03"]["won_count"] == 1
    assert sum(m["won_count"] for m in months) == 2


def test_pipeline_by_stage(data):
    rows = {r["stage"]: r for r in data["pipeline_by_stage"]}
    assert list(rows) == ["new", "qualified", "proposal", "negotiation"]
    assert rows["new"]["expected_revenue_cents"] == 500_00
    assert rows["qualified"]["count"] == 0
    assert rows["negotiation"]["value_cents"] == 30_000_00


def test_funnel_counts_furthest_stage_reached(data):
    values = {f["stage"]: f["value_cents"] // 100 for f in data["funnel"]}
    assert values == {
        "new": 180_000,
        "qualified": 165_000,
        "proposal": 165_000,
        "negotiation": 145_000,
        "won": 90_000,
    }


def test_follow_ups(data):
    assert [f["description"] for f in data["follow_ups"]] == ["Overdue", "Upcoming"]
    assert data["follow_up_counts"] == {"overdue": 1, "upcoming": 1}


def test_recent_activity_newest_first_and_limited(data):
    items = data["recent_activity"]
    assert len(items) == 12
    assert [i["at"] for i in items] == sorted((i["at"] for i in items), reverse=True)


def test_figures_change_when_deal_is_won(client, data):
    deal = next(d for d in client.get("/api/deals").json() if d["name"] == "C")
    _move(client, deal, "won")
    after = client.get("/api/dashboard").json()["headline"]
    assert after["won_this_month_cents"] == 80_000_00
    assert after["open_pipeline_cents"] == 30_000_00


def test_new_follow_up_appears(client, make, data):
    contact = make.contact("Another")
    make.activity("Fresh", contact_id=contact["id"], follow_up_date="2026-06-16")
    after = client.get("/api/dashboard").json()
    assert "Fresh" in [f["description"] for f in after["follow_ups"]]


def test_meta_overdue_summary(client, data):
    assert client.get("/api/meta").json()["overdue"] == {"count": 1, "oldest": "2026-06-10"}


def test_empty_dashboard(client):
    d = client.get("/api/dashboard").json()
    assert d["headline"]["win_rate"] is None
    assert d["follow_ups"] == [] and d["recent_activity"] == []


def test_win_rate_rounds_halves_up(client, make):
    """1 won and 7 lost is 12.5%, shown as 13% like every other figure (review N-21)."""
    org = make.org()
    make.deal("Won one", org=org, stage="won")
    for i in range(7):
        make.deal(f"Lost {i}", org=org, stage="lost")
    assert client.get("/api/dashboard").json()["headline"]["win_rate"] == 13
