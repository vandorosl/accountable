def test_organization_timeline_combines_everything_newest_first(client, make):
    org = make.org()
    contact = make.contact(organization_id=org["id"])
    deal = make.deal(org=org)
    make.activity("On contact", contact_id=contact["id"], occurred_at="2026-06-01T10:00:00")
    make.activity("On deal", deal_id=deal["id"], occurred_at="2026-06-03T10:00:00")
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "proposal", "index": 0})
    other = make.contact("Elsewhere")
    make.activity("Not ours", contact_id=other["id"])

    items = client.get(f"/api/organizations/{org['id']}").json()["timeline"]
    labels = [i.get("description") or f"{i['from_stage']}>{i['to_stage']}" for i in items]
    assert "Not ours" not in labels
    assert labels.index("new>proposal") < labels.index("On deal") < labels.index("On contact")
    assert [i["at"] for i in items] == sorted((i["at"] for i in items), reverse=True)


def test_contact_timeline_includes_its_deals_activities(client, make):
    contact = make.contact()
    deal = make.deal(main_contact_id=contact["id"])
    make.activity("On the deal", deal_id=deal["id"])
    items = client.get(f"/api/contacts/{contact['id']}").json()["timeline"]
    assert [i["description"] for i in items] == ["On the deal"]
    assert items[0]["deal"]["name"] == deal["name"]


def test_contact_timeline_follows_current_main_contact(client, make):
    first = make.contact("First")
    second = make.contact("Second")
    deal = make.deal(main_contact_id=first["id"])
    make.activity("Deal note", deal_id=deal["id"])
    client.patch(f"/api/deals/{deal['id']}", json={"main_contact_id": second["id"]})
    assert client.get(f"/api/contacts/{first['id']}").json()["timeline"] == []
    assert len(client.get(f"/api/contacts/{second['id']}").json()["timeline"]) == 1


def test_deal_timeline_has_activities_and_stage_changes(client, make):
    deal = make.deal()
    make.activity("Note", deal_id=deal["id"], follow_up_date="2026-06-10")
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "index": 0})
    items = client.get(f"/api/deals/{deal['id']}").json()["timeline"]
    kinds = {i["kind"] for i in items}
    assert kinds == {"activity", "stage_change"}
    note = next(i for i in items if i["kind"] == "activity")
    assert note["follow_up_state"] == "overdue"


def test_activity_can_be_edited_marked_done_and_deleted(client, make):
    contact = make.contact()
    a = make.activity(contact_id=contact["id"], follow_up_date="2026-06-20")
    r = client.patch(f"/api/activities/{a['id']}", json={"description": "Changed", "done": True})
    assert r.json()["description"] == "Changed" and r.json()["done"] is True
    assert r.json()["follow_up_state"] is None
    r = client.patch(f"/api/activities/{a['id']}", json={"done": False})
    assert r.json()["follow_up_state"] == "upcoming"
    assert client.delete(f"/api/activities/{a['id']}").status_code == 204
