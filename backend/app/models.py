# What this file does in E-Reclaim:
# Defines our 6 PostgreSQL + PostGIS tables (users, campus_locations, recyclers,
# depreciation_rules, devices, and hash-chained custody_events) plus their indexes.

from datetime import datetime, timezone  # UTC timestamps for audit events
from geoalchemy2 import Geography  # Stores curved-Earth GPS points (distances in exact meters)
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB  # Native Postgres array & JSONB types

from app.db import Base  # Shared declarative base from db.py


def utcnow():
    return datetime.now(timezone.utc)  # Always store timezone-aware UTC timestamps


class User(Base):
    """Students, campus volunteers, recyclers, and admins."""

    __tablename__ = "users"

    id = Column(Integer, primary_key=True)  # Auto-increment primary key
    name = Column(String(120), nullable=False)
    email = Column(String(200), unique=True, nullable=False, index=True)  # Fast B-Tree lookup on login
    role = Column(String(20), nullable=False, default="student")  # student | volunteer | recycler | admin
    password_hash = Column(String(300), nullable=True)  # PBKDF2 hash; never store plaintext passwords
    is_active = Column(Boolean, nullable=False, default=True)  # Volunteers can toggle availability
    location = Column(Geography(geometry_type="POINT", srid=4326, spatial_index=True), nullable=True)  # GiST-indexed GPS
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    __table_args__ = (
        CheckConstraint("role IN ('student', 'volunteer', 'recycler', 'admin')", name="ck_users_role"),
    )


class CampusLocation(Base):
    """Hostels and academic buildings with fixed campus GPS coordinates."""

    __tablename__ = "campus_locations"

    id = Column(Integer, primary_key=True)
    name = Column(String(120), nullable=False)  # e.g. "Cauvery Hostel"
    code = Column(String(20), unique=True, nullable=False)  # Short code e.g. "H-04"
    zone = Column(String(60), nullable=False, default="Hostel Zone")
    location = Column(Geography(geometry_type="POINT", srid=4326, spatial_index=True), nullable=False)  # GiST-indexed


class Recycler(Base):
    """Official CPCB-registered e-waste recyclers (ground-truth compliance list)."""

    __tablename__ = "recyclers"

    id = Column(Integer, primary_key=True)
    name = Column(String(200), nullable=False)
    cpcb_reg_no = Column(String(80), unique=True, nullable=False, index=True)  # Official CPCB registration ID
    state = Column(String(80), nullable=False)
    address = Column(Text, nullable=False)
    authorized_categories = Column(ARRAY(Text), nullable=False)  # e.g. ['phone', 'laptop', 'charger']
    status = Column(String(20), nullable=False, default="active")  # active | stale | suspended
    last_verified_at = Column(DateTime(timezone=True), nullable=True)  # Flags stale CPCB entries
    location = Column(Geography(geometry_type="POINT", srid=4326, spatial_index=True), nullable=False)  # GiST-indexed

    __table_args__ = (
        CheckConstraint("status IN ('active', 'stale', 'suspended')", name="ck_recyclers_status"),
        Index("ix_recyclers_categories_gin", "authorized_categories", postgresql_using="gin"),  # Fast array check
    )


class DepreciationRule(Base):
    """Transparent documented valuation rules (replaces fragile marketplace scraping)."""

    __tablename__ = "depreciation_rules"

    id = Column(Integer, primary_key=True)
    category = Column(String(50), nullable=False)  # phone | laptop | charger | audio | battery | lab_gear
    condition_grade = Column(String(30), nullable=False)  # working | repairable | scrap | hazardous
    base_value_inr = Column(Numeric(10, 2), nullable=False, default=0)  # Estimated recovery value in INR
    recommended_action = Column(String(20), nullable=False)  # resell | repair | donate | recycle | hazardous

    __table_args__ = (
        UniqueConstraint("category", "condition_grade", name="uq_depreciation_cat_cond"),
        CheckConstraint(
            "recommended_action IN ('resell', 'repair', 'donate', 'recycle', 'hazardous')",
            name="ck_depreciation_action",
        ),
    )


class Device(Base):
    """Every uploaded gadget moving through E-Reclaim's pickup & recovery pipeline."""

    __tablename__ = "devices"

    id = Column(Integer, primary_key=True)
    student_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    hostel_id = Column(Integer, ForeignKey("campus_locations.id"), nullable=False, index=True)
    assigned_volunteer_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    target_recycler_id = Column(Integer, ForeignKey("recyclers.id"), nullable=True, index=True)

    category = Column(String(50), nullable=False)
    condition_grade = Column(String(30), nullable=False)
    recommended_action = Column(String(20), nullable=False)
    estimated_value_inr = Column(Numeric(10, 2), nullable=False, default=0)
    ai_details = Column(JSONB, nullable=False, default=dict)  # Flexible Vision AI output (brand, damage, etc.)
    image_phash = Column(String(64), nullable=True, index=True)  # Perceptual image hash for duplicate fraud shield

    status = Column(String(25), nullable=False, default="LISTED", index=True)  # Strict state-machine field
    pickup_otp = Column(String(6), nullable=True)  # 6-digit handover OTP paired with QR code
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    __table_args__ = (
        CheckConstraint(
            "status IN ('LISTED', 'ASSESSED', 'ASSIGNED', 'PICKED_UP', 'AT_RECYCLER', 'CERTIFIED', 'REJECTED')",
            name="ck_devices_status",
        ),
        Index("ix_devices_ai_details_gin", "ai_details", postgresql_using="gin"),  # Fast JSONB @> queries
    )


class CustodyEvent(Base):
    """Append-only, SHA-256 hash-chained log proving custody from dorm to recycler."""

    __tablename__ = "custody_events"

    id = Column(Integer, primary_key=True)
    device_id = Column(Integer, ForeignKey("devices.id"), nullable=False, index=True)
    actor_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    from_status = Column(String(25), nullable=True)  # Null on initial LISTED event
    to_status = Column(String(25), nullable=False)
    notes = Column(Text, nullable=True)
    photo_hash = Column(String(64), nullable=True)  # Hash of handover proof photo
    prev_hash = Column(String(64), nullable=False)  # Links to previous row's event_hash ('GENESIS' for first)
    event_hash = Column(String(64), unique=True, nullable=False)  # SHA-256 tamper-evident seal
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
