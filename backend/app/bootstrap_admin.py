import getpass
import re
import secrets
import sys

from sqlalchemy import select
from sqlalchemy.orm import Session

from .account import password_digest
from .db import engine
from .models import AdminUser


def main() -> int:
    with Session(engine) as db:
        if db.scalar(select(AdminUser.id).limit(1)):
            print("Администратор уже создан. Новый владелец не добавлен.")
            return 1

        email = input("Электронная почта владельца: ").strip().casefold()
        name = input("Имя владельца: ").strip()
        password = getpass.getpass("Пароль (не менее 12 символов): ")
        confirmation = getpass.getpass("Повторите пароль: ")
        if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
            print("Укажите корректный адрес электронной почты.")
            return 2
        if len(name) < 2 or len(name) > 120:
            print("Имя должно содержать от 2 до 120 символов.")
            return 2
        if len(password) < 12 or len(password) > 128:
            print("Пароль должен содержать от 12 до 128 символов.")
            return 2
        if password != confirmation:
            print("Пароли не совпали.")
            return 2
        salt = secrets.token_bytes(16)
        user = AdminUser(
            email=email,
            name=name,
            role="owner",
            password_hash=f"{salt.hex()}.{password_digest(password, salt)}",
        )
        db.add(user)
        try:
            db.commit()
        except Exception:
            db.rollback()
            print("Не удалось создать администратора. Проверьте конфигурацию базы.")
            return 3
    print("Учётная запись владельца создана.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
