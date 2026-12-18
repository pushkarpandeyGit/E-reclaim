# What this file does in E-Reclaim:
# Sets up our PostgreSQL database connection, session helper (get_db),
# and init_db() to enable PostGIS and create tables on startup.

import os  # Reads DATABASE_URL from .env
from sqlalchemy import create_engine, text  # DB engine & raw SQL runner
from sqlalchemy.orm import DeclarativeBase, sessionmaker  # Modern SQLAlchemy 2.0 ORM tools

def normalize_database_url(raw_url: str) -> str:
    """Convert postgres:// or postgresql:// cloud URLs to SQLAlchemy's psycopg v3 dialect."""
    url = raw_url.strip()
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://") :]
    return url


DATABASE_URL = normalize_database_url(
    os.getenv(
        "DATABASE_URL",
        "postgresql+psycopg://reclaim:reclaim_dev_pass@postgres:5432/reclaim_db",  # Docker service DNS name
    )
)

engine = create_engine(DATABASE_URL, pool_pre_ping=True)  # Keeps a healthy connection pool
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)  # Creates per-request DB sessions


class Base(DeclarativeBase):  # Every table class in models.py inherits from this
    pass


def get_db():
    """Yield one database session per API request and always close it afterward."""
    db = SessionLocal()  # Open a fresh DB session
    try:
        yield db  # Hand session to FastAPI route
    finally:
        db.close()  # Guarantees connection returns to pool (prevents 'idle in transaction' leaks!)


def init_db():
    """Enable PostGIS extension and create any missing tables from models.py."""
    from app import models  # noqa: F401  # Import models so Base knows all 6 tables exist

    with engine.begin() as conn:  # Auto-commits if everything succeeds
        has_postgis = conn.execute(
            text("SELECT 1 FROM pg_extension WHERE extname = 'postgis';")
        ).scalar()
        if not has_postgis:
            conn.execute(text("CREATE EXTENSION IF NOT EXISTS postgis;"))  # Turn on spatial types & ST_* functions
    Base.metadata.create_all(bind=engine)  # Creates tables + B-Tree/GIN/GiST indexes if not created yet
    # Lightweight migration for existing databases: add the password column if missing
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(300);"))
