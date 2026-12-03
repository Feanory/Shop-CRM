# Контракти: Питання до звітів

Вибір Gemini і способу підключення — у [ADR 0005](../../adr/0005-report-questions-ai.md).

## Схема БД (Prisma)
Змін і міграції немає. Розмова живе лише в браузері (AC-20).

## API

### `GET /api/reports/order-list?days=14&brand=Kallos` (AC-2…AC-12, AC-14, AC-16)
Лише `@Roles('OWNER')`, AI не потрібен. `days` — ціле 1–90, за замовчуванням 14. `brand` — необов'язковий, точний збіг без урахування регістру.

Відповідь `200`:
```json
{
  "days": 14,
  "brand": null,
  "items": [
    { "productId": 12, "sku": "KL-101", "name": "Мус для волосся", "brand": "Kallos", "stock": 4, "sold": 30, "order": 10, "sum": "1200.00" }
  ],
  "total": "1200.00"
}
```
- `sold`, `order` — за формулою зі spec. Повернення віднімаються за датою повернення, як у `ReportsService.summary`.
- `sum` = `order` × `purchasePrice` (`Decimal`); `null`, якщо ціна 0. `total` — сума відомих `sum`; `null`, якщо всі `null`.
- Порядок: бренд, потім назва (`localeCompare`, `uk`); без бренду — в кінці.
- Помилки: `400` — `days` поза межами; `401`; `403` — продавець.

### `POST /api/report-questions` (AC-2, AC-15…AC-19, AC-21…AC-34)
`@Roles('OWNER')` і `@NoMcp()`: MCP-клієнт сам є AI, і йому не треба витрачати ліміт Gemini.

Запит:
```json
{
  "question": "а тільки Kallos?",
  "history": [{ "question": "Що замовити?", "answer": "Найперше замовте мус..." }],
  "explainOrderList": false
}
```
- `question` — після обрізання пробілів 1–500 символів, інакше `400` «Питання має містити від 1 до 500 символів» (AC-21).
- `history` — необов'язкова, не більше 6 пар, `question` до 500 і `answer` до 4000 символів. Так тіло запиту вміщується в ліміт Nest 100 КБ.
- `explainOrderList: true` надсилає кнопка «Що замовити?». Сервер сам рахує список на 14 днів і вкладає в запит **результат інструмента `order_list`** (ті самі дозволені поля, до 100 рядків, без `sum` і `total` суми), а не відповідь `GET /reports/order-list`. Інструментів моделі при цьому не дає. `orderList` у відповіді тоді `null`, бо таблиця вже на екрані (AC-15).

Відповідь завжди `200`, навіть коли AI не відповів: таблиця і помилка мають дійти разом (AC-33).
```json
{ "answer": "Найперше замовте мус Kallos...", "orderList": null, "error": null }
```
- `answer` — звичайний текст або `null`. `orderList` — останній список, який запросила модель, у форматі `GET /reports/order-list`, або `null`.
- `error` — текст для власника або `null`. Рівно одне з `answer` і `error` не `null`.
- Помилки запиту: `400`, `401`, `403` (продавець або MCP).

| Що сталося | `error` | AC |
|---|---|---|
| `GEMINI_API_KEY` порожній | AI не налаштований: додайте ключ Gemini в налаштування сервера | AC-23 |
| `401`, `403` або `400` з `API_KEY_INVALID` у тілі | Gemini не прийняв ключ. Перевірте його в налаштуваннях сервера | AC-24 |
| `429` | Вичерпано безкоштовний ліміт Gemini. Спробуйте пізніше | AC-25 |
| `5xx`, збій мережі, минуло 60 с | AI зараз не відповідає. Спробуйте ще раз | AC-26 |
| Немає тексту, відповідь заблокована, або після 5 раундів модель знову просить дані | AI не зміг відповісти. Спробуйте сформулювати питання інакше | AC-27 |
| Те саме з `explainOrderList` | AI не зміг пояснити список | AC-16 |
| Інші `4xx` | Gemini відхилив запит. Перевірте налаштування моделі на сервері | AC-31 |

## Виклик Gemini (`gemini-client.ts`)
`POST https://generativelanguage.googleapis.com/v1beta/interactions`, заголовок `x-goog-api-key`, через `fetch`.
```json
{
  "model": "gemini-3.8-flash",
  "store": false,
  "system_instruction": "...",
  "tools": [{ "type": "function", "name": "order_list", "description": "...", "parameters": { "type": "object", "properties": {} } }],
  "input": [{ "type": "user_input", "content": [{ "type": "text", "text": "..." }] }],
  "generation_config": { "thinking_level": "low" }
}
```
- Історія — пари `user_input` / `model_output` зі звичайним текстом.
- Якщо у відповіді в `steps` є `function_call` (`id`, `name`, `arguments`), сервер додає до `input` **усі** отримані `steps` без змін (серед них `thought` з підписом), потім для кожного виклику `{ "type": "function_result", "call_id", "name", "result": "<JSON>" }` і питає знову. Помилка в аргументах — `is_error: true` з поясненням. Раунд — одна відповідь моделі з викликами, скільки б їх у ній не було; раундів не більше 5.
- Текст відповіді — усі `text` з кроків `model_output`.
- Один `AbortSignal.timeout(60_000)` на все питання. Повторів на тій самій моделі немає.
- **Запасна модель (AC-35).** На `429` або `5xx` від основної моделі сервіс починає питання **спочатку** на `gemini-3.5-flash-lite`, у межах тих самих 60 с. Продовжувати посеред розмови не можна: підписи в кроках `thought` належать моделі, яка їх створила. Збій мережі, тайм-аут та інші `4xx` запасну модель не викликають. Якщо не відповіла і вона, показуємо її помилку. Якщо основна модель у `GEMINI_MODEL` і є запасною, другої спроби немає.
- Форма звірена з типами `@google/genai` 3.7.0; помилка хибного ключа перевірена живим запитом (`400`, тіло — масив `[{ "error": ... }]`). Увесь ланцюжок перевірено справжнім ключем 2026-12-03 на `gemini-3.5-flash-lite`: виклики інструментів, повернення `thought` без змін, історія звичайним текстом, режим `explainOrderList`, живий `429`. `gemini-3.8-flash` того вечора весь час відповідала `503` («high demand»).
- У лог — лише HTTP-статус і код помилки; ключ, питання, відповіді та тіла запитів не логуються.

