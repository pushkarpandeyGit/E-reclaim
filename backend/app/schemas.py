# What this file does in E-Reclaim:
# Defines strict Pydantic v2 input/output schemas so FastAPI validates incoming JSON
# (returning 422 on bad fields) and never leaks raw database objects to clients.

from datetime import datetime  # Formats created_at / updated_at timestamps cleanly in JSON
from typing import Any, Literal  # Restricts string fields to exact allowed values
from pydantic import BaseModel, Field, field_validator  # Pydantic validation tools

# Exact allowed device categories & condition grades matching our depreciation_rules table
AllowedCategory = Literal["phone", "laptop", "charger", "audio", "battery", "lab_gear"]
AllowedCondition = Literal["working", "repairable", "scrap", "hazardous"]
AllowedStatus = Literal[
    "LISTED", "ASSESSED", "ASSIGNED", "PICKED_UP", "AT_RECYCLER", "CERTIFIED", "REJECTED"
]


class DeviceCreate(BaseModel):
    """Input JSON expected when a student lists an e-waste gadget via POST /devices."""

    student_email: str = Field(..., examples=["aarav@campus.edu"])  # Who is listing the gadget
    block_code: str = Field(..., examples=["D1"])  # Campus block: D1, D2, A, B, C, E
    category: AllowedCategory = Field(..., examples=["charger"])  # Gadget type
    condition_grade: AllowedCondition = Field(..., examples=["working"])  # Physical condition
    notes: str | None = Field(default=None, max_length=300)  # Optional student description
    ai_details: dict[str, Any] = Field(default_factory=dict)  # Optional extra metadata JSON

    @field_validator("block_code", mode="before")
    @classmethod
    def clean_block_code(cls, value: str) -> str:
        """Trim accidental spaces and uppercase block code (e.g. ' d1 ' -> 'D1')."""
        return value.strip().upper() if isinstance(value, str) else value

    @field_validator("category", "condition_grade", mode="before")
    @classmethod
    def clean_lowercase(cls, value: str) -> str:
        """Trim accidental leading/trailing spaces and lowercase before Literal check."""
        return value.strip().lower() if isinstance(value, str) else value


class DeviceTransitionRequest(BaseModel):
    """Input JSON for moving a device to its next state via POST /devices/{id}/transition."""

    to_status: AllowedStatus = Field(..., examples=["ASSESSED"])  # Requested next state
    actor_email: str = Field(..., examples=["priya.vol@campus.edu"])  # Who performed this action
    notes: str | None = Field(default=None, max_length=300)  # Audit reason saved in custody_events


class CustodyEventOut(BaseModel):
    """Output shape for one tamper-evident row from custody_events."""

    id: int
    from_status: str | None
    to_status: str
    notes: str | None
    prev_hash: str
    event_hash: str
    created_at: datetime


class DeviceOut(BaseModel):
    """Clean JSON response returned to frontend when viewing or creating a device."""

    id: int
    student_id: int
    block_code: str
    block_name: str
    assigned_volunteer_id: int | None
    assigned_volunteer_name: str | None
    target_recycler_id: int | None
    target_recycler_name: str | None
    category: str
    condition_grade: str
    recommended_action: str
    estimated_value_inr: float
    ai_details: dict[str, Any]
    status: str
    pickup_otp: str | None
    created_at: datetime
    updated_at: datetime
    custody_events: list[CustodyEventOut] = Field(default_factory=list)


class PickupVerifyRequest(BaseModel):
    """Input JSON submitted by volunteer scanning student QR or typing 6-digit OTP."""

    volunteer_email: str = Field(..., examples=["priya.vol@campus.edu"])
    otp: str | None = Field(default=None, examples=["482913"])
    qr_token: str | None = Field(default=None, examples=["1:482913:9f4a1b2c3d4e5f6a"])
    proof_photo_ref: str | None = Field(default=None, max_length=200)
    notes: str | None = Field(default=None, max_length=300)


class CertifyRequest(BaseModel):
    """Input JSON when recycler confirms final disposal and issues certificate."""

    actor_email: str = Field(..., examples=["ops@recycler-demo.in"])
    disposition: Literal["Recycled", "Refurbished", "Resold", "Donated", "Safely Disposed"] = "Recycled"
    notes: str | None = Field(default=None, max_length=300)


class VerifiedEventOut(CustodyEventOut):
    """One custody event annotated with whether its SHA-256 seal is intact."""

    valid: bool


class VerifyChainOut(BaseModel):
    """Public tamper-evident certificate audit result from GET /verify/{device_id}."""

    device_id: int
    integrity_status: Literal["VERIFIED", "TAMPERED"]
    certificate_issued: bool
    device_status: str
    category: str
    condition_grade: str
    recommended_action: str
    block_name: str | None
    recycler_name: str | None
    cpcb_reg_no: str | None
    total_events: int
    tampered_event_id: int | None
    tamper_reason: str | None
    events: list[VerifiedEventOut]


class ClaimPickupRequest(BaseModel):
    """Input JSON when a volunteer claims an ASSESSED pickup (default 30 min = 1800s SLA)."""

    volunteer_email: str = Field(..., examples=["priya.vol@campus.edu"])
    sla_seconds: int = Field(default=1800, ge=5, le=7200, description="1800s (30m) default, or e.g. 15s for demo")
    notes: str | None = Field(default=None, max_length=300)


