import hashlib
import re
import secrets
import time
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload
from .db import get_db
from .models import Customer, CustomerSession, Order
from .schemas import OrderOut

router = APIRouter(prefix="/api/account")
Db = Annotated[Session, Depends(get_db)]
COOKIE = "tw_session"
TTL = 30 * 86400

class Credentials(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def valid_email(cls, value):
        email = value.strip().casefold()
        if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
            raise ValueError("Введите адрес электронной почты")
        return email

class Profile(BaseModel):
    name: str = Field(min_length=2, max_length=120, pattern=r"\S.*\S")
    phone: str = Field(default="", max_length=40)
    address: str = Field(default="", max_length=500)

class Registration(Credentials, Profile):
    pass

def password_digest(password, salt):
    return hashlib.scrypt(password.encode(), salt=salt, n=16384, r=8, p=1, dklen=32).hex()

def session_digest(token):
    return hashlib.sha256(token.encode()).hexdigest()

def public(customer):
    return {key: getattr(customer, key) for key in ("id", "email", "name", "phone", "address")}

def current_customer(request: Request, db: Db):
    token = request.cookies.get(COOKIE)
    if not token:
        return None
    return db.scalar(select(Customer).join(CustomerSession).where(
        CustomerSession.digest == session_digest(token), CustomerSession.expires > int(time.time())))

def signed_in(customer: Annotated[Customer | None, Depends(current_customer)]):
    if customer is None:
        raise HTTPException(401, "Войдите в личный кабинет")
    return customer

Member = Annotated[Customer, Depends(signed_in)]

def start_session(db, customer, request, response):
    token = secrets.token_urlsafe(32)
    db.execute(delete(CustomerSession).where(CustomerSession.expires <= int(time.time())))
    db.add(CustomerSession(digest=session_digest(token), customer_id=customer.id, expires=int(time.time()) + TTL))
    db.commit()
    response.set_cookie(COOKIE, token, max_age=TTL, httponly=True, secure=request.url.scheme == "https", samesite="lax", path="/")
    return public(customer)

@router.post("/register", status_code=201)
def register(data: Registration, request: Request, response: Response, db: Db):
    salt = secrets.token_bytes(16)
    customer = Customer(email=data.email, name=data.name.strip(), phone=data.phone.strip(), address=data.address.strip(),
                        password_hash=salt.hex() + "." + password_digest(data.password, salt))
    db.add(customer)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Этот адрес уже зарегистрирован")
    return start_session(db, customer, request, response)

@router.post("/login")
def login(data: Credentials, request: Request, response: Response, db: Db):
    customer = db.scalar(select(Customer).where(Customer.email == data.email))
    salt, stored = customer.password_hash.split(".") if customer else ("00" * 16, "00" * 32)
    if not secrets.compare_digest(password_digest(data.password, bytes.fromhex(salt)), stored) or customer is None:
        raise HTTPException(401, "Проверьте почту и пароль")
    return start_session(db, customer, request, response)

@router.get("/me")
def me(request: Request, db: Db):
    customer = current_customer(request, db)
    return public(customer) if customer else None

@router.put("/me")
def update_profile(data: Profile, customer: Member, db: Db):
    for key, value in data.model_dump().items():
        setattr(customer, key, value.strip())
    db.commit()
    return public(customer)

@router.get("/orders", response_model=list[OrderOut])
def history(customer: Member, db: Db):
    return db.scalars(select(Order).where(Order.customer_id == customer.id)
                      .options(selectinload(Order.items)).order_by(Order.id.desc())).all()

@router.post("/logout")
def logout(request: Request, response: Response, db: Db):
    token = request.cookies.get(COOKIE)
    if token:
        db.execute(delete(CustomerSession).where(CustomerSession.digest == session_digest(token)))
        db.commit()
    response.delete_cookie(COOKIE, path="/")
    return {"ok": True}
class PasswordChange(BaseModel):
    current: str = Field(min_length=8, max_length=128)
    password: str = Field(min_length=8, max_length=128)

@router.put("/password")
def change_password(data: PasswordChange, customer: Member, db: Db, request: Request, response: Response):
    salt, stored = customer.password_hash.split(".")
    if not secrets.compare_digest(stored, password_digest(data.current, bytes.fromhex(salt))):
        raise HTTPException(403, "Текущий пароль введён неверно")
    new_salt = secrets.token_bytes(16)
    customer.password_hash = new_salt.hex() + "." + password_digest(data.password, new_salt)
    db.execute(delete(CustomerSession).where(CustomerSession.customer_id == customer.id))
    return start_session(db, customer, request, response)
