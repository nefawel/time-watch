import hashlib
import secrets
import time
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from .account import password_digest, session_digest
from .db import get_db
from .config import settings
from .models import AdminSession, AdminUser, LoginThrottle


router = APIRouter(prefix="/api/admin/auth")
Db = Annotated[Session, Depends(get_db)]
ADMIN_COOKIE = "tw_admin_session"
SESSION_TTL = settings.admin_session_hours * 60 * 60
LOCK_SECONDS = 15 * 60
MAX_FAILURES = 5


class AdminCredentials(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().casefold()


def public_admin(user: AdminUser) -> dict:
    return {"id": user.id, "email": user.email, "name": user.name, "role": user.role}


def throttle_subject(request: Request, email: str) -> str:
    client = request.client.host if request.client else "unknown"
    return hashlib.sha256(f"admin:{email}:{client}".encode()).hexdigest()


def current_admin(request: Request, db: Db) -> AdminUser | None:
    token = request.cookies.get(ADMIN_COOKIE)
    if not token:
        return None
    return db.scalar(
        select(AdminUser)
        .join(AdminSession)
        .where(
            AdminSession.digest == session_digest(token),
            AdminSession.expires > int(time.time()),
            AdminUser.active.is_(True),
        )
    )


def require_admin(user: Annotated[AdminUser | None, Depends(current_admin)]) -> AdminUser:
    if user is None:
        raise HTTPException(status_code=401, detail="Требуется вход администратора")
    return user


def require_roles(*roles: str):
    def check_role(user: Annotated[AdminUser, Depends(require_admin)]) -> AdminUser:
        if user.role != "owner" and user.role not in roles:
            raise HTTPException(status_code=403, detail="Недостаточно прав")
        return user

    return check_role


@router.post("/login")
def login(data: AdminCredentials, request: Request, response: Response, db: Db):
    now = int(time.time())
    db.execute(delete(LoginThrottle).where(LoginThrottle.updated_at < now - 86400))
    subject = throttle_subject(request, data.email)
    throttle = db.get(LoginThrottle, subject)
    if throttle and throttle.locked_until and throttle.locked_until > now:
        raise HTTPException(status_code=429, detail="Слишком много попыток. Повторите позже.")

    user = db.scalar(select(AdminUser).where(AdminUser.email == data.email))
    salt_hex, stored = user.password_hash.split(".") if user else ("00" * 16, "00" * 32)
    password_matches = secrets.compare_digest(password_digest(data.password, bytes.fromhex(salt_hex)), stored)
    if user is None or not user.active or not password_matches or (user.locked_until and user.locked_until > now):
        failures = (throttle.failures + 1) if throttle else 1
        if throttle is None:
            throttle = LoginThrottle(subject=subject, failures=failures, updated_at=now)
            db.add(throttle)
        else:
            throttle.failures = failures
            throttle.updated_at = now
        if failures >= MAX_FAILURES:
            throttle.locked_until = now + LOCK_SECONDS
        if user:
            user.failed_attempts += 1
            if user.failed_attempts >= MAX_FAILURES:
                user.locked_until = now + LOCK_SECONDS
        db.commit()
        raise HTTPException(status_code=401, detail="Проверьте почту и пароль")

    user.failed_attempts = 0
    user.locked_until = None
    if throttle:
        db.delete(throttle)
    db.execute(delete(AdminSession).where(AdminSession.expires <= now))
    token = secrets.token_urlsafe(32)
    db.add(AdminSession(digest=session_digest(token), admin_user_id=user.id, expires=now + SESSION_TTL))
    db.commit()
    response.set_cookie(
        ADMIN_COOKIE,
        token,
        max_age=SESSION_TTL,
        httponly=True,
        secure=settings.app_environment == "production" or request.url.scheme == "https",
        samesite="lax",
        path="/",
    )
    return public_admin(user)


@router.get("/me")
def me(user: Annotated[AdminUser, Depends(require_admin)]):
    return public_admin(user)


@router.post("/logout")
def logout(request: Request, response: Response, db: Db):
    token = request.cookies.get(ADMIN_COOKIE)
    if token:
        db.execute(delete(AdminSession).where(AdminSession.digest == session_digest(token)))
        db.commit()
    response.delete_cookie(ADMIN_COOKIE, path="/")
    return {"ok": True}
