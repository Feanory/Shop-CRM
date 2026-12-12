# Задачі: Розпізнавання накладних постачальника

Порядок: T-01 → T-02 → T-03 → **T-04 (жива перевірка)** → T-05, T-06, T-09, T-10 → T-07 → T-08 → T-11 → T-12 → T-13, T-14 → T-15 → T-16 → T-17.
- **T-04 — ручна жива перевірка Gemini** одразу після того, як з'явилися запит і розбір відповіді (правило з ретро error-tracking). Її результат може змінити контракти (HEIC, ліміт, схема) до того, як на них збудовано решту.
- T-05, T-06, T-09 і T-10 не залежать одна від одної (різні файли) і можуть іти паралельно.
- T-13 і T-14 (компоненти) не залежать одна від одної.
- **T-17 — ручна перевірка на dev-стенді зі справжнім Gemini.**

Після кожної задачі `npm run typecheck` і `npm test` зелені; для T-01, T-06, T-08, T-09, T-10 ще `npm run test:int -w api`. Жоден автотест не звертається до Gemini: `fetch` або `GeminiClient` підміняються.

---

### [x] T-01 Schema, migration and shared types
Залежить від: — · Закриває: — (основа для AC-20, AC-24, AC-26, AC-28)
Файли: `apps/api/prisma/schema.prisma`, нова міграція `apps/api/prisma/migrations/<timestamp>_invoice_recognition/migration.sql`, `packages/shared/src/index.ts`

