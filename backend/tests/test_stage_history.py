from accountable.rules import furthest_stage


def _changes(client, deal_id):
    return [
        (i["from_stage"], i["to_stage"])
        for i in reversed(client.get(f"/api/deals/{deal_id}").json()["timeline"])
        if i["kind"] == "stage_change"
    ]


def test_create_records_first_stage(client, make):
    deal = make.deal(stage="qualified")
    assert _changes(client, deal["id"]) == [(None, "qualified")]


def test_moves_and_edits_record_changes(client, make):
    deal = make.deal()
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "proposal", "index": 0})
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    assert _changes(client, deal["id"]) == [(None, "new"), ("new", "proposal"), ("proposal", "won")]


def test_move_within_column_records_nothing(client, make):
    deal = make.deal()
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "new", "index": 0})
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "new", "name": "Renamed"})
    assert _changes(client, deal["id"]) == [(None, "new")]


def test_furthest_stage():
    assert furthest_stage("lost", ["new", "qualified", "negotiation", "lost"]) == "negotiation"
    assert furthest_stage("qualified", ["new", "proposal", "qualified"]) == "proposal"
    assert furthest_stage("won", ["new"]) == "won"
    assert furthest_stage("lost", ["lost"]) is None
