import os
from datetime import date

import pytest
from fastapi.testclient import TestClient

TODAY = date(2026, 6, 15)


@pytest.fixture(autouse=True)
def fresh_db(tmp_path, monkeypatch):
    """Every test gets its own empty database and a fixed today."""
    from accountable import db

    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "test.db"))
    monkeypatch.setenv("ACCOUNTABLE_TODAY", TODAY.isoformat())
    db.reset_engine()
    db.ensure_database(seed_if_new=False)
    yield
    db.reset_engine()


@pytest.fixture
def client():
    from accountable.main import app

    # The API only answers requests addressed to this computer (TrustedHostMiddleware).
    with TestClient(app, base_url="http://localhost") as c:
        yield c


@pytest.fixture
def make(client):
    """Small builders that create records through the API and return them."""

    class Make:
        def org(self, name="Acme Testing", **kw):
            r = client.post("/api/organizations", json={"name": name, **kw})
            assert r.status_code == 201, r.text
            return r.json()

        def contact(self, name="Pat Tester", **kw):
            r = client.post("/api/contacts", json={"name": name, **kw})
            assert r.status_code == 201, r.text
            return r.json()

        def deal(self, name="Test deal", org=None, **kw):
            org = org or self.org()
            r = client.post("/api/deals", json={"name": name, "organization_id": org["id"], **kw})
            assert r.status_code == 201, r.text
            return r.json()

        def activity(self, description="Called them", **kw):
            r = client.post("/api/activities", json={"description": description, **kw})
            assert r.status_code == 201, r.text
            return r.json()

    return Make()
