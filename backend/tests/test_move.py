def _column(client, stage):
    cols = {c["stage"]: c for c in client.get("/api/pipeline").json()["columns"]}
    return [d["id"] for d in cols[stage]["deals"]], [d["position"] for d in cols[stage]["deals"]]


def _three(make):
    org = make.org()
    c = make.deal("C", org=org)
    b = make.deal("B", org=org)
    a = make.deal("A", org=org)
    return a["id"], b["id"], c["id"]  # column order: A, B, C


def test_move_within_column_reorders(client, make):
    a, b, c = _three(make)
    client.post(f"/api/deals/{a}/move", json={"stage": "new", "index": 2})
    ids, positions = _column(client, "new")
    assert ids == [b, c, a]
    assert positions == [0, 1, 2]


def test_move_across_columns_inserts_at_index(client, make):
    a, b, c = _three(make)
    org = make.org("Other")
    p1 = make.deal("P1", org=org, stage="proposal")["id"]
    p2 = make.deal("P2", org=org, stage="proposal")["id"]  # proposal order: P2, P1
    r = client.post(f"/api/deals/{b}/move", json={"stage": "proposal", "index": 1})
    assert r.json()["columns"] == {"proposal": [p2, b, p1], "new": [a, c]}
    assert _column(client, "proposal") == ([p2, b, p1], [0, 1, 2])
    assert _column(client, "new") == ([a, c], [0, 1])


def test_index_out_of_range_is_clamped(client, make):
    a, b, c = _three(make)
    client.post(f"/api/deals/{a}/move", json={"stage": "new", "index": 99})
    assert _column(client, "new")[0] == [b, c, a]
    client.post(f"/api/deals/{a}/move", json={"stage": "new", "index": -5})
    assert _column(client, "new")[0] == [a, b, c]


def test_move_unknown_deal_is_404(client):
    assert client.post("/api/deals/999/move", json={"stage": "new", "index": 0}).status_code == 404
