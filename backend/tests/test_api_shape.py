def test_status_codes_and_error_shape(client, make):
    org = make.org()
    assert client.get("/api/organizations/999").status_code == 404
    body = client.get("/api/deals/999").json()
    assert set(body) == {"detail", "fields"}
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    r = client.post("/api/organizations", json={})
    assert r.status_code == 422 and set(r.json()) == {"detail", "fields"}
    assert r.json()["fields"]["name"]


def test_money_is_in_cents(make):
    deal = make.deal(value_cents=4_820_000)
    assert deal["value_cents"] == 4_820_000


def test_links_to_missing_records_are_refused(client, make):
    r = client.post("/api/contacts", json={"name": "X", "organization_id": 999})
    assert r.status_code == 422 and "organization_id" in r.json()["fields"]
    r = client.post("/api/activities", json={"description": "x", "deal_id": 999})
    assert r.status_code == 422


def test_meta(client):
    meta = client.get("/api/meta").json()
    assert meta["today"] == "2026-06-15"
    assert [s["probability"] for s in meta["stages"]] == [5, 20, 40, 70, 100, 0]
