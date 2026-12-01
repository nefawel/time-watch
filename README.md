# Time Watch

Начальная версия интернет-магазина наручных часов: Next.js, FastAPI и PostgreSQL. Каталог, тестовые изображения и цены демонстрационные. Реальная оплата, доставка и регистрация покупателей пока не подключены.

## Запуск с Docker

Нужны Docker с Compose и Node.js. В корне проекта скопируйте `.env.example` в `.env`, задайте собственные надёжные `POSTGRES_PASSWORD` и `ADMIN_TOKEN` (используйте символы, безопасные для URL: буквы, цифры, `-` и `_`). Не публикуйте `.env`.

```powershell
Copy-Item .env.example .env
# Отредактируйте .env, затем:
docker compose up --build -d
docker compose exec api python seed.py
cd frontend
npm install
npm run dev
```

Откройте `http://localhost:3000`. API и его документация: `http://localhost:8000/docs`. Админка: `http://localhost:3000/admin`; для входа используйте значение `ADMIN_TOKEN` из `.env`. Демонстрационные товары добавляются только в пустой каталог.

## Локальный запуск API

При наличии PostgreSQL создайте базу и пользователя, затем установите переменные `DATABASE_URL` (например `postgresql+psycopg://user:password@localhost:5432/timewatch`) и `ADMIN_TOKEN` в окружении или файле `backend/.env`.

```powershell
cd backend
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
alembic upgrade head
python seed.py
uvicorn app.main:app --reload
```

Админка первой версии использует общий ключ доступа, хранящийся в памяти вкладки. Это начальный механизм для локальной разработки; до публичного запуска нужны полноценные учётные записи, безопасная сессия, HTTPS, ограничение попыток входа и защита приватных данных. Смена статуса заказа пока не поддерживает отмену и возврат остатков. Корзина сохраняется в локальном хранилище браузера на текущем устройстве; цена и наличие повторно проверяются при заказе.