### Інструменти моделі (AC-17…AC-19, AC-28, AC-29, AC-32, AC-34)
Усі лише читають. Кожен повертає `{ "total": N, "rows": [...] }`, не більше 100 рядків, і складає рядок **з переліку дозволених полів**, а не вирізає заборонені. Дати — `YYYY-MM-DD` за Києвом, обидва дні включно (`kyivDayRange`).

| Інструмент | Параметри | Поля рядка |
|---|---|---|
| `order_list` | `days?`, `brand?` | name, sku, brand, stock, sold, order (найбільше `order` першим) |
| `products` | `query?`, `stock?`: all, in, low, out | name, sku, brand, category, stock, minStock, retailPrice (за назвою) |
| `product_sales` | `from`, `to`, `query?` | name, sku, brand, quantity, revenue (найбільша кількість першою) |
| `sales_summary` | `from`, `to` | один рядок: revenue, returns, receipts |
| `sales_by_day` | `from`, `to` | day, receipts, discount, revenue |
| `sales_by_group` | `from`, `to`, `groupBy`: brand, category | group, quantity, discount, revenue |
| `dead_stock` | `days?` (60; 1–3650) | name, sku, brand, stock, lastSaleAt (найбільший залишок першим) |

`product_sales` і `dead_stock` — нові запити: наявний `deadStock` обрізає список за собівартістю. Інструкція моделі: відповідати українською звичайним текстом без Markdown; числа брати лише з інструментів; сьогоднішня київська дата; про прибуток, націнку й собівартість казати, що цих даних немає, і радити вкладки «Продажі» та «Склад»; якщо `total` більший за кількість рядків, сказати, що бачить не все.

## Спільні типи (`packages/shared`)
`OrderListItem`, `OrderList`, `QuestionTurn` (`question`, `answer`), `AskQuestionRequest`, `AskQuestionResponse`.

## Модулі
- `reports/`: `order-quantity.ts` (формула), `order-list.service.ts`; `ReportsModule` експортує `ReportsService` і `OrderListService`.
- `report-questions/`: контролер, сервіс (цикл раундів), DTO, `gemini-client.ts`, `gemini-config.ts`, `gemini-errors.ts`, `ai-tools.ts`, `ai-sales.service.ts` (нові запити), `system-instruction.ts`.
- Нові маршрути додаються в `auth/access-matrix.test.ts`.

## Шлях у продакшн
- **Браузер:** Funnel → nginx (basic auth, чекає 120 с) → `/api` з cookie сесії і `X-Requested-With`. 60 с вміщуються, nginx не змінюється.
- **API → Google:** вихідний HTTPS на `generativelanguage.googleapis.com:443`; обмежень на вихід у compose немає.
- **MCP:** `order-list` доступний з токеном, як інші звіти; `report-questions` повертає `403`.
- **CI, інтеграційні та e2e тести:** до Gemini не звертаються. Юніт-тести підміняють `fetch`. `e2e/stand.ts` явно задає `GEMINI_API_KEY: ''`, бо інакше API підхопить ключ з локального `.env`.

## Змінні оточення
Обидві необов'язкові; додаються в `.env.example` і `docker-compose.prod.yml`. Неправильне значення пише помилку в лог при старті, але **не зупиняє API**: через AI каса не повинна впасти.

| Змінна | Формат | Порожня | Неправильна |
|---|---|---|---|
| `GEMINI_API_KEY` | без пробілів і переносів рядка | AI вимкнений, AC-23 | лог `GEMINI_API_KEY contains spaces or line breaks; AI questions will fail`; на питання — повідомлення AC-24 без запиту до Google |
| `GEMINI_MODEL` | `a-z`, `0-9`, `.`, `-` | `gemini-3.8-flash` | лог `GEMINI_MODEL is not a valid model id; using gemini-3.8-flash` |

## Покриття AC
| AC | Контракт |
|---|---|
| AC-1, AC-13, AC-20, AC-22, AC-30 | [ux-flow.md](ux-flow.md) |
| AC-2 | ролі обох маршрутів + ux-flow |
| AC-3…AC-12, AC-14 | `GET /reports/order-list` |
| AC-15, AC-16, AC-33 | `explainOrderList`, `orderList` разом з `error` |
| AC-17, AC-19 | `order_list`, `history` |
| AC-18 | `answer` як текст + ux-flow |
| AC-21 | перевірка `question` |
| AC-23…AC-27, AC-31 | таблиця помилок |
| AC-35 | запасна модель |
| AC-28, AC-29, AC-32, AC-34 | інструменти моделі та інструкція; для AC-28 також `explainOrderList` |

## Handoff
Ендпоінтів: 2 нові. Міграції немає. ADR 0005. Далі: /tasks report-questions.
