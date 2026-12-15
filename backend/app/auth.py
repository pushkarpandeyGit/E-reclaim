# What this file does in E-Reclaim:
# Real authentication + role authorization helpers using only the Python
# standard library (no extra packages to install in the Docker image).
# Passwords are hashed with PBKDF2-HMAC-SHA256; session tokens are
# HMAC-signed JWT-style tokens (HS256) carrying the user id, email and role.

import base64
import hashlib
import hmac
import json
import os
import secrets
import time

from fastapi import Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import User

# In production set a long random AUTH_SECRET in the environment (.env).
AUTH_SECRET = os.getenv("AUTH_SECRET") or os.getenv("JWT_SECRET") or "e-reclaim-dev-secret-change-in-production"
TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60  # 7 days
PBKDF2_ITERATIONS = 210_000


def hash_password(password: str) -> str:
    """Hash a plaintext password with PBKDF2-HMAC-SHA256 and a random salt."""
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ITERATIONS)
    return "pbkdf2_sha256${}${}${}".format(
        PBKDF2_ITERATIONS,
        base64.b64encode(salt).decode("ascii"),
        base64.b64encode(digest).decode("ascii"),
    )


def verify_password(password: str, stored_hash: str | None) -> bool:
    """Constant-time check of a plaintext password against a stored PBKDF2 hash."""
    if not stored_hash or not password:
        return False
    try:
        scheme, iterations, salt_b64, digest_b64 = stored_hash.split("$", 3)
        if scheme != "pbkdf2_sha256":
            return False
        salt = base64.b64decode(salt_b64.encode("ascii"))
        expected = base64.b64decode(digest_b64.encode("ascii"))
        candidate = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, int(iterations))
    except Exception:
        return False
    return hmac.compare_digest(candidate, expected)


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode((segment + padding).encode("ascii"))


def _sign(signing_input: str) -> str:
    signature = hmac.new(AUTH_SECRET.encode("utf-8"), signing_input.encode("ascii"), hashlib.sha256).digest()
    return _b64url_encode(signature)


def create_access_token(user: User) -> str:
    """Create a signed HS256 token identifying this user and their role."""
    now = int(time.time())
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": str(user.id),
        "email": user.email,
        "role": user.role,
        "iat": now,
        "exp": now + TOKEN_TTL_SECONDS,
    }
    signing_input = "{}.{}".format(
        _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8")),
        _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8")),
    )
    return "{}.{}".format(signing_input, _sign(signing_input))


def decode_access_token(token: str) -> dict:
    """Verify a token signature and expiry, returning its payload or raising 401."""
    try:
        header_b64, payload_b64, signature = token.split(".", 2)
    except ValueError:
        raise HTTPException(status_code=401, detail="Sign in required. Please log in again.")
    signing_input = "{}.{}".format(header_b64, payload_b64)
    if not hmac.compare_digest(_sign(signing_input), signature):
        raise HTTPException(status_code=401, detail="Your session has expired. Please log in again.")
    try:
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except Exception:
        raise HTTPException(status_code=401, detail="Your session has expired. Please log in again.")
    if int(payload.get("exp", 0)) < int(time.time()):
        raise HTTPException(status_code=401, detail="Your session has expired. Please log in again.")
    return payload


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
) -> User:
    """FastAPI dependency: resolve the Bearer token to a real user row."""
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Sign in required. Please log in to continue.")
    payload = decode_access_token(auth_header[len("Bearer "):].strip())
    user = db.get(User, int(payload.get("sub", 0)))
    if user is None:
        raise HTTPException(status_code=401, detail="Your session has expired. Please log in again.")
    return user


def require_role(*roles: str):
    """FastAPI dependency factory: only the named roles may pass (403 otherwise)."""

    def dependency(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in roles:
            raise HTTPException(
                status_code=403,
                detail="This action is not allowed for your account type. Switch to a "
                + " / ".join(roles)
                + " account and sign in again.",
            )
        return current_user

    return dependency


def ensure_email_matches(current_user: User, email: str | None, action: str = "this action") -> None:
    """Authorization check: a signed-in user may only act as themselves."""
    if email and email.strip().lower() != current_user.email.strip().lower():
        raise HTTPException(
            status_code=403,
            detail="You can only perform {} as your own signed-in account.".format(action),
        )


def find_user_by_email(db: Session, email: str) -> User | None:
    return db.scalar(select(User).where(User.email == email.strip().lower()))
