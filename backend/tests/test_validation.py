import pytest


@pytest.mark.parametrize("path", ["/api/organizations", "/api/contacts"])
@pytest.mark.parametrize("name", ["", "   ", None])
def test_blank_names_are_refused(client, path, name):
    r = client.post(path, json={"name": name})
    assert r.status_code == 422
    assert "name" in r.json()["fields"]


def test_blank_deal_name_is_refused(client, make):
    org = make.org()
    r = client.post("/api/deals", json={"name": "  ", "organization_id": org["id"]})
    assert r.status_code == 422
    assert r.json()["fields"]["name"] == "Enter the deal's name."


def test_bad_email_is_refused_in_plain_words(client):
    r = client.post("/api/contacts", json={"name": "Sam", "email": "not-an-email"})
    assert r.status_code == 422
    assert r.json()["fields"]["email"] == "Enter an email address like name@company.com."


def test_empty_email_is_allowed(client):
    r = client.post("/api/contacts", json={"name": "Sam", "email": "  "})
    assert r.status_code == 201
    assert r.json()["email"] is None


def test_negative_value_is_refused(client, make):
    org = make.org()
    r = client.post("/api/deals", json={"name": "D", "organization_id": org["id"], "value_cents": -100})
    assert r.status_code == 422
    assert r.json()["fields"]["value_cents"] == "The value can't be negative."


@pytest.mark.parametrize("probability", [-1, 101])
def test_probability_out_of_range_is_refused(client, make, probability):
    org = make.org()
    r = client.post(
        "/api/deals", json={"name": "D", "organization_id": org["id"], "probability": probability}
    )
    assert r.status_code == 422
    assert "probability" in r.json()["fields"]


def test_deal_needs_an_organization_when_created(client):
    r = client.post("/api/deals", json={"name": "D"})
    assert r.status_code == 422
    assert r.json()["fields"]["organization_id"] == "Choose an organization."


def test_activity_needs_exactly_one_link(client, make):
    contact = make.contact()
    deal = make.deal()
    none = client.post("/api/activities", json={"description": "x"})
    both = client.post(
        "/api/activities", json={"description": "x", "contact_id": contact["id"], "deal_id": deal["id"]}
    )
    assert none.status_code == 422 and both.status_code == 422
    assert "contact_id" in none.json()["fields"]


def test_activity_needs_a_description(client, make):
    contact = make.contact()
    r = client.post("/api/activities", json={"description": " ", "contact_id": contact["id"]})
    assert r.status_code == 422
    assert r.json()["fields"]["description"] == "Describe what happened."


def test_text_is_trimmed(client):
    r = client.post("/api/organizations", json={"name": "  Acme  ", "website": "   "})
    assert r.json()["name"] == "Acme"
    assert r.json()["website"] is None


def test_unknown_status_is_refused(client):
    r = client.post("/api/contacts", json={"name": "Sam", "status": "vip"})
    assert r.status_code == 422
    assert r.json()["fields"]["status"] == "Choose one of the options."


def test_text_is_capped_at_10000_characters(client):
    """A huge field gets a message, not a stored megabyte (review N-20)."""
    r = client.post("/api/organizations", json={"name": "x" * 10_001})
    assert r.status_code == 422
    assert r.json()["fields"]["name"] == "That's too long. Keep it under 10,000 characters."
    assert client.post("/api/organizations", json={"name": "x" * 10_000}).status_code == 201
