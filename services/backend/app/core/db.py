from collections.abc import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import get_settings

settings = get_settings()

_is_sqlite = settings.database_url.startswith("sqlite")
# timeout=15: SQLite's busy-wait before raising "database is locked", needed
# because render progress callbacks fire frequent short writes against the
# same file while other requests are in flight.
_connect_args = {"check_same_thread": False, "timeout": 15} if _is_sqlite else {}
engine = create_engine(settings.database_url, connect_args=_connect_args, future=True)

if _is_sqlite:

    @event.listens_for(engine, "connect")
    def _set_sqlite_wal(dbapi_connection, _):
        # WAL lets readers and the one writer proceed concurrently instead of
        # blocking on SQLite's default rollback-journal locking.
        dbapi_connection.execute("PRAGMA journal_mode=WAL")
        # In WAL mode NORMAL is still corruption-safe and skips a disk sync on
        # every commit (render progress, answers, approvals all commit often).
        dbapi_connection.execute("PRAGMA synchronous=NORMAL")


SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)


class Base(DeclarativeBase):
    pass


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
