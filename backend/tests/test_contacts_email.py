def test_duplicate_email_is_refused_regardless_of_case_and_spaces(client, make):
    make.contact(email="Sam@Example.com")
    r = client.post("/api/contacts", json={"name": "Other", "email": "  sam@example.COM "})
    assert r.status_code == 409
    assert r.json()["fields"]["email"] == "Another contact already uses this email."


def test_email_is_stored_lower_case(make):
    assert make.contact(email="Sam@Example.com")["email"] == "sam@example.com"


def test_editing_a_contact_can_keep_its_own_email(client, make):
    c = make.contact(email="sam@example.com")
    r = client.patch(f"/api/contacts/{c['id']}", json={"name": "Sam B", "email": "SAM@example.com"})
    assert r.status_code == 200


def test_editing_to_another_contacts_email_is_refused(client, make):
    make.contact(name="A", email="a@example.com")
    b = make.contact(name="B", email="b@example.com")
    r = client.patch(f"/api/contacts/{b['id']}", json={"email": "a@example.com"})
    assert r.status_code == 409


def test_status_filter(client, make):
    make.contact(name="L", status="lead")
    make.contact(name="C", status="customer")
    rows = client.get("/api/contacts?status=customer").json()
    assert [r["name"] for r in rows] == ["C"]
