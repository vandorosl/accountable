"""Sample data: the same records every time, with dates relative to today.

Run `python -m accountable.seed` (or `npm run seed`) to replace all data with it.
None of these organizations or people is real.
"""

import random
from datetime import date, datetime, time, timedelta

from sqlalchemy import insert
from sqlalchemy.engine import Connection

from . import rules
from .db import activities, contacts, deals, organizations, stage_changes

ORGANIZATIONS = [
    ("Brightwater Logistics", "Logistics", "Regional freight and warehousing across the Midwest. Growing fast after two acquisitions."),
    ("Halden Manufacturing", "Manufacturing", "Precision metal parts for the automotive trade. Long buying cycles, loyal once won."),
    ("Pinecrest Health Partners", "Healthcare", "A group of eight outpatient clinics. Procurement goes through a committee."),
    ("Corvid Software", "Software", "Builds scheduling tools for field service teams. Quick to decide."),
    ("Meridian Retail Group", "Retail", "Runs 40 home and garden stores. Budgets are set in January."),
    ("Ashgrove & Lane Advisory", "Professional services", "Tax and advisory firm with three offices. Prefers phone calls to email."),
    ("Tidewell Clinics", "Healthcare", "Dental and physiotherapy clinics along the coast."),
    ("Ironleaf Fabrication", "Manufacturing", "Custom steel structures for commercial builds."),
    ("Quillon Analytics", "Software", "Data reporting for mid-sized lenders. Small team, technical buyers."),
    ("Saltmarsh Outfitters", "Retail", "Outdoor clothing, online and in six stores."),
    ("Kestrel Freightways", "Logistics", "Cross-border trucking. Wants everything in writing."),
    ("Orchard Row Accounting", "Professional services", "Bookkeeping for small businesses. Price sensitive."),
    ("Lumen Ridge Labs", "Software", "Early-stage company building lab inventory software."),
    ("Bramble & Finch Home", "Retail", "Furniture and homeware, two flagship stores."),
    ("Stonefield Medical Supply", "Healthcare", "Distributes medical consumables to hospitals and clinics."),
]

FIRST = [
    "Amara", "Ben", "Chloe", "Daniel", "Elena", "Farid", "Grace", "Hugo", "Isla", "Jonas",
    "Keira", "Liam", "Maya", "Nikhil", "Olivia", "Pablo", "Quinn", "Rosa", "Samuel", "Tara",
    "Umar", "Vera", "Wes", "Ximena", "Yusuf", "Zoe", "Aidan", "Bianca", "Callum", "Dara",
    "Emeka", "Freya", "Gideon", "Hana", "Ivan", "Jade", "Kofi", "Lena", "Marco", "Nadia",
]
LAST = [
    "Okafor", "Lindqvist", "Brennan", "Moreau", "Castillo", "Haddad", "Whitfield", "Novak",
    "Fraser", "Albrecht", "Doyle", "Santos", "Kowalski", "Rao", "Bennett", "Ibarra", "Holt",
    "Marino", "Achebe", "Lund", "Siddiqui", "Petrova", "Garner", "Ruiz", "Demir", "Clarke",
    "Murphy", "Rossi", "McLeod", "Byrne", "Nwosu", "Eriksen", "Shaw", "Tanaka", "Volkov",
    "Pierce", "Mensah", "Becker", "Conti", "Farouk",
]
TITLES = [
    "Operations Director", "Head of Procurement", "Finance Manager", "IT Manager",
    "Chief Executive", "Office Manager", "Purchasing Lead", "Practice Manager",
    "Chief Operating Officer", "Head of Sales", "Controller", "Logistics Manager",
]

# 15 leads, 10 qualified, 15 customers.
STATUSES = ["lead"] * 15 + ["qualified"] * 10 + ["customer"] * 15

# name, organization index, stage, value in dollars, close date offset in days,
# and for lost deals the furthest stage reached before being lost.
DEALS = [
    # New: 6
    ("Fleet tracking pilot", 0, "new", 18_000, 75, None),
    ("Clinic scheduling rollout", 2, "new", 42_000, 110, None),
    ("Store analytics trial", 9, "new", 9_500, 60, None),
    ("Bookkeeping integration", 11, "new", 6_000, 45, None),
    ("Lab inventory starter", 12, "new", 12_500, 95, None),
    ("Showroom kiosks", 13, "new", 27_000, -9, None),  # late
    # Qualified: 5
    ("Warehouse scanners", 10, "qualified", 64_000, 50, None),
    ("Patient intake forms", 6, "qualified", 23_500, 38, None),
    ("Reporting dashboards", 8, "qualified", 48_000, 70, None),
    ("Shop floor tablets", 7, "qualified", 31_000, 85, None),
    ("Partner portal", 3, "qualified", 56_000, -4, None),  # late
    # Proposal: 4
    ("Route planning licence", 0, "proposal", 96_000, 28, None),
    ("Supplier portal", 14, "proposal", 74_000, 42, None),
    ("Loyalty programme upgrade", 4, "proposal", 128_000, 64, None),
    ("Client document vault", 5, "proposal", 38_500, -21, None),  # late
    # Negotiation: 3
    ("Plant maintenance contract", 1, "negotiation", 185_000, 14, None),
    ("Multi-site support plan", 2, "negotiation", 112_000, 24, None),
    ("Cross-border compliance pack", 10, "negotiation", 88_000, 33, None),
    # Won: 8
    ("Annual support renewal", 1, "won", 64_000, -340, None),
    ("Data migration", 8, "won", 22_000, -290, None),
    ("Point of sale refresh", 4, "won", 146_000, -228, None),
    ("Telehealth add-on", 6, "won", 34_500, -181, None),
    ("Steel tracking system", 7, "won", 92_000, -129, None),
    ("Payroll migration", 11, "won", 15_500, -74, None),
    ("Dispatch app", 3, "won", 51_000, -31, None),
    ("Medical stock forecasting", 14, "won", 118_000, -3, None),
    # Lost: 4
    ("Store fit-out software", 13, "lost", 44_000, -306, "proposal"),
    ("Fleet telematics", 10, "lost", 210_000, -197, "negotiation"),
    ("Advisory CRM", 5, "lost", 19_500, -96, "qualified"),
    ("Clinic billing overhaul", 2, "lost", 162_000, -19, "negotiation"),
]

