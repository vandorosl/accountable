from sqlalchemy import text

from accountable.db import get_engine


def test_foreign_keys_are_on():
    with get_engine().connect() as conn:
        assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1


def test_deleting_organization_keeps_contacts_and_deals(client, make):
    org = make.org()
    contact = make.contact(organization_id=org["id"])
    deal = make.deal(org=org)
    impact = client.get(f"/api/organizations/{org['id']}").json()["delete_impact"]
    assert impact == {"contacts": 1, "deals": 1}
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/contacts/{contact['id']}").json()["organization"] is None
    assert client.get(f"/api/deals/{deal['id']}").json()["organization"] is None


def test_deleting_contact_keeps_deals_and_deletes_activities(client, make):
    contact = make.contact()
    deal = make.deal(main_contact_id=contact["id"])
    activity = make.activity(contact_id=contact["id"])
    deal_activity = make.activity(deal_id=deal["id"])
    impact = client.get(f"/api/contacts/{contact['id']}").json()["delete_impact"]
    assert impact == {"deals": 1, "activities": 1}
    client.delete(f"/api/contacts/{contact['id']}")
    assert client.get(f"/api/deals/{deal['id']}").json()["main_contact"] is None
    assert client.patch(f"/api/activities/{activity['id']}", json={"done": True}).status_code == 404
    assert client.patch(f"/api/activities/{deal_activity['id']}", json={"done": True}).status_code == 200


def test_deleting_deal_deletes_activities_and_history(client, make):
    deal = make.deal()
    activity = make.activity(deal_id=deal["id"])
    assert client.get(f"/api/deals/{deal['id']}").json()["delete_impact"] == {"activities": 1}
    client.delete(f"/api/deals/{deal['id']}")
    assert client.patch(f"/api/activities/{activity['id']}", json={"done": True}).status_code == 404
    with get_engine().connect() as conn:
        assert conn.execute(text("SELECT count(*) FROM stage_changes")).scalar() == 0


def test_delete_closes_gap_in_column_positions(client, make):
    org = make.org()
    make.deal("C", org=org)
    b = make.deal("B", org=org)
    make.deal("A", org=org)
    client.delete(f"/api/deals/{b['id']}")
    org2 = make.org("Other")
    make.deal("New top", org=org2)
    column = client.get("/api/pipeline").json()["columns"][0]["deals"]
    assert [d["position"] for d in column] == [0, 1, 2]
