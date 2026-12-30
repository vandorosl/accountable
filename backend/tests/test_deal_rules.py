from conftest import TODAY


def test_new_deal_takes_its_stage_default(make):
    assert make.deal(stage="proposal")["probability"] == 40
    assert make.deal(stage="new")["probability"] == 5


def test_new_deal_goes_to_top_of_its_column(client, make):
    org = make.org()
    first = make.deal("First", org=org)
    second = make.deal("Second", org=org)
    column = client.get("/api/pipeline").json()["columns"][0]["deals"]
    assert [d["id"] for d in column] == [second["id"], first["id"]]


def test_stage_change_sets_default_probability(client, make):
    deal = make.deal()
    r = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "negotiation", "index": 0})
    assert r.json()["deal"]["probability"] == 70


def test_hand_set_probability_is_kept_until_stage_changes(client, make):
    deal = make.deal(stage="proposal")
    client.patch(f"/api/deals/{deal['id']}", json={"probability": 55})
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "proposal", "index": 0})
    assert client.get(f"/api/deals/{deal['id']}").json()["probability"] == 55
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "negotiation", "index": 0})
    assert client.get(f"/api/deals/{deal['id']}").json()["probability"] == 70


def test_edit_with_new_stage_and_unchanged_probability_takes_default(client, make):
    deal = make.deal(stage="new")
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal", "probability": 5})
    assert r.json()["probability"] == 40
    assert r.json()["position"] == 0


def test_edit_with_new_stage_ignores_typed_probability(client, make):
    """Spec 3.4: an edit with a new stage does the same as a move."""
    deal = make.deal(stage="new")
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal", "probability": 33})
    assert r.json()["probability"] == 40


def test_edit_to_won_ignores_typed_close_date(client, make):
    deal = make.deal(stage="negotiation", close_date="2026-09-01")
    r = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "won", "close_date": "2026-08-01"}
    )
    assert r.json()["close_date"] == TODAY.isoformat()
    assert r.json()["probability"] == 100


def test_edit_without_stage_change_saves_probability_and_close_date(client, make):
    deal = make.deal(stage="proposal")
    r = client.patch(
        f"/api/deals/{deal['id']}",
        json={"stage": "proposal", "probability": 33, "close_date": "2026-08-01"},
    )
    assert r.json()["probability"] == 33
    assert r.json()["close_date"] == "2026-08-01"


def test_won_and_lost_set_close_date_to_today(client, make):
    for stage in ("won", "lost"):
        deal = make.deal(close_date="2026-09-01")
        r = client.post(f"/api/deals/{deal['id']}/move", json={"stage": stage, "index": 0})
        assert r.json()["deal"]["close_date"] == TODAY.isoformat()
        assert r.json()["deal"]["probability"] == (100 if stage == "won" else 0)


def test_close_date_can_be_edited_after_won(client, make):
    deal = make.deal()
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "index": 0})
    r = client.patch(f"/api/deals/{deal['id']}", json={"close_date": "2026-06-01"})
    assert r.json()["close_date"] == "2026-06-01"


def test_moving_back_to_open_keeps_close_date(client, make):
    deal = make.deal()
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "lost", "index": 0})
    r = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "proposal", "index": 0})
    assert r.json()["deal"]["close_date"] == TODAY.isoformat()


def test_organization_cannot_be_cleared_on_edit(client, make):
    deal = make.deal()
    r = client.patch(f"/api/deals/{deal['id']}", json={"organization_id": None})
    assert r.status_code == 422
    assert "organization_id" in r.json()["fields"]


def test_deal_without_organization_can_stay_without_one(client, make):
    org = make.org()
    deal = make.deal(org=org)
    client.delete(f"/api/organizations/{org['id']}")
    r = client.patch(f"/api/deals/{deal['id']}", json={"organization_id": None, "name": "Renamed"})
    assert r.status_code == 200
    assert r.json()["name"] == "Renamed"


def test_expected_revenue(make):
    deal = make.deal(value_cents=1_000_000, stage="proposal")
    assert deal["expected_revenue_cents"] == 400_000


def test_edit_to_another_open_stage_ignores_typed_close_date(client, make):
    """Spec 3.4: any stage change ignores a close date sent with it (review N-16)."""
    deal = make.deal(stage="new", close_date="2026-09-01")
    r = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "proposal", "close_date": "2026-08-01"}
    )
    assert r.json()["close_date"] == "2026-09-01"
    assert r.json()["stage"] == "proposal"
