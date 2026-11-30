# Store CRM

CRM/POS для невеликого магазину косметики: склад, каса, клієнти, звіти, синхронізація з Horoshop і AI-асистент на Claude.

## Стек

| Частина | Технології |
|---|---|
| `apps/web` | React 19 + TypeScript 7 + Vite 8 + React Compiler |
| `apps/api` | NestJS 12 + Prisma 7 + PostgreSQL 16 |
| `apps/mcp` | MCP-сервер (`@modelcontextprotocol/sdk`) — доступ Claude до даних магазину |
| `packages/shared` | Спільні TS-типи |

## Запуск

```bash
cp .env.example .env
npm install
npm run db:up        # Postgres у Docker (порт 5433)
npm run db:migrate   # застосовує міграції
npm run dev          # API на :3000, фронт на :5173
npm test             # unit-тести всіх застосунків
npm run test:int -w api  # інтеграційні тести API на справжньому Postgres (Testcontainers, потрібен Docker)
npm run test:e2e     # e2e (Playwright) на окремому Postgres і порту 3100/5174, потрібен Docker
```

Додати тестові товари: `npm run db:studio` або форма на вкладці «Товари».

## Деплой (Docker + Coolify)

Прод-стек описаний у `docker-compose.prod.yml`: `db` (Postgres), `api` (NestJS, при старті виконує `prisma migrate deploy`) і `web` (nginx: статика Vite, проксі `/api` → `api:3000`, basic auth на весь сайт). Назовні відкритий лише `web`.

1. На сервері перевірити, що порти 80/443/8000 вільні (`docker ps`, `ss -tlnp`).
2. Встановити Coolify: `curl -fsSL https://cdn.coollabs.io/coolify/install.sh | sudo bash`, відкрити `http://<ip>:8000`, створити адміна.
3. Sources → GitHub App → дати доступ до цього репозиторію (автодеплой з гілки `production`, не з `main`).
4. New Resource → репозиторій → Build Pack **Docker Compose** → файл `/docker-compose.prod.yml`.
5. Environment Variables: `BASIC_AUTH_USER`, `BASIC_AUTH_PASSWORD` (обовʼязково, без них `web` не стартує), за потреби `CHECKBOX_*`. `SERVICE_PASSWORD_POSTGRES` і домен (`*.sslip.io`) Coolify генерує сам.
6. Deploy. Бекапи Postgres вмикаються в Coolify (сервіс `db` → Backups).

Перевірити локально: `docker compose -f docker-compose.prod.yml build`.

CI (`.github/workflows/ci.yml`) на кожен PR і push у `main` проганяє typecheck, unit-тести, інтеграційні тести на Postgres, e2e-тести (Playwright) і збірку обох Docker-образів. Coolify стежить за гілкою `production`: після push у `main`, коли всі перевірки зелені, job `Promote to production` пересуває `production` на цей коміт, і тільки тоді Coolify деплоїть. Червоний `main` у прод не потрапляє. Руками в `production` не пушити.

## Що вже є

- Товари: CRUD, пошук за назвою, брендом, артикулом, штрихкодом, нотою аромату
- Прихід товару (`POST /api/products/receipts`) з журналом рухів
- Каса: сканування штрихкоду, кошик, оплата готівкою або карткою, клієнт за телефоном
- Продаж в одній транзакції: перевірка залишку, списання, записи в `StockMovement`
- Заглушка фіскалізації (`FiscalService`), продаж зберігається навіть якщо ПРРО недоступний
- Звіти: виручка і топ товарів за період, товари що закінчуються
- MCP-сервер з read-only інструментами: `search_products`, `low_stock`, `sales_summary`

## Roadmap

**MVP**
- [ ] Checkbox (ПРРО): логін касира, зміни, фіскальний чек, повернення
- [ ] Імпорт товарів і залишків з Torgsoft (Excel/CSV)
- [ ] Постачальники та UI для приходу
- [ ] Бонусна система клієнтів
- [ ] Авторизація (власник / продавець)

**Horoshop**
- [ ] Вивантаження залишків і цін на сайт (cron)
- [ ] Імпорт замовлень із сайту як `Sale` з `source = HOROSHOP`

**AI (Claude)**
- [ ] Розпізнавання накладної: фото/PDF → чернетка приходу → підтвердження людиною
- [ ] Чат-асистент власника в адмінці (Agent SDK + MCP-сервер)
- [ ] Генерація описів товарів для Horoshop
- [ ] Рекомендації клієнтам за історією покупок

## Архітектурні рішення

- **Залишок денормалізований** у `Product.stock` для швидкої каси, а `StockMovement` є журналом для аудиту та відновлення.
- **Фіскалізація поза транзакцією БД**: збій ПРРО не губить продаж, статус `FAILED` можна повторити.
- **AI лише читає і пропонує**. Будь-який запис у БД підтверджує людина (human-in-the-loop).
- **MCP ходить через REST API**, а не напряму в БД, тож бізнес-правила живуть в одному місці.
