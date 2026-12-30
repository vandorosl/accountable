"""Database: the engine, the five tables, and creating the file when it's new."""

import os
from pathlib import Path

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    event,
)
from sqlalchemy.engine import Engine

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB = REPO_ROOT / "data" / "accountable.db"

metadata = MetaData()

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String, unique=True),
    Column("phone", String),
    Column("job_title", String),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="SET NULL"),
        index=True,
    ),
    Column("status", String, nullable=False, default="lead"),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    CheckConstraint("status IN ('lead','qualified','customer')", name="contact_status"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="SET NULL"),
        index=True,
    ),
    Column(
        "main_contact_id",
        Integer,
        ForeignKey("contacts.id", ondelete="SET NULL"),
        index=True,
    ),
    Column("stage", String, nullable=False),
    Column("position", Integer, nullable=False, default=0),
    Column("value_cents", Integer, nullable=False, default=0),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    CheckConstraint(
        "stage IN ('new','qualified','proposal','negotiation','won','lost')",
        name="deal_stage",
    ),
    CheckConstraint("value_cents >= 0", name="deal_value"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="deal_probability"),
    Index("ix_deals_stage_position", "stage", "position"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False),
    Column(
        "contact_id",
        Integer,
        ForeignKey("contacts.id", ondelete="CASCADE"),
        index=True,
    ),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), index=True),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False),
    Column("follow_up_date", Date, index=True),
    Column("done", Boolean, nullable=False, default=False),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    CheckConstraint("type IN ('note','call','email')", name="activity_type"),
    CheckConstraint(
        "(contact_id IS NULL) <> (deal_id IS NULL)", name="activity_one_link"
    ),
)

stage_changes = Table(
    "stage_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    Column(
        "deal_id",
        Integer,
        ForeignKey("deals.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    ),
    Column("from_stage", String),
    Column("to_stage", String, nullable=False),
    Column("changed_at", DateTime, nullable=False),
)


@event.listens_for(Engine, "connect")
def _sqlite_pragmas(dbapi_connection, _record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()
    # Python's sqlite3 only starts a transaction at the first write, so what a request
    # reads before writing (a column's order, whether an email is taken) could change
    # underneath it. Turn that off and start every transaction ourselves (below).
    dbapi_connection.isolation_level = None


@event.listens_for(Engine, "begin")
def _begin_immediate(conn):
    # Take the write lock up front, so one request's reads and writes happen as one step.
    conn.exec_driver_sql("BEGIN IMMEDIATE")


_engine: Engine | None = None


def db_path() -> Path:
    return Path(os.environ.get("ACCOUNTABLE_DB") or DEFAULT_DB)


def get_engine() -> Engine:
    global _engine
    if _engine is None:
        path = db_path()
        _engine = create_engine(f"sqlite:///{path}")
    return _engine


def reset_engine() -> None:
    """Forget the engine, so the next call reads ACCOUNTABLE_DB again (used by tests)."""
    global _engine
    if _engine is not None:
        _engine.dispose()
    _engine = None


def ensure_database(seed_if_new: bool = True) -> None:
    """Create the tables, and load the sample data when the file is new."""
    path = db_path()
    is_new = not path.exists() or path.stat().st_size == 0
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = get_engine()
    metadata.create_all(engine)
    if is_new and seed_if_new:
        from .seed import load_sample_data

        with engine.begin() as conn:
            load_sample_data(conn)


def recreate_database(seed: bool = True) -> None:
    """Drop every table and build them again. Works while the app is running."""
    path = db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = get_engine()
    metadata.drop_all(engine)
    metadata.create_all(engine)
    if seed:
        from .seed import load_sample_data

        with engine.begin() as conn:
            load_sample_data(conn)