Контекст (скопійовано, з джерелом):
- [contracts.md#Схема БД] `SupplierItemMatch { id, supplierId → Supplier (onDelete Cascade), itemNo VarChar(40), productId → Product (onDelete Cascade), updatedAt; @@unique([supplierId, itemNo]) }`; `ProductTypeTranslation { id, source VarChar(200) @unique, target VarChar(200), updatedAt }`. `Supplier` і `Product` — зворотні зв'язки `itemMatches`. Наявні рядки не змінюються.
- [contracts.md#Спільні типи] `RecognizeInvoiceFile { mimeType, data }`, `RecognizeInvoiceRequest { supplierId, rate, delivery?, files }`, `RecognizedLineStatus = 'memory' | 'check' | 'notFound'`, `RecognizedLine { itemNo, scent, type, typeUk, quantity, unitCost, status, product, candidates }`, `RecognizeInvoiceResponse { invoiceNumber, note, brand, linesSubtotal, expectedTotal, warnings, lines }`, `ItemMatch { itemNo, productId }`; `SaveReceiptRequest.itemMatches?: ItemMatch[]`; `NewProduct.invoiceLine?: { type, scent }` (web-тип `NewProduct` у `apps/web/src/types/product.ts`, якщо він не спільний). Гроші — рядки.

Чек-ліст: міграція створюється `prisma migrate dev --create-only`, перевіряється SQL · типи лише для API-контракту, без логіки.
Definition of done: `npm run db:migrate` застосовує міграцію на чистій базі; `npm run test:int -w api` зелений (Testcontainers застосовує міграції); typecheck зелений.

---

### [x] T-02 Gemini client: error kind and response format
Залежить від: — · Закриває: AC-30, AC-31 (на рівні клієнта)
Файли: `apps/api/src/report-questions/gemini-errors.ts`, `gemini-client.ts`, `report-questions.module.ts` з тестами

Контекст:
- [contracts.md#Виклик Gemini] `GeminiError` отримує `kind`: `notConfigured`, `keyRejected` (ключ з пробілами; `401`/`403`/`400` з `API_KEY_INVALID`), `overloaded` (`429`, `5xx`, збій мережі, тайм-аут), `badResponse` (тіло відповіді не JSON), `rejected` (інші `4xx`). `message` і `fallbackMayHelp` — без змін, тож питання до звітів працюють як раніше.
- `createInteraction` отримує необов'язковий `responseFormat`; якщо задано — у тілі `response_format`. Модуль експортує `GEMINI_CLIENT`.

Чек-ліст: наявні тести `report-questions` не змінюються і зелені · ключ і тіла не логуються.
Definition of done: unit-тести: кожен `kind` для кожного випадку; `response_format` є в тілі, коли задано, і відсутній, коли ні.

---

### [x] T-03 Gemini request and response parsing for invoices
Залежить від: T-01, T-02 · Закриває: AC-33 (білий список), AC-13 (нормалізація)
Файли: нові `apps/api/src/receipts/invoice-recognition/system-instruction.ts`, `recognition-request.ts`, `recognition-response.ts` з тестами

Контекст:
- [contracts.md#Виклик Gemini] Вхід: один `user_input` з парами `{ type: 'text', text: 'Зображення N' }` + `{ type: 'image', data, mime_type }`; PDF — одна частина `{ type: 'document', data, mime_type: 'application/pdf' }`. `response_format: { type: 'text', mime_type: 'application/json', schema }`. Схема: `header { orderNumber, brand, subtotal, tax, orderDiscount }`, `lines [{ image, itemNo, scent, type, typeUk, quantity, sum }]`, усі поля можуть бути `null`.
- Інструкція: лише товарні рядки; суми — рядки з крапкою; `sum` — сума рядка, як надруковано; `typeUk` — коротка назва типу українською («Антисептик»); нічого про отримувача, адресу, оплату.
- Розбір: текст з останнього кроку `model_output` → `JSON.parse`; не JSON або не та форма — `GeminiError` `kind: 'rejected'` з повідомленням «Не вдалося розпізнати накладну, спробуйте ще раз». Береться лише білий список полів. Нормалізація: `quantity` — ціле ≥ 1, інакше `null`; гроші (`sum`, `subtotal`, `tax`, `orderDiscount`) — прибрати `$`, `USD`, пробіли, коми тисяч, далі `^\d+(\.\d{1,2})?$`, інакше `null`; рядки обрізати, порожні → `null`; `itemNo` > 40 символів → `null`; `scent`, `type`, `typeUk` — до 200, `orderNumber`, `brand` — до 100 символів (довші обрізаються). Рядків > 200 — та сама помилка.
- [spec.md#AC-33] Ім'я й адреса отримувача не повертаються, не зберігаються, не логуються.

Чек-ліст: чисті функції · гроші як рядки до T-05 (там `Decimal`) · жодних полів поза схемою.
Definition of done: unit-тести: форма запиту для зображень і PDF; розбір валідної відповіді; зайві поля (наприклад `shipTo`) відкинуто; кожне правило нормалізації; не JSON і чужа форма → помилка.

---

### [x] T-04 Live check with real Gemini on the sample screenshots (manual)
Залежить від: T-03 · Закриває: — (перевіряє припущення G1–G7 з `contracts.md`)
Файли: за потреби `contracts.md`, `spec.md`, код T-02/T-03 і їхні тести; скрипт перевірки — у scratchpad, у репозиторій не потрапляє.

Контекст: [contracts.md#Припущення про Gemini] G1 формат зображень і PDF; G2 HEIC; G3 запит до ~14 МБ; G4 `response_format` дає JSON у `model_output`; G5 `store: false` (лише фіксуємо, що Files API не використовуємо); G6 4 скріншоти з `invoice/` → 16 рядків, сума $88.35, правильні Item No і кількості, ≤ 90 с; G7 осмислений `typeUk`. Скрипт будує запит функціями T-03 і надсилає через `GeminiClient` з ключем з `.env` (ключ і відповідь не друкуються, лише розібрані рядки без даних отримувача).
Definition of done: результат записано тут під задачею (що працює, на якій моделі, час); розбіжності виправлено в коді, тестах і контрактах; якщо HEIC або 10 МБ не працюють — spec і контракти змінено, власник погодив.

**Результат (2026-12-12).** Скрипт у scratchpad будував запит функціями T-03 і надсилав через `GeminiClient`; ключ і сирі відповіді не виводились.

| Вхід | Модель | Час | Рядків | Сума |
|---|---|---|---|---|
| 4 PNG (1,9 МБ) | `gemini-3.8-flash` | 35,2 с | 16 | $88.35 |
| PDF, 4 сторінки (0,5 МБ) | `gemini-3.8-flash` | 34,9 с | 16 | $88.35 |
| 4 HEIC (0,3 МБ) | `gemini-3.8-flash` → `503` за 2,9 с → `gemini-3.5-flash-lite` | 3,4 с | 16 | $88.35 |
| 4 HEIC | `gemini-3.8-flash` | 43,6 с | 16 | $88.35 |
| 10 JPEG (11,4 МБ) | `gemini-3.8-flash` | 48,4 с | 16 | $88.35 |
| 4 PNG | лише `gemini-3.5-flash-lite` | 4,2 с | 16 | $88.35 |

- Item No, аромат, тип, кількість і сума збігаються зі скріншотами на обох моделях; підсумок шапки `88.35`, податок `0.00`, номера замовлення на скріншотах немає (`null`), бренд «Bath & Body Works».
- `typeUk`: «Антисептик» стабільно; для «Car Fragrance Holder» моделі дають різне («Тримач для автопарфуму», «Тримач ароматизатора», «Тримач») — це закриває пам'ять перекладів.
- Змін у коді, тестах, spec і контрактах не потрібно; статуси G1–G7 і спостереження записано в `contracts.md`.

---

### [x] T-05 Dedupe, costs and note (Decimal)
Залежить від: T-03 · Закриває: AC-8, AC-9, AC-10, AC-11, AC-13, AC-14, AC-15, AC-16, AC-17 (сервер)
Файли: нові `apps/api/src/receipts/invoice-recognition/dedupe-lines.ts`, `invoice-costs.ts`, `recognition-note.ts` з тестами

Контекст:
- [contracts.md#Розрахунок, крок 2] Ключ — `itemNo|quantity|sum`, без `itemNo` — `scent|type|quantity|sum` (без регістру і зайвих пробілів). Кожного ключа лишається стільки, скільки його на зображенні, де він трапляється найчастіше; лишаються перші за порядком. [spec.md#AC-8] X раз на 1 і раз на 2 → 1; двічі на 1 і двічі на 2 → 2; двічі на 1 і раз на 2 → 2.
- [contracts.md#кроки 3–6] `S` = сума `sum` рядків, де `sum` не `null`. `S` > 0: частка = `delivery × sum / S` без округлення. `S` = 0 і `delivery` > 0: частки 0, попередження «Доставку $20.00 не розподілено: немає рядків із сумою». Ціна = `(sum + частка) × rate / quantity`, лише результат `toDecimalPlaces(2, ROUND_HALF_UP)`; `null`, якщо немає `quantity` чи `sum`. `expectedTotal` = `((S + розподілена доставка) × rate)` до копійки «половина вгору». Попередження: AC-9 «Сума рядків $84.17 не збігається з підсумком накладної $88.35. Можливо, якийсь скріншот пропущено» (якщо `subtotal` прочитано і ≠ `S`); AC-11 «У накладній є податок $3.20 і знижка на замовлення $10.00. У ціну закупівлі вони не враховані» (лише ненульові частини); порядок AC-9, AC-11, AC-14.
- [spec.md#AC-14…AC-17] Приклад: 16 рядків, `S` 88.35, доставка 20.00, курс 41.50 → Leather Stitched (Qty 3, $15.73) 266.86; Mahogany Teakwood (Qty 5, $4.01) 40.82; без доставки 217.60 і 33.28; `expectedTotal` 4496.53. Рядок $0.00 → 0.00.
- [contracts.md#note] «Розпізнано: курс 41,50, доставка $20.00»: курс з комою і введеними знаками, не менше двох (`41,5` → `41,50`, `41,5375` → `41,5375`), доставка з крапкою і двома знаками (`$0.00`).

Чек-ліст: лише `Prisma.Decimal`, жодного `number` для грошей · чисті функції.
Definition of done: unit-тести з усіма 16 рядками зразка (ціни, сума приходу 4496.65, `expectedTotal`), без доставки, рядок $0, `S` = 0 з доставкою, відсутні `quantity`/`sum`, усі три приклади AC-8, тексти попереджень, формат `note`.

---

### [x] T-06 Matching: item memory, type translation, name search
Залежить від: T-01, T-03 · Закриває: AC-20, AC-21, AC-22, AC-23, AC-24
Файли: нові `apps/api/src/receipts/invoice-recognition/line-matching.ts` (чиста логіка статусів) і `line-matching.repository.ts` (запити) з тестами; `line-matching.int.test.ts`

Контекст:
- [contracts.md#Зіставлення] 1) є `itemNo` і `SupplierItemMatch` (`supplierId`, `itemNo`) з **активним** товаром → `memory` (архівований — як без пам'яті). 2) немає `scent` або `typeUk` → `notFound`. 3) `$queryRaw`: активні товари, де `regexp_replace(lower(name), '\s+', ' ', 'g')` містить `scent` і `typeUk` (у нижньому регістрі, стиснуті пробіли, `escapeLike`), `ORDER BY name LIMIT 6`. Один → `check` з `product`, `candidates: []`; 2–6 → `check`, `product: null`, перші 5 у `candidates`; 0 → `notFound`. Пам'ять — одним запитом на всі `itemNo`.
- [contracts.md#AC-24] `typeUk` береться з `ProductTypeTranslation` (`source` = `type` обрізаний, стиснуті пробіли, lower case), якщо є, інакше від Gemini.
- [spec.md#AC-21] «Mahogany Teakwood / PocketBac Hand Sanitizer», переклад «Антисептик» → товар «Антисептик Mahogany Teakwood».

Чек-ліст: `escapeLike` з `prisma/like-pattern.ts` · лише читання.
Definition of done: unit-тести статусів; integration на Postgres: пам'ять з активним і архівованим товаром, переклад з пам'яті перемагає Gemini, подвійні пробіли й регістр у назві товару, 7 товарів з тим самим ароматом різних типів — знаходиться правильний.

---

### [x] T-07 Recognition service
Залежить від: T-02, T-03, T-05, T-06 · Закриває: AC-7, AC-12, AC-30, AC-31, AC-34, AC-35 (сервіс)
Файли: новий `apps/api/src/receipts/invoice-recognition/invoice-recognition.service.ts` з тестом; `apps/api/src/receipts/receipts.module.ts` (імпорт `ReportQuestionsModule` або провайдер `GEMINI_CLIENT`)

Контекст:
- [contracts.md#Виклик Gemini] Один `AbortSignal.timeout(90_000)` на обидві моделі. Власний цикл по `client.models`: `GeminiError` з `fallbackMayHelp` і є наступна модель → наступна; інакше кидає далі.
- [contracts.md#таблиця помилок] `notConfigured` → `503` `GEMINI_MESSAGES.notConfigured`; `keyRejected` → `502` `GEMINI_MESSAGES.keyRejected`; `overloaded` → `503` «Gemini зараз перевантажений, спробуйте за хвилину»; `badResponse`/`rejected` → `502` «Не вдалося розпізнати накладну, спробуйте ще раз»; 0 рядків → `422` «Не вдалося знайти товари на зображеннях».
- Збирає відповідь: розбір (T-03) → дублікати, ціни, попередження, `note` (T-05) → зіставлення (T-06) → `RecognizeInvoiceResponse`. Файли лише в пам'яті; нічого не пише в БД.

Чек-ліст: `Decimal` → рядки з двома знаками у відповіді · у лог лише статус і код (через клієнт) · жодних записів у БД.
Definition of done: unit-тести з підміненим `GeminiClient`: успіх (форма відповіді), запасна модель на `429`, без запасної на `400`, тайм-аут → `503`, кожен `kind` → код і текст, 0 рядків → `422`, жодного виклику запису Prisma.

---

### [x] T-08 Route, DTO and body limit
Залежить від: T-07 · Закриває: AC-2, AC-4, AC-5 (сервер), AC-33
Файли: нові `apps/api/src/receipts/invoice-recognition/invoice-recognition.dto.ts`, `recognize-body.ts` з тестами; `apps/api/src/receipts/receipts.controller.ts`, `apps/api/src/main.ts`, `apps/api/src/auth/access-matrix.test.ts`; `apps/api/src/receipts/invoice-recognition/invoice-recognition.int.test.ts`

Контекст:
- [contracts.md#POST /api/receipts/recognize] Метод `recognize` у `ReceiptsController` (клас має `@Roles('OWNER')`) + `@NoMcp()`, `@HttpCode(200)`. У `main.ts` на `/api/receipts/recognize`: `json({ limit: '14mb' })` і обробник помилок: `entity.too.large` → `413` «Можна до 10 зображень або один PDF, разом до 10 МБ»; невалідний JSON → `400` «Не вдалося прочитати запит».
- Перевірки (`400`): `supplierId` існує і активний — «Виберіть постачальника»; `rate` `^\d{1,4}([.,]\d{1,4})?$`, > 0, ≤ 1000 — «Курс має бути числом від 0,0001 до 1000, не більше 4 знаків після коми»; `delivery` (за замовчуванням `"0"`) `^\d{1,6}([.,]\d{1,2})?$` — «Доставка має бути числом від 0, не більше 2 знаків після коми»; `files` 1–10, `mimeType` ∈ `image/jpeg|png|webp|heic`, `application/pdf`, PDF один і без зображень, `data` base64, розкодовано ≤ 10 485 760 байт — «Можна до 10 зображень або один PDF, разом до 10 МБ».

Чек-ліст: шари controller (HTTP) / service · CSRF-заголовок як для інших POST · глобальний ліміт 100 КБ не змінюється.
Definition of done: unit-тести DTO і обробника помилок; integration (Postgres, підмінений `GEMINI_CLIENT`): власник 200, продавець 403, MCP-токен 403, архівований постачальник 400, тіло 15 МБ → 413 з текстом, інший маршрут з тілом 200 КБ і далі 413 (ліміт не розширився); відповідь на 16 рядків зразка з підміненим Gemini містить ціни 266.86 і 40.82 (AC-14 через увесь шлях); access-matrix оновлено.

---

### [x] T-09 Save item matches with the receipt
Залежить від: T-01 · Закриває: AC-28, AC-29
Файли: `apps/api/src/receipts/receipts.dto.ts`, `receipts.service.ts` з тестами; `apps/api/src/receipts/receipts.int.test.ts` (або новий `item-matches.int.test.ts`)

Контекст:
- [contracts.md#Збереження пам'яті] `SaveReceiptDto.itemMatches?: [{ itemNo (1–40), productId (int) }]`, до 1000; кожен `productId` має бути серед `items`, інакше `400` «Товар з пам'яті зіставлень не входить у прихід». `create` і `update` загортаються в `$transaction`; у ній upsert пар для `supplierId` приходу (новий товар замінює старий); `supplierId` `null` — пари ігноруються. Транзакція впала — не зберігається нічого.
- [spec.md#AC-28] Пара «постачальник приходу на момент збереження + Item No → товар рядка». Без поля поведінка маршрутів не змінюється.

Чек-ліст: транзакція БД · проведений прихід не редагується (як зараз).
Definition of done: unit-тести DTO і сервісу; integration: пари записано з приходом; повторне збереження з іншим товаром замінює пару; без постачальника — нічого; помилка в транзакції (неіснуючий товар) — ні приходу, ні пар.

---

### [x] T-10 Type translation memory on product create
Залежить від: T-01 · Закриває: AC-26, AC-35 (переклад лише при «Створити товар»)
Файли: новий `apps/api/src/products/type-translation.ts` з тестом; `apps/api/src/products/products.dto.ts`, `products.service.ts`, `products.controller.ts` з тестами; `apps/api/src/products/products.int.test.ts` (або новий `type-translation.int.test.ts`)

Контекст:
- [contracts.md#Пам'ять перекладів] `CreateProductDto.invoiceLine?: { type (1–200), scent (1–200) }`. `create` у `$transaction`; `invoiceLine` вилучається перед `product.create`. Якщо назва (без регістру, стиснуті пробіли) закінчується `scent` і перед ним непорожній текст — upsert `ProductTypeTranslation { source: type (обрізаний, стиснуті пробіли, lower case), target: текст перед ароматом як написав власник (обрізаний, стиснуті пробіли) }`. Інакше нічого.
- `@SellerForbids({ body: ['purchasePrice', 'invoiceLine'] })`; `UpdateProductDto` = `PartialType(OmitType(CreateProductDto, ['invoiceLine']))`.
- [spec.md#AC-26] «Санітайзер Mahogany Teakwood» → «PocketBac Hand Sanitizer → Санітайзер», замінює попередній.

Чек-ліст: транзакція БД · чиста функція для правила назви.
Definition of done: unit-тести правила (закінчується / не закінчується / порожній префікс / регістр і пробіли); integration: товар і переклад в одній транзакції, заміна перекладу, продавець з `invoiceLine` → 403, `PATCH` з `invoiceLine` не падає і поле ігнорується.

---

### [x] T-11 Web API modules and form helpers
Залежить від: T-01 · Закриває: AC-4, AC-5 (веб)
Файли: `apps/web/src/api/receipts.ts`, `apps/web/src/api/products.ts`, нові `apps/web/src/utils/fileToBase64.ts`, `invoiceFiles.ts`, `invoiceForm.ts`; `apps/web/src/utils/notify.ts` — усе з тестами

Контекст:
- [contracts.md#Веб] `recognizeInvoice(body, signal)` → `POST /receipts/recognize`; `createReceipt`/`updateReceipt` передають `itemMatches`; `createProduct` передає `invoiceLine`.
- `invoiceFiles`: тип з `File.type`, якщо порожній — за розширенням (`.jpg`/`.jpeg` → `image/jpeg`, `.png`, `.webp`, `.heic`, `.pdf`).
- `invoiceForm`: ті самі правила й тексти, що в DTO (T-08); сума `File.size` ≤ 10 485 760.
- `notifyWarning(message)` — жовте сповіщення з `autoClose: 15_000` (змінено після T-16).

Чек-ліст: arrow functions · без `useMemo`/`useCallback` · API лише через `request.ts`.
Definition of done: unit-тести кожного правила форми й файлів, `fileToBase64` без префікса `data:`, тіла запитів API.

---

### [x] T-12 Draft logic for recognized lines (kopecks)
Залежить від: T-11 · Закриває: AC-17, AC-18, AC-19, AC-20, AC-28 (веб)
Файли: `apps/web/src/types/receipt.ts`, новий `apps/web/src/utils/invoiceLines.ts` з тестом; `apps/web/src/utils/receiptDraft.ts` з тестом (`emptyReceiptDraft`, `toSaveRequest` з `itemMatches`)

Контекст:
- [contracts.md#Веб, ux-flow#Після 200] `ReceiptLine.itemNos?`, `fromMemory?`; `ReceiptDraft.pendingLines`, `recognition: { expectedTotal, differenceVisible } | null`. Застосувати відповідь: постачальник; `invoiceNumber`/`note` лише в порожні поля; `memory` → `lines` (`retailPrice: ''`); `check`/`notFound` → `pendingLines`.
- [spec.md#AC-18] Об'єднання в цілих копійках: (5 × 4082 + 3 × 4210) / 8 = 4130 → 41,30 ₴, «половина вгору»; обидва Item No; немає кількості в одному → кількість порожня; немає кількості чи ціни → ціна порожня; роздрібна — з рядка, що вже мав товар, інакше з другого.
- [spec.md#AC-17] Різниця = сума приходу (копійки) − `expectedTotal`; знак мінус, якщо менша; показується, коли `differenceVisible`, усі рядки (`lines` і `pendingLines`) мають кількість і ціну і різниця ≠ 0; ручна зміна кількості/ціни, додавання чи видалення рядка → `differenceVisible: false`; підтвердження, вибір, створення товару, об'єднання — ні.
- `itemMatches` = усі `itemNos` усіх рядків з товаром.

Чек-ліст: гроші в цілих копійках, не float · чисті функції.
Definition of done: unit-тести: застосування відповіді, об'єднання (усі варіанти AC-18), підтвердження з `pendingLines`, різниця (0,12 ₴, мінус, приховування), `itemMatches`.

---

### [x] T-13 RecognizeInvoiceModal
Залежить від: T-11 · Закриває: AC-3, AC-4, AC-5, AC-32 (UI)
Файли: новий `apps/web/src/components/RecognizeInvoiceModal.tsx` з тестом

Контекст: [ux-flow#Вікно] `Modal`, `Select` (лише активні постачальники, за замовчуванням з чернетки), `TextInput` курс і доставка (кома або крапка), `FileInput multiple accept`; `useForm` з правилами `invoiceForm`; помилки біля полів; під час обробки поля й кнопка неактивні, кнопка `loading`. Пропи: `opened`, `suppliers`, `defaultSupplierId`, `busy`, `onSubmit(values, files)`, `onClose`. Вибрані файли не скидаються після помилки.

Чек-ліст: презентаційний компонент, без API · Mantine без CSS.
Definition of done: тести: обов'язкові поля, кожна помилка AC-4/AC-5, `onSubmit` з правильними значеннями, `busy` блокує поля й кнопку.

---

### [x] T-14 PendingInvoiceLines, editor button, memory badge
Залежить від: T-12 · Закриває: AC-1, AC-21, AC-22, AC-23 (UI), AC-20 (бейдж)
Файли: новий `apps/web/src/components/PendingInvoiceLines.tsx` з тестом; `apps/web/src/components/ReceiptEditor.tsx`, `ReceiptLinesTable.tsx` з тестами

Контекст: [ux-flow#PendingInvoiceLines] колонки: назва з накладної («Mahogany Teakwood · PocketBac Hand Sanitizer · Item No 028004921»), кількість, ціна, `Badge` «Перевірте» (жовтий) / «Не знайдено» (червоний), дії: є `product` → назва + «Підтвердити»; непорожні `candidates` → `Select`; для всіх «Інший товар» (`ProductPicker`), «Видалити»; лише `notFound` — «Створити товар». Кількість і ціну тут не редагують. `ReceiptEditor.onRecognize?` — кнопка «Розпізнати накладну» (`IconFileInvoice`), коли не `readOnly` і `lines` та `pendingLines` порожні. `ReceiptLinesTable` — бейдж «З пам'яті» для `fromMemory`.

Чек-ліст: презентаційні компоненти, події через колбеки.
Definition of done: тести кожної дії й умови показу кнопки, бейджі.

---

### [x] T-15 ReceiptsPage wiring
Залежить від: T-12, T-13, T-14 · Закриває: AC-1, AC-6, AC-9, AC-11, AC-12, AC-25, AC-27, AC-30, AC-31 (сторінка)
Файли: `apps/web/src/pages/ReceiptsPage.tsx` з тестом

Контекст:
- [ux-flow#Потік] Кнопка відкриває вікно; «Розпізнати» → `fileToBase64` → `recognizeInvoice` з `AbortController`; закриття вікна → `abort()`, пізня відповідь ігнорується (AC-6). `200` → застосувати (T-12), кожне попередження — `notifyWarning`, `notifySuccess('Розпізнано рядків: 16')`, вікно закривається. Помилка → `notifyError(error)`, вікно відкрите з файлами.
- «Створити товар» → наявна модалка `ProductForm` з `initialValues`: назва `«${typeUk} ${scent}»` (або прочитане), бренд `brand`, ціна закупівлі `unitCost`; `createProduct` з `invoiceLine`, якщо `type` і `scent` прочитані; новий товар стає товаром **цього** рядка (а не `addLine` з кількістю 1) з об'єднанням (AC-25).
- `saveDraft` (і для «Зберегти чернетку», і для «Провести»): непорожні `pendingLines` → `notifyError('Підтвердьте товари в рядках, позначених «Перевірте» і «Не знайдено»')`, жодного запиту й вікна підтвердження (AC-27); інакше `itemMatches`.

Чек-ліст: дані й стан — у сторінці · `notify*` замість інлайн-повідомлень · мок `src/api/*` і `utils/notify` у тесті.
Definition of done: page-тести: повний потік з підміненим API, скасування під час обробки, помилки 422/502/503, створення товару з рядка, блок збереження й проведення з `pendingLines`, `itemMatches` у запиті.

---

### [x] T-16 E2E: recognize, confirm, create, save
Залежить від: T-08, T-09, T-10, T-15 · Закриває: AC-7 (потік), AC-27, AC-28 (кінець у кінець)
Файли: новий `e2e/invoice-recognition.spec.ts`

Контекст: [contracts.md#Шлях у продакшн] Справжні API і Postgres стенду; лише `POST /api/receipts/recognize` перехоплюється `page.route` і повертає готову відповідь: один рядок `check` з одним кандидатом (товар, створений у сценарії заздалегідь через API), один `notFound` з `itemNo`, попередження AC-9. Сценарій: власник відкриває новий прихід → «Розпізнати накладну» → заповнює вікно → бачить два рядки і жовте попередження → «Зберегти чернетку» блокується з текстом AC-27 → «Підтвердити» перший → «Створити товар» на другому (назва «Антисептик Mahogany Teakwood» підставлена), заповнює решту, зберігає товар → «Зберегти чернетку». Перевірки: запит збереження містить `itemMatches` з обома Item No (`page.waitForRequest`); чернетка збережена з двома рядками і правильними цінами. Що пам'ять справді записана в БД, доводить integration-тест T-09.
Чек-ліст: стенд не торкається dev-бази · жодних звернень до Gemini.
Definition of done: `npm run test:e2e` зелений, новий сценарій проходить.

---

### [x] T-18 Pending line product search: own autocomplete per row
Залежить від: T-14, T-15 · Закриває: AC-21, AC-22, AC-23 (UI, виправлення з ручної перевірки)
Файли: `apps/web/src/components/PendingInvoiceLines.tsx`, `apps/web/src/components/ReceiptEditor.tsx`, `apps/web/src/pages/ReceiptsPage.tsx` з тестами

Контекст:
- Ручна перевірка (T-17): «Інший товар» відкривав `ProductPicker` зі спільним станом пошуку приходу. Текст дублювався в загальному полі «Пошук товару», і на екрані було два блоки результатів; блок результатів у таблиці займав багато місця.
- [ux-flow#PendingInvoiceLines] У кожному рядку один пошуковий `Select` (searchable, список поверх сторінки) з підказкою «Інший товар…»: порожнє поле — варіанти з `candidates`; введений текст — результати пошуку для цього рядка; вибір → `onConfirm(key, product)`. «Підтвердити» для рядка з одним товаром, «Створити товар» (лише `notFound`) і «Видалити» лишаються. Окремий блок `ProductPicker` і окремий `Select` варіантів прибираються.
- Сторінка тримає окремий стан пошуку рядків (`{ key, text }`, свій debounce і запит `getProducts`), не пов'язаний з `search` приходу. Одночасно шукає лише один рядок: текст показується лише в його полі.
- Пошук рядка бере до 30 товарів (список прокручується, `maxDropdownHeight` 300): з лімітом 8, як у загальному пошуку, «A Thousand Wishes» (10 товарів) не показував «sanitizers» (друга ручна перевірка).

Чек-ліст: компоненти без API · стан і запити — у сторінці · Mantine без CSS.
Definition of done: тести: введення в пошук рядка не змінює загальний пошук і не показує другого блоку; варіанти `candidates` у списку при порожньому полі; вибір результату → `onConfirm`; повний потік на сторінці з підміненим API.

### [x] T-17 Manual check on the dev stand with real Gemini; docs
Залежить від: T-01…T-16, T-18 · Закриває: — (підтверджує AC-7, AC-14, AC-20, AC-28 наживо)
Файли: `docs/design-system.md` (нові компоненти), за потреби код і тести

Контекст: власник на dev-стенді розпізнає свої 4 скріншоти з курсом і доставкою, перевіряє ціни, підтверджує/створює товари, зберігає; друге розпізнавання тих самих скріншотів дає «З пам'яті».
Definition of done: результат записано тут; розбіжності виправлено; `design-system.md` має `RecognizeInvoiceModal` і `PendingInvoiceLines`.

Результат (2026-12-12, власник, dev-стенд, справжній Gemini, 4 скріншоти в PNG): «Все працює».
- Перед перевіркою в dev-базі не було постачальників; власник додав його на сторінці «Постачальники» (так задумано: у вікні розпізнавання лише вибір).
- Зауваження 1: пошук «Інший товар» ділив стан із загальним пошуком приходу (текст дублювався, два блоки результатів, блок займав місце). Виправлено в T-18 (921d3d0): свій автокомпліт у кожному рядку.
- Зауваження 2: пошук у рядку обрізав результати до 8 («A Thousand Wishes» має 10 товарів). Виправлено (8e27128): до 30, список прокручується.
- Раніше, з e2e T-16: постійне попередження перекривало «Зберегти чернетку»; тепер закривається через 15 с (77e161a).
- `design-system.md`: додано `RecognizeInvoiceModal`, `PendingInvoiceLines`, нові пропси `ReceiptEditor`, бейдж у `ReceiptLinesTable`, `notifyWarning`.

### [ ] T-19 (review 1.1) Empty delivery is sent as missing, not ""
Залежить від: T-15 · Закриває: AC-3
Файли: `apps/web/src/pages/ReceiptsPage.tsx` (або `apps/web/src/api/receipts.ts`) з тестом
Контекст: [review.md, ітерація 1, зауваження 1] Порожнє поле «Доставка, $» йде як `delivery: ""`; DTO підставляє `'0'` лише коли ключа немає, і `""` дає 400 «Доставка має бути числом…». Порожня доставка = ключ не надсилається.
Definition of done: тест сторінки: розпізнавання з порожньою доставкою викликає `recognizeInvoice` без `delivery` (або з `'0'`); int-тест API: тіло без `delivery` → 200 вже є, перевірити.

### [ ] T-20 (review 1.2) Flaky AC-12/30/31 page test
Залежить від: T-15 · Закриває: —
Файли: `apps/web/src/pages/ReceiptsPage.test.tsx`
Контекст: [review.md, ітерація 1, зауваження 2] У `it.each` (рядок ~378) перевірка `toBeEnabled()` іде поза `waitFor`; `setRecognizing(false)` виконується після `notifyError`, тож кнопка іноді ще в `loading`.
Definition of done: перевірки стану вікна всередині `waitFor`; файл проходить 10 запусків поспіль.

### [ ] T-21 (review 1.3) Removing a pending line hides the rounding difference
Залежить від: T-15 · Закриває: AC-17
Файли: `apps/web/src/pages/ReceiptsPage.tsx` з тестом
Контекст: [review.md, ітерація 1, зауваження 3] `handleRemovePending` не викликає `hideDifference`; після «Видалити» рядок різниці показує всю суму видаленого рядка. За ux-flow видалення рядка ставить `differenceVisible: false`.
Definition of done: тест сторінки: після «Видалити» в рядку «Перевірте» текст «Різниця з накладною через округлення» зникає.

## Handoff
Задач: 17. Порядок: T-01 → T-02 → T-03 → T-04 (жива перевірка) → T-05 ∥ T-06 ∥ T-09 ∥ T-10 → T-07 → T-08 → T-11 → T-12 → T-13 ∥ T-14 → T-15 → T-16 → T-17.
Далі: /implement invoice-recognition T-01