class ClaimPickupOut(BaseModel):
    """Response after claiming a pickup under a Redis lock & scheduling Celery SLA check."""

    device: DeviceOut
    sla_seconds: int
    sla_task_id: str


class LivePickupOut(BaseModel):
    """Live pickup status & SLA countdown returned by GET /devices/{id}/live."""

    device_id: int
    status: str
    volunteer_name: str | None
    sla_seconds_remaining: int | None
    sla_task_id: str | None
    source: Literal["redis_cache", "postgres_fallback"]


class JobStatusOut(BaseModel):
    """Celery background task inspection output from GET /jobs/{task_id}."""

    task_id: str
    state: str
    ready: bool
    result: Any = None
    error: str | None = None


class EscalateRequest(BaseModel):
    """Optional input JSON when triggering pickup escalation manually (e.g. Chaos Demo)."""

    actor_email: str | None = Field(default=None, examples=["priya.vol@campus.edu"])
    sla_seconds: int | None = Field(default=None, ge=5, le=7200)
    max_escalations: int = Field(default=2, ge=1, le=5)
    notes: str | None = Field(default=None, max_length=300)


class EscalationOut(BaseModel):
    """Result returned when Timed Escalation Agent reassigns or exhausts retries."""

    device_id: int
    outcome: str
    previous_volunteer: str | None = None
    reassigned_volunteer: str | None = None
    reassigned_volunteer_email: str | None = None
    escalation_count: int
    skipped_volunteer_ids: list[int] = Field(default_factory=list)
    needs_admin: bool = False
    sla_seconds: int
    new_sla_task_id: str | None = None
    device: DeviceOut


class EscalationStateOut(BaseModel):
    """Current escalation skip-list and admin-alert snapshot for GET /devices/{id}/escalations."""

    device_id: int
    status: str
    assigned_volunteer_name: str | None = None
    escalation_count: int
    skipped_volunteer_ids: list[int] = Field(default_factory=list)
    sla_seconds: int
    needs_admin: bool


class VisionInspectionOut(BaseModel):
    """Result returned by Day 9 photo inspection pipeline (pHash + Pass 1 + Pass 2)."""

    accepted: bool
    image_phash: str
    duplicate_of_device_id: int | None = None
    pass1_category: str | None = None
    pass1_condition: str | None = None
    final_category: str | None = None
    final_condition: str | None = None
    override_applied: bool = False
    reason: str
    confidence: float
    device: DeviceOut


class AsyncVisionJobOut(BaseModel):
    """Response returned when queueing photo inspection asynchronously on Celery."""

    task_id: str
    status: str
    message: str


class StudentSessionRequest(BaseModel):
    """Sign in or register a campus student profile for device submission."""

    name: str = Field(..., min_length=2, max_length=120, examples=["Pushkar Pandey"])
    email: str = Field(..., min_length=5, max_length=200, examples=["pushkar@campus.edu"])
    password: str | None = Field(default=None, min_length=6, max_length=128)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("name", mode="before")
    @classmethod
    def clean_name(cls, value: str) -> str:
        return " ".join(value.strip().split()) if isinstance(value, str) else value


class StudentOut(BaseModel):
    """Public student account shape returned to the frontend account switcher."""

    id: int
    name: str
    email: str
    is_active: bool


class VolunteerSessionRequest(BaseModel):
    """Sign in or register a campus volunteer rider profile."""

    name: str = Field(..., min_length=2, max_length=120, examples=["Priya Menon"])
    email: str = Field(..., min_length=5, max_length=200, examples=["priya.vol@campus.edu"])
    block_code: str = Field(default="D1", examples=["D1"])
    password: str | None = Field(default=None, min_length=6, max_length=128)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_vol_email(cls, value: str) -> str:
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("name", mode="before")
    @classmethod
    def clean_vol_name(cls, value: str) -> str:
        return " ".join(value.strip().split()) if isinstance(value, str) else value

    @field_validator("block_code", mode="before")
    @classmethod
    def clean_vol_block(cls, value: str) -> str:
        return value.strip().upper() if isinstance(value, str) else "D1"


class VolunteerOut(BaseModel):
    """Public volunteer profile returned to the frontend."""

    id: int
    name: str
    email: str
    is_active: bool


class AuthRegisterRequest(BaseModel):
    """Create a new student, volunteer, or facility account with a password."""

    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=200)
    password: str = Field(..., min_length=6, max_length=128)
    block_code: str = Field(default="D1", examples=["D1"])

    @field_validator("email", mode="before")
    @classmethod
    def normalize_auth_email(cls, value: str) -> str:
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("name", mode="before")
    @classmethod
    def clean_auth_name(cls, value: str) -> str:
        return " ".join(value.strip().split()) if isinstance(value, str) else value

    @field_validator("block_code", mode="before")
    @classmethod
    def clean_auth_block(cls, value: str) -> str:
        return value.strip().upper() if isinstance(value, str) else "D1"


class AuthLoginRequest(BaseModel):
    """Sign in with an existing account email and password."""

    email: str = Field(..., min_length=5, max_length=200)
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_login_email(cls, value: str) -> str:
        return value.strip().lower() if isinstance(value, str) else value


class AuthUserOut(BaseModel):
    """Signed-in account profile returned with every auth response."""

    id: int
    name: str
    email: str
    role: str
    is_active: bool


class AuthOut(BaseModel):
    """Access token plus profile, returned on register and login."""

    access_token: str
    token_type: str = "bearer"
    user: AuthUserOut
