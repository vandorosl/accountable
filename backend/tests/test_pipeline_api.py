def test_pipeline_columns_and_totals(client, make):
    org = make.org()
    make.deal("N", org=org, value_cents=1_000_00)
    make.deal("P", org=org, value_cents=2_000_00, stage="proposal")
    won = make.deal("W", org=org, value_cents=9_000_00)
    client.post(f"/api/deals/{won['id']}/move", json={"stage": "won", "index": 0})
    p = client.get("/api/pipeline").json()
    assert [c["stage"] for c in p["columns"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    proposal = p["columns"][2]
    assert (proposal["count"], proposal["value_cents"], proposal["expected_revenue_cents"]) == (1, 2_000_00, 800_00)
    assert p["open"] == {"count": 2, "value_cents": 3_000_00, "expected_revenue_cents": 850_00}
    assert p["columns"][4]["value_cents"] == 9_000_00
