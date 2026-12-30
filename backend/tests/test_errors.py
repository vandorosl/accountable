"""Bad input and unknown addresses get a clear answer in the one error shape, never a 500."""

import threading

import pytest
from fastapi.testclient import TestClient

from accountable import rules


@pytest.mark.parametrize(
    "path,body,field",
    [
        ("/api/organizations", {"name": 123}, "name"),
        ("/api/organizations", {"name": "Acme", "website": 5}, "website"),
        ("/api/contacts", {"name": "Pat", "email": 5}, "email"),
        ("/api/contacts", {"name": "Pat", "phone": True}, "phone"),
    ],
)
def test_a_number_in_a_text_field_is_a_422(client, path, body, field):
    r = client.post(path, json=body)
    assert r.status_code == 422
    assert r.json()["fields"][field] == "Enter text."


def test_a_number_as_an_activity_description_is_a_422(client, make):
    contact = make.contact()
    r = client.post("/api/activities", json={"description": 7, "contact_id": contact["id"]})
    assert r.status_code == 422
    assert r.json()["fields"]["description"] == "Enter text."


def test_a_value_too_big_is_a_422(client, make):
    org = make.org()
    r = client.post(
        "/api/deals", json={"name": "x", "organization_id": org["id"], "value_cents": 10**20}
    )
    assert r.status_code == 422
    assert r.json()["fields"]["value_cents"] == "Enter a value under $10 trillion."


def test_an_id_too_big_in_a_body_is_a_422(client):
    r = client.post("/api/deals", json={"name": "x", "organization_id": 10**20})
    assert r.status_code == 422
    assert r.json()["fields"]["organization_id"] == "That number is too large."


@pytest.mark.parametrize("path", ["/api/deals/100000000000000000000", "/api/deals/abc"])
def test_an_id_that_cant_exist_in_the_path_is_a_404(client, path):
    r = client.get(path)
    assert r.status_code == 404
    assert r.json() == {"detail": "That deal doesn't exist. It may have been deleted.", "fields": {}}


def test_unknown_paths_and_methods_use_the_error_shape(client):
    r = client.get("/api/nothing-here")
    assert r.status_code == 404
    assert r.json() == {"detail": "There's nothing at this address.", "fields": {}}
    r = client.put("/api/deals")
    assert r.status_code == 405
    assert r.json() == {"detail": "This address doesn't accept that kind of request.", "fields": {}}


def test_requests_for_another_host_are_refused():
    from accountable.main import app

    with TestClient(app, base_url="http://evil.example") as c:
        assert c.get("/api/meta").status_code == 400
    with TestClient(app, base_url="http://127.0.0.1:8000") as c:
        assert c.get("/api/meta").status_code == 200


def test_expected_revenue_rounds_halves_up():
    assert rules.expected_cents(250, 1) == 3
    assert rules.expected_cents(350, 1) == 4


def test_a_column_total_is_the_sum_of_its_cards(client, make):
    for _ in range(2):
        make.deal(value_cents=250, probability=1)
    new = client.get("/api/pipeline").json()["columns"][0]
    assert new["expected_revenue_cents"] == sum(d["expected_revenue_cents"] for d in new["deals"]) == 6


def test_moves_at_the_same_time_keep_positions_unique(client, make):
    org = make.org()
    ids = [make.deal(name=f"D{i}", org=org)["id"] for i in range(8)]
    errors = []

    def move(deal_id):
        r = client.post(f"/api/deals/{deal_id}/move", json={"stage": "qualified", "index": 0})
        if r.status_code != 200:
            errors.append(r.status_code)

    threads = [threading.Thread(target=move, args=(i,)) for i in ids]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert errors == []
    column = client.get("/api/pipeline").json()["columns"][1]["deals"]
    assert sorted(d["position"] for d in column) == list(range(len(ids)))
