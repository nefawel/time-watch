# Time Watch

Витрина и backend магазина наручных часов на Next.js, FastAPI и PostgreSQL. Каталог, цены, остатки, фотографии и подтверждённые характеристики добавляет владелец через админку. Демонстрационные товары разрешены только в локальной разработке.

В репозитории пока нет настроенного платёжного провайдера и службы доставки. Магазин поддерживает ручное подтверждение оплаты и доставки, а также локальный sandbox для тестирования. Он не списывает деньги и не отправляет посылки.

## Запуск с Docker Compose

Нужны Docker с Compose и Node.js. В корне проекта скопируйте пример окружения и задайте сильный пароль базы данных. Для Compose используйте буквы, цифры, дефис и подчёркивание, так как пароль подставляется в URL подключения.

```powershell
Copy-Item .env.example .env
```

Затем запустите PostgreSQL и API. Compose применит Alembic-миграции при старте API.

```powershell
docker compose up --build -d
docker compose logs -f api
```

Создайте первую учётную запись владельца. Команда запросит электронную почту и пароль в терминале и сработает только при пустой таблице администраторов.

```powershell
docker compose exec api python -m app.bootstrap_admin
```

Запустите Next.js в отдельном терминале.

```powershell
cd frontend
npm install
$env:BACKEND_URL = "http://127.0.0.1:8000"
$env:NEXT_PUBLIC_SITE_URL = "http://localhost:3000"
$env:STORE_CONTENT_READY = "false"
npm run dev
```

Сайт откроется на `http://localhost:3000`, админка на `http://localhost:3000/admin`, документация API на `http://localhost:8000/docs`.

## Локальный запуск

```powershell
cd backend
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
$env:DATABASE_URL = "sqlite:///./timewatch.db"
$env:APP_ENVIRONMENT = "development"
alembic upgrade head
python -m app.bootstrap_admin
uvicorn app.main:app --reload
```

Для разработки с PostgreSQL задайте `DATABASE_URL` в формате `postgresql+psycopg://user:password@localhost:5432/timewatch`. В тестовом режиме база SQLite создаётся автоматически тестами.

Запуск фронтенда описан выше. Next.js обращается к API через переменную `BACKEND_URL`.

Демо-каталог можно добавить только при `APP_ENVIRONMENT=development`.

```powershell
cd backend
python seed.py
```

Скрипт также добавляет демонстрационный самовывоз и ручную оплату без списания денег, чтобы локально проверить оформление заказа. Эти варианты помечены как демо и не используются в production. Для реального магазина настройте собственные способы доставки и оплаты в админке.

## Переменные окружения

Для Docker Compose задаются значения в корневом `.env`. Не публикуйте этот файл и секреты.

- `POSTGRES_PASSWORD` задаёт пароль PostgreSQL.
- `APP_ENVIRONMENT` принимает `development`, `test` или `production`.
- `CORS_ORIGINS` содержит разрешённые origin адреса через запятую.
- `ADMIN_SESSION_HOURS` задаёт срок административной сессии от 1 до 720 часов.
- `PAYMENT_PROVIDER` по умолчанию равен `unconfigured`. Значение `sandbox` включает только локальный тестовый провайдер при `APP_ENVIRONMENT=development` или `test`.
- `PAYMENT_WEBHOOK_SECRET` задаёт секрет подписи тестового webhook.
- `RESERVATION_MINUTES` задаёт время удержания товара при ожидании оплаты.
- `STORAGE_BACKEND` принимает `local` или `s3`.
- `LOCAL_ASSET_DIR` задаёт папку локальных медиафайлов. Compose подключает её к `frontend/public/assets`.
- `S3_ENDPOINT_URL`, `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` и `S3_PUBLIC_BASE_URL` настраивают S3-совместимое хранилище.
- `SITE_URL` задаёт публичный адрес магазина для backend.

Для Next.js задайте `BACKEND_URL`, `API_URL`, `NEXT_PUBLIC_SITE_URL` и `STORE_CONTENT_READY` в окружении процесса фронтенда. `BACKEND_URL` используется для запросов через Next.js, `API_URL` для метаданных товаров и sitemap на сервере. `STORE_CONTENT_READY=true` включает индексацию страниц магазина и юридических страниц. Устанавливайте его после заполнения и проверки данных о продавце и условиях продажи.

Первого владельца создаёт `python -m app.bootstrap_admin`. Общего ключа администратора больше нет. Владелец может создавать сотрудников с ролями каталога или заказов. В разделе заказов показываются безопасно сохранённые коды ошибок интеграций без webhook-тела, платёжных секретов или контактов покупателей.

## Оплата и доставка

Настройте способы оплаты и доставки в админке на вкладке «Оплата и доставка». Ручная оплата требует, чтобы магазин отдельно проверил поступление платежа и подтвердил заказ. Ручной тариф доставки является фиксированной суммой, которую задаёт владелец. Для внешней интеграции нужно добавить адаптер сервиса, его секреты и обработчик подписанных событий.

Для локальной проверки можно включить sandbox через `PAYMENT_PROVIDER=sandbox`, `APP_ENVIRONMENT=development` и добавить sandbox-способы в админке. Sandbox симулирует оплату и тариф, не обращаясь к реальным компаниям.

## Данные магазина перед публикацией

Страницы контактов, оплаты и доставки, возврата, конфиденциальности и условий продажи содержат места для заполнения. Перед индексацией укажите подтверждённые сведения о юридическом лице или продавце, адресе и способах связи, реквизитах оплаты, тарифах и сроках доставки, сроках и порядке возврата, обработке персональных данных и гарантийных условиях товаров. Не включайте `STORE_CONTENT_READY`, пока эти страницы не проверены.

Для production также потребуются домен и HTTPS, соответствующие `SITE_URL`, `NEXT_PUBLIC_SITE_URL`, `API_URL`, `BACKEND_URL` и `CORS_ORIGINS`, учётная запись платёжного сервиса с его секретами и форматом подписи webhook, договор и API-данные перевозчика с тарифами и правилами отслеживания, а также S3-совместимое хранилище. Добавьте в каталог реальные фотографии, цены, остатки и проверенные характеристики. Эти интеграции и данные в репозитории не настроены.

## Проверки

Backend-тесты запускаются из `backend`.

```powershell
pip install -r requirements-dev.txt
python -m pytest -q
```

Проверка типов и production-сборка запускаются из `frontend`.

```powershell
node node_modules/typescript/bin/tsc --noEmit
npm run build
```
