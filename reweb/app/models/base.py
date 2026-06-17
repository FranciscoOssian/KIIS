"""SQLAlchemy declarative base scoped to the 'reweb' schema.

All ReWeb tables live in a dedicated PostgreSQL schema so they can
coexist cleanly with future KIIS tables in the same database.
"""

from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Base class for all ReWeb models. Sets schema to 'reweb'."""

    __abstract__ = True
    __table_args__ = {"schema": "reweb"}