CALLS = [
    "Discovery call about {topic}",
    "Walked through pricing for {topic}",
    "Call to check on the decision timeline",
    "Answered questions about {topic} from their finance team",
    "Quick call: they want a reference customer",
    "Follow-up call after the demo",
]
EMAILS = [
    "Sent the proposal for {topic}",
    "Emailed the case study and pricing sheet",
    "Sent a summary of next steps",
    "Shared the implementation timeline for {topic}",
    "Replied to their security questionnaire",
    "Sent a revised quote",
]
NOTES = [
    "They're comparing us with two other vendors",
    "Budget approved for next quarter",
    "Decision maker is back from leave next week",
    "Asked for a phased rollout to start with one site",
    "Very happy with onboarding so far",
    "Concerned about the contract length",
]
TOPICS = ["the rollout", "the licence", "support hours", "the integration", "training", "the pilot"]
FOLLOW_UPS = [
    "Send the updated contract",
    "Call back about the budget",
    "Check whether legal has signed off",
    "Book the onsite demo",
    "Chase the signed order form",
    "Confirm the start date",
    "Share pricing for extra seats",
    "Ask for a referral",
    "Send the renewal reminder",
    "Check in after the trial week",
    "Prepare the quarterly review",
    "Confirm attendees for the workshop",
]


def _slug(name: str) -> str:
    return "".join(ch for ch in name.lower() if ch.isalnum())


def _at(day: date, rng: random.Random) -> datetime:
    return datetime.combine(day, time(rng.randint(8, 17), rng.choice([0, 15, 30, 45])))


def load_sample_data(conn: Connection) -> None:
    rng = random.Random(42)
    today = rules.today()
    now = rules.now()

    def day(offset: int) -> date:
        return today + timedelta(days=offset)

    # Organizations
    org_ids = []
    for i, (name, industry, notes) in enumerate(ORGANIZATIONS):
        created = _at(day(-380 + i * 7), rng)
        org_ids.append(
            conn.execute(
                insert(organizations).values(
                    name=name,
                    website=f"https://www.{_slug(name)}.example",
                    industry=industry,
                    notes=notes,
                    created_at=created,
                    updated_at=created,
                )
            ).inserted_primary_key[0]
        )

    # Contacts: 37 at an organization, 3 without one.
    contact_rows = []
    for i in range(40):
        first, last = FIRST[i], LAST[i]
        org_index = None if i in (12, 26, 39) else i % len(ORGANIZATIONS)
        if org_index is None:
            domain = "mailbox.example"
        else:
            domain = _slug(ORGANIZATIONS[org_index][0]) + ".example"
        created = _at(day(-360 + i * 8), rng)
        status = STATUSES[i]
        values = {
            "name": f"{first} {last}",
            "email": f"{first}.{last}@{domain}".lower(),
            "phone": f"+1 555 {100 + i:03d} {rng.randint(1000, 9999)}",
            "job_title": TITLES[i % len(TITLES)],
            "organization_id": org_ids[org_index] if org_index is not None else None,
            "status": status,
            "created_at": created,
            "updated_at": created,
        }
        values["id"] = conn.execute(insert(contacts).values(**values)).inserted_primary_key[0]
        values["org_index"] = org_index
        contact_rows.append(values)

    def contact_for(org_index: int) -> dict | None:
        people = [c for c in contact_rows if c["org_index"] == org_index]
        people.sort(key=lambda c: ["customer", "qualified", "lead"].index(c["status"]))
        return people[0] if people else None

    # Deals, each with a stage history leading to its stage.
    positions = {s: 0 for s in rules.STAGES}
    stage_sizes = {s: sum(d[2] == s for d in DEALS) for s in rules.STAGES}
    deal_rows = []
    for name, org_index, stage, dollars, close_offset, reached in DEALS:
        close = day(close_offset)
        if stage in rules.CLOSED_STAGES:
            created_day = close - timedelta(days=rng.randint(55, 95))
            end_day = close
        else:
            created_day = day(-rng.randint(30, 160))
            # The last move happened a little while ago, not today.
            end_day = max(created_day + timedelta(days=6), day(-rng.randint(3, 24)))
        created = _at(created_day, rng)

        if stage == "lost":
            path = rules.REACH_ORDER[: rules.REACH_ORDER.index(reached) + 1] + ["lost"]
        elif stage == "won":
            path = list(rules.REACH_ORDER)
        else:
            path = rules.REACH_ORDER[: rules.REACH_ORDER.index(stage) + 1]

        span = max((end_day - created_day).days, len(path))
        steps = [created]
        for n in range(1, len(path)):
            offset = round(span * n / (len(path) - 1)) if n == len(path) - 1 else round(
                span * n / len(path)
            )
            moment = _at(created_day + timedelta(days=offset), rng)
            steps.append(min(max(moment, steps[-1] + timedelta(minutes=1)), now))

        contact = contact_for(org_index)
        values = {
            "name": name,
            "organization_id": org_ids[org_index],
            "main_contact_id": contact["id"] if contact else None,
            "stage": stage,
            # Open columns keep the list's order. Won and Lost show the most recent first,
            # as they would after moving each deal there when it closed.
            "position": stage_sizes[stage] - 1 - positions[stage]
            if stage in rules.CLOSED_STAGES
            else positions[stage],
            "value_cents": dollars * 100,
            "probability": rules.DEFAULT_PROBABILITY[stage],
            "close_date": close,
            "created_at": created,
            "updated_at": steps[-1],
        }
        positions[stage] += 1
        deal_id = conn.execute(insert(deals).values(**values)).inserted_primary_key[0]
        previous = None
        for s, moment in zip(path, steps):
            conn.execute(
                insert(stage_changes).values(
                    deal_id=deal_id, from_stage=previous, to_stage=s, changed_at=moment
                )
            )
            previous = s
        deal_rows.append({"id": deal_id, "created": created, "contact": contact, **values})

    # Activities: 80 in all.
    def text_for(kind: str) -> str:
        pool = {"call": CALLS, "email": EMAILS, "note": NOTES}[kind]
        return rng.choice(pool).format(topic=rng.choice(TOPICS))

    def link(i: int) -> dict:
        """Alternate between deals and contacts, so both have timelines."""
        if i % 2 == 0:
            deal = deal_rows[(i // 2) % len(deal_rows)]
            return {"deal_id": deal["id"], "contact_id": None, "earliest": deal["created"]}
        contact = contact_rows[(i * 7) % len(contact_rows)]
        return {"deal_id": None, "contact_id": contact["id"], "earliest": contact["created_at"]}

    def add(i: int, kind: str, description: str, occurred: datetime, follow_up=None, done=False):
        target = link(i)
        occurred = min(max(occurred, target["earliest"] + timedelta(hours=2)), now)
        if follow_up is not None and done and follow_up <= occurred.date():
            # A follow-up comes after the activity it belongs to.
            follow_up = min(occurred.date() + timedelta(days=4), today - timedelta(days=1))
        conn.execute(
            insert(activities).values(
                type=kind,
                contact_id=target["contact_id"],
                deal_id=target["deal_id"],
                description=description,
                occurred_at=occurred,
                follow_up_date=follow_up,
                done=done,
                created_at=occurred,
                updated_at=occurred,
            )
        )

    kinds = ["call", "email", "note"]
    i = 0
    # 6 overdue follow-ups
    for n, overdue_by in enumerate([1, 2, 4, 6, 9, 12]):
        follow = day(-overdue_by)
        add(i, kinds[n % 3], FOLLOW_UPS[n], _at(follow - timedelta(days=rng.randint(3, 10)), rng), follow)
        i += 1
    # 6 upcoming follow-ups, within 14 days
    for n, due_in in enumerate([0, 1, 3, 5, 8, 12]):
        follow = day(due_in)
        add(i, kinds[(n + 1) % 3], FOLLOW_UPS[6 + n], _at(day(-rng.randint(1, 6)), rng), follow)
        i += 1
    # 3 follow-ups further out
    for n, due_in in enumerate([21, 35, 60]):
        add(i, "note", FOLLOW_UPS[n * 3], _at(day(-rng.randint(1, 10)), rng), day(due_in))
        i += 1
    # 12 follow-ups already done
    for n in range(12):
        follow = day(-rng.randint(15, 330))
        add(
            i,
            kinds[n % 3],
            FOLLOW_UPS[(n + 2) % len(FOLLOW_UPS)],
            _at(follow - timedelta(days=rng.randint(2, 7)), rng),
            follow,
            True,
        )
        i += 1
    # The rest: plain notes, calls and emails over the past 12 months.
    while i < 80:
        kind = kinds[i % 3]
        add(i, kind, text_for(kind), _at(day(-rng.randint(0, 360)), rng))
        i += 1


def main() -> None:
    from .db import db_path, recreate_database

    recreate_database(seed=True)
    print(f"Sample data loaded into {db_path()}")


if __name__ == "__main__":
    main()
