# Контракти: Розпізнавання накладних постачальника

Чому Gemini, чому файли йдуть у запиті, а не через Files API, і де межа «AI пропонує — людина підтверджує» — у [ADR 0007](../../adr/0007-invoice-recognition.md).

## Схема БД (Prisma)
Нова міграція `invoice_recognition` створює дві порожні таблиці. Наявні рядки не змінюються.

```prisma
/// "Item No 028004921 at this supplier is this product" (AC-20, AC-28).
model SupplierItemMatch {
  id         Int      @id @default(autoincrement())
  supplierId Int
  supplier   Supplier @relation(fields: [supplierId], references: [id], onDelete: Cascade)
  itemNo     String   @db.VarChar(40)
  productId  Int
  product    Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  updatedAt  DateTime @updatedAt

  @@unique([supplierId, itemNo])
}

/// "PocketBac Hand Sanitizer -> Антисептик", shared by all suppliers (AC-24, AC-26).
model ProductTypeTranslation {
  id        Int      @id @default(autoincrement())
  /// English type, trimmed, inner spaces collapsed, lower case.
  source    String   @unique @db.VarChar(200)
  /// Ukrainian type as the owner wrote it, trimmed, inner spaces collapsed.
  target    String   @db.VarChar(200)
  updatedAt DateTime @updatedAt
}
```
`Supplier` і `Product` отримують зворотні зв'язки `itemMatches SupplierItemMatch[]`. Нових полів у `Receipt` немає: номер замовлення йде в наявний `invoiceNumber`, курс і доставка — у `note` (AC-10).

## API

### `POST /api/receipts/recognize` (AC-2…AC-5, AC-7…AC-17, AC-19…AC-24, AC-30, AC-31, AC-33…AC-35)
Метод `recognize` у наявному `ReceiptsController` (клас уже має `@Roles('OWNER')`; `POST /receipts/recognize` не перетинається з `POST /receipts` і `POST /receipts/:id/post`), плюс `@NoMcp()` для ясності: MCP-токен і так отримує `403` на будь-який не-GET, продавець — через `@Roles` (AC-2). Логіка — в окремому `InvoiceRecognitionService`. Нічого не пише в БД (AC-35).

Тіло — JSON, файли в base64. Для цього маршруту в `main.ts` монтується окремий парсер `json({ limit: '14mb' })` (10 МБ файлів у base64 — близько 13,4 МБ); глобальний ліміт 100 КБ не змінюється. Одразу після парсера на тому самому шляху монтується обробник помилок express (`recognizeBodyErrors`): помилка body-parser `entity.too.large` → `413` `{ "statusCode": 413, "message": "Можна до 10 зображень або один PDF, разом до 10 МБ" }`; невалідний JSON → `400` `{ "message": "Не вдалося прочитати запит" }`. Інші помилки передаються далі.

Запит:
```json
{
  "supplierId": 3,
  "rate": "41,50",
  "delivery": "20.00",
  "files": [
    { "mimeType": "image/png", "data": "<base64>" },
    { "mimeType": "image/png", "data": "<base64>" }
  ]
}
```
Перевірка (DTO + сервіс), усі помилки `400` з текстом для власника (AC-4, AC-5):

| Поле | Правило | Текст |
|---|---|---|
| `supplierId` | ціле, існує і `isActive` | «Виберіть постачальника» (`404` не повертаємо: для власника це та сама помилка) |
| `rate` | `^\d{1,4}([.,]\d{1,4})?$`, > 0, ≤ 1000 | «Курс має бути числом від 0,0001 до 1000, не більше 4 знаків після коми» |
| `delivery` | необов'язкове, за замовчуванням `"0"`; `^\d{1,6}([.,]\d{1,2})?$` | «Доставка має бути числом від 0, не більше 2 знаків після коми» |
| `files` | 1–10; `mimeType` ∈ `image/jpeg`, `image/png`, `image/webp`, `image/heic`, `application/pdf`; PDF — лише один і без зображень; `data` — base64; сума розкодованих байтів ≤ 10 МБ (10 485 760) | «Можна до 10 зображень або один PDF, разом до 10 МБ» |

Відповідь `200`:
```json
{
  "invoiceNumber": "BBW1234567",
  "note": "Розпізнано: курс 41,50, доставка $20.00",
  "brand": "Bath & Body Works",
  "linesSubtotal": "88.35",
  "expectedTotal": "4496.53",
  "warnings": [],
  "lines": [
    {
      "itemNo": "028004921",
      "scent": "Mahogany Teakwood",
      "type": "PocketBac Hand Sanitizer",
      "typeUk": "Антисептик",
      "quantity": 5,
      "unitCost": "40.82",
      "status": "memory",
      "product": { "id": 41, "name": "Антисептик Mahogany Teakwood", "...": "повний Product" },
      "candidates": []
    }
  ]
}
```
- `invoiceNumber`, `brand` — з шапки накладної або `null` (AC-10, AC-25); обрізаються до 100 символів (`invoiceNumber` має `@MaxLength(100)` у `SaveReceiptDto`).
- `note` — готовий текст для «Коментаря» (AC-10): курс з комою і введеними знаками, але не менше двох (`41,5` → `41,50`, `41,5375` → `41,5375`); доставка з крапкою і двома знаками (`$0.00`). Чи вставляти його (лише в порожнє поле) — вирішує браузер.
- `linesSubtotal` — сума рядків (рядки з прочитаною сумою після прибирання дублікатів), рядок з двома знаками.
- `expectedTotal` — (`linesSubtotal` + розподілена доставка) × курс, округлено до копійки «половина вгору»; якщо доставку не розподілено, без неї (AC-17). Різницю з сумою приходу рахує браузер у копійках.
- `warnings` — тексти з AC-9, AC-11, AC-14 у цьому порядку; порожній масив, якщо попереджень немає.
- `lines` — у порядку накладної (зображення за порядком у запиті, рядки згори вниз), без об'єднання однакових товарів: об'єднує браузер (AC-18).
  - `itemNo` (до 40 символів, інакше `null`), `scent`, `type`, `typeUk` (до 200 символів, довші обрізаються) — рядок або `null`. `typeUk` — з пам'яті перекладів, якщо є, інакше від Gemini (AC-24).
  - `quantity` — ціле ≥ 1 або `null` (AC-13). `unitCost` — рядок з двома знаками або `null` (немає кількості чи суми, AC-13).
  - `status`: `memory` (AC-20) — `product` заповнений, `candidates` `[]`; `check` з одним кандидатом (AC-21) — `product` заповнений, `candidates` `[]`; `check` з кількома (AC-22) — `product` `null`, `candidates` — перші 5 за назвою (решту власник знайде пошуком «Інший товар»); `notFound` (AC-23) — `product` `null`, `candidates` `[]`. Веб розрізняє лише за тим, чи є `product` і чи непорожній `candidates`.
- У відповіді немає ні імені, ні адреси отримувача, ні сирого тексту Gemini (AC-33): сервер будує її з білого списку полів.

Помилки після перевірки запиту — код і `message` для власника; вікно на вебі лишається відкритим (AC-12, AC-30, AC-31). Щоб розрізнити випадки, `GeminiError` отримує поле `kind` (див. «Виклик Gemini»):

| Що сталося | Код | `message` | AC |
|---|---|---|---|
| `GEMINI_API_KEY` порожній (`kind: notConfigured`) | `503` | AI не налаштований: додайте ключ Gemini в налаштування сервера | AC-30 |
| Ключ з пробілами, або Gemini відповів `401`, `403`, `400` з `API_KEY_INVALID` (`kind: keyRejected`) | `502` | Gemini не прийняв ключ. Перевірте його в налаштуваннях сервера | AC-30 |
| `429`, `5xx` на обох моделях; збій мережі; минуло 90 с (`kind: overloaded`) | `503` | Gemini зараз перевантажений, спробуйте за хвилину | AC-31 |
| Тіло відповіді Gemini не JSON (`kind: badResponse`), текст моделі не JSON або не відповідає схемі, інші `4xx` (`kind: rejected`) | `502` | Не вдалося розпізнати накладну, спробуйте ще раз | AC-31 |
| Відповідь розібрано, але рядків 0 | `422` | Не вдалося знайти товари на зображеннях | AC-12 |
| `401` (немає сесії), `403` (продавець, MCP) | | наявні тексти | AC-2 |

Повідомлення про ключ — ті самі рядки, що в `report-questions/gemini-errors.ts` (`GEMINI_MESSAGES`), без копіювання тексту.

Ці `502`/`503` фільтр `ReportExceptionsFilter` відправить у GlitchTip, як будь-який статус ≥ 500. Так і задумано: відсутній або відхилений ключ треба помітити. GlitchTip групує однакові помилки в одну issue, тож Telegram-повідомлення прийде один раз на вид помилки, а не на кожну спробу. У подію потрапляє лише текст `message` і маршрут, без тіла запиту.

### Розрахунок (сервер, `Decimal`) (AC-8, AC-13…AC-17)
Чисті функції в `receipts/invoice-recognition/`; усі суми — `Prisma.Decimal`, жодного `number` для грошей.
1. **Нормалізація рядка:** `quantity` — ціле ≥ 1, інакше `null`; `sum` — ≥ 0, не більше 2 знаків, інакше `null`; рядкові поля обрізаються, порожні → `null`.
2. **Дублікати (AC-8):** ключ — `itemNo|quantity|sum`, а для рядків без `itemNo` — `scent|type|quantity|sum` (рядки порівнюються без регістру і зайвих пробілів). Для кожного ключа лишається стільки рядків, скільки їх на зображенні, де ключ трапляється найчастіше; лишаються перші за порядком.
3. **Доставка (AC-14, AC-16):** `S` = сума `sum` усіх рядків, де `sum` не `null`. Якщо `S` > 0: частка рядка = `delivery × sum / S`, без округлення. Якщо `S` = 0 і `delivery` > 0: частки 0 і попередження «Доставку $20.00 не розподілено: немає рядків із сумою».
4. **Ціна за штуку (AC-14, AC-15):** `(sum + частка) × rate / quantity`, і лише результат — `toDecimalPlaces(2, ROUND_HALF_UP)`. `null`, якщо `quantity` або `sum` — `null`.
5. **`expectedTotal` (AC-17):** `((S + розподілена доставка) × rate).toDecimalPlaces(2, ROUND_HALF_UP)`.
6. **Попередження:** AC-9 — якщо `subtotal` прочитано і ≠ `S`; AC-11 — якщо `tax` або `orderDiscount` > 0 (згадується лише ненульове). Гроші з шапки розбираються так само, як `sum`: прибираються `$`, `USD`, пробіли й коми-розділювачі тисяч, далі `^\d+(\.\d{1,2})?$`, інакше `null`. У текстах суми — `$` і два знаки з крапкою («$88.35»).

Перевірка на прикладі зі spec (16 рядків, `S` = 88.35, доставка 20.00, курс 41.50): Leather Stitched 266.86, Mahogany Teakwood 40.82, сума приходу 4496.65, `expectedTotal` 4496.53.

### Зіставлення (сервер) (AC-20…AC-24)
Для кожного рядка (після прибирання дублікатів):
1. Якщо є `itemNo` і для (`supplierId`, `itemNo`) є `SupplierItemMatch` з активним товаром → `memory`. Архівований товар — так, ніби пам'яті немає.
2. Інакше, якщо `scent` або `type`/`typeUk` — `null` → `notFound`.
3. Інакше — один `$queryRaw` на рядок: активні товари, де `regexp_replace(lower(name), '\s+', ' ', 'g')` містить і `scent`, і `typeUk` (обидва в JS переведені в нижній регістр зі стиснутими пробілами, екрановані `escapeLike`), `ORDER BY name`, `LIMIT 6`. Обмеження накладається вже після обох умов, тож правильний товар не загубиться серед інших товарів з тим самим ароматом. Один → `check` з `product`; 2–6 → `check` з першими 5 у `candidates`; нуль → `notFound`.
Пам'ять — одним запитом на всі `itemNo`. Рядків накладної — не більше 200 (більше — `502` «Не вдалося розпізнати накладну, спробуйте ще раз»).

### Збереження пам'яті зіставлень: `POST /api/receipts`, `PUT /api/receipts/:id` (AC-27, AC-28, AC-29)
`SaveReceiptDto` отримує необов'язкове поле:
```json
{ "itemMatches": [{ "itemNo": "028004921", "productId": 41 }, { "itemNo": "028038204", "productId": 41 }] }
```
- `itemNo` 1–40 символів, `productId` — ціле; до 1000 пар; кожен `productId` має бути серед `items`, інакше `400` «Товар з пам'яті зіставлень не входить у прихід».
- `ReceiptsService.create` зараз — один вкладений `receipt.create` без транзакції, а `update` — свій набір запитів. Обидва загортаються в `$transaction`, і в ній же для `supplierId` приходу робиться upsert кожної пари (новий товар замінює старий). Якщо `supplierId` — `null`, пари ігноруються. Якщо транзакція впала, не зберігається нічого, відповідь — та сама помилка, що й зараз (AC-28).
- Без поля поведінка маршрутів не змінюється. Браузер надсилає пари лише для рядків, що прийшли з розпізнавання (усі Item No об'єднаного рядка, AC-18). AC-27 (несохранення з рядками «Перевірте»/«Не знайдено») перевіряє браузер: такі рядки в `items` не потрапляють, бо в них ще немає товару.

### Пам'ять перекладів: `POST /api/products` (AC-25, AC-26, AC-35)
`CreateProductDto` отримує необов'язкове поле:
```json
{ "invoiceLine": { "type": "PocketBac Hand Sanitizer", "scent": "Mahogany Teakwood" } }
```
- `type`, `scent` — 1–200 символів. `ProductsService.create` загортається в `$transaction`; `invoiceLine` вилучається з даних перед `product.create` (інакше Prisma впаде на незнайомому полі). У тій самій транзакції: якщо назва товару (без регістру, зі стиснутими пробілами) закінчується `scent` і перед ним лишається непорожній текст, upsert `ProductTypeTranslation { source: type (обрізаний, стиснуті пробіли, lower case), target: цей текст як його написав власник (обрізаний, стиснуті пробіли, регістр збережено) }`. Інакше пам'ять перекладів не змінюється.
- Маршрут лишається для `OWNER` і продавця, як зараз, але `@SellerForbids({ body: ['purchasePrice', 'invoiceLine'] })`: продавець із цим полем отримує `403`, бо пам'ять перекладів — лише для власника. Без поля поведінка не змінюється.
- `UpdateProductDto` будується з `OmitType(CreateProductDto, ['invoiceLine'])`, тож `PATCH /api/products/:id` поля не приймає (`whitelist` його відкине).

## Виклик Gemini (`receipts/invoice-recognition/`)
Повторно використовує `GeminiClient` з `report-questions/` (той самий ключ, `store: false`, лог лише статусу й коду). Зміни в клієнті, без зміни поведінки питань до звітів:
- `createInteraction` отримує необов'язковий `responseFormat`; модуль `report-questions` експортує `GEMINI_CLIENT`.
- `GeminiError` отримує `kind`: `notConfigured`, `keyRejected` (ключ з пробілами; `401`/`403`/`400` з `API_KEY_INVALID`), `overloaded` (`429`, `5xx`, збій мережі, тайм-аут), `badResponse` (тіло відповіді не JSON), `rejected` (інші `4xx`). `message` і `fallbackMayHelp` лишаються як є, тож `report-questions` працює без змін.

```json
{
  "model": "gemini-3.8-flash",
  "store": false,
  "system_instruction": "…",
  "input": [{ "type": "user_input", "content": [
    { "type": "text", "text": "Зображення 1" }, { "type": "image", "data": "<base64>", "mime_type": "image/png" },
    { "type": "text", "text": "Зображення 2" }, { "type": "image", "data": "<base64>", "mime_type": "image/png" }
  ] }],
  "response_format": { "type": "text", "mime_type": "application/json", "schema": { "…": "схема нижче" } },
  "generation_config": { "thinking_level": "low" }
}
```
PDF — одна частина `{ "type": "document", "data", "mime_type": "application/pdf" }`; номер «зображення» для дублікатів — номер сторінки, який повертає модель.

Схема відповіді (обов'язкові поля можуть бути `null`):
```json
{
  "header": { "orderNumber": "string|null", "brand": "string|null", "subtotal": "string|null", "tax": "string|null", "orderDiscount": "string|null" },
  "lines": [{ "image": 1, "itemNo": "string|null", "scent": "string|null", "type": "string|null", "typeUk": "string|null", "quantity": "integer|null", "sum": "string|null" }]
}
```
Інструкція моделі: лише товарні рядки; суми — рядки з крапкою; `sum` — сума рядка, як надруковано; `typeUk` — коротка назва типу товару українською («Антисептик»); нічого про отримувача, адресу, оплату. Сервер усе одно бере з відповіді лише поля схеми і перевіряє їх сам (документація: обмеження схеми під час генерації не гарантуються).
- Один `AbortSignal.timeout(90_000)` на обидві моделі (AC-31). `onEachModel` прив'язаний до відповіді питань до звітів, тому `InvoiceRecognitionService` має власний короткий цикл: по `client.models` по черзі; `GeminiError` з `fallbackMayHelp` і наступною моделлю — пробує наступну; будь-яка інша помилка або остання модель — кидає далі. Помилку перетворює на HTTP за таблицею `kind` → код.
- У лог і GlitchTip — лише статус і код; ні файлів, ні тексту відповіді, ні назв товарів (AC-33). `GeminiError` не містить тіла відповіді.
- Файли живуть лише в пам'яті запиту; на диск і в БД не пишуться (AC-34).

## Припущення про Gemini

| # | Припущення | Чим перевірено | Живцем |
|---|---|---|---|
| G1 | Зображення в `input`: `{ "type": "image", "data", "mime_type" }`; PDF: `{ "type": "document", … }` | документація Interactions API (image-understanding, document-processing) | так, 2026-12-12 (T-04): 4 PNG, 4 JPEG і PDF з 4 сторінок прийнято |
| G2 | PNG, JPEG, WebP приймаються; HEIC — під питанням (сторінки документації суперечать одна одній) | документація | так, 2026-12-12: PNG, JPEG і HEIC (4 файли з `sips`) розпізнано повністю на обох моделях; WebP окремо не перевірявся |
| G3 | Запит до 20 МБ разом з base64 приймається в самому запиті | документація (найсуворіший з указаних лімітів — 20 МБ) | так, 2026-12-12: 10 JPEG разом 11,4 МБ (≈ 15,2 МБ base64) прийнято, відповідь за 48 с |
| G4 | `response_format` з `mime_type: application/json` і `schema` повертає JSON у тексті останнього кроку `model_output` | документація structured-output | так, 2026-12-12: у тексті останнього `model_output` — JSON рівно з полями схеми |
| G5 | `store: false` діє і на медіа в запиті | не задокументовано; Files API не використовуємо саме тому | перевірити неможливо ззовні; лишається як є: медіа йдуть лише в самому запиті, Files API не використовується |
| G6 | `gemini-3.8-flash` / `gemini-3.5-flash-lite` розпізнають 4 скріншоти з `invoice/` правильно (16 рядків, $88.35, Item No, кількості) за ≤ 90 с | — | так, 2026-12-12: обидві моделі — 16 рядків, $88.35, Item No і кількості збігаються зі скріншотами; `gemini-3.8-flash` 35–48 с, `gemini-3.5-flash-lite` 3–4 с |
| G7 | Модель дає осмислений `typeUk` («PocketBac Hand Sanitizer» → «Антисептик») | — | так, з застереженням: «Антисептик» стабільно; «Car Fragrance Holder» — «Тримач для автопарфуму», «Тримач ароматизатора» або «Тримач» залежно від моделі й запуску. Стабілізує пам'ять перекладів (AC-24, AC-26) |

Перевірено в T-04 (2026-12-12) зі справжнім ключем на зразках з `invoice/`. Контракти й spec змінювати не треба: HEIC лишається, ліміт 10 МБ має запас.

Спостереження з живої перевірки:
- Модель сама не повторює рядок, видимий на двох скріншотах, що перекриваються: кожен рядок прийшов один раз з номером одного зображення (зображення 3 не дістало жодного рядка). Правило AC-8 від цього не ламається: якщо модель усе ж поверне рядок двічі з різних зображень, його прибере сервер.
- Номера замовлення на цих скріншотах немає, тож `orderNumber` — `null`, як і має бути (AC-10).
- Основна модель відповідає 35–48 с, отже на запасну після тайм-ауту основної часу не лишиться. Запасна вмикається на `429`/`5xx`, які приходять швидко (наживо: `503` за 2,9 с, далі запасна за 3,4 с), тож загальні 90 с лишаються.

## Веб
- `src/api/receipts.ts`: `recognizeInvoice(body, signal)`; `createReceipt`/`updateReceipt` передають `itemMatches`.
- `src/api/products.ts`: `createProduct` передає `invoiceLine`, якщо є.
- `src/utils/fileToBase64.ts` — `File` → base64 без префікса `data:`.
- `src/utils/invoiceFiles.ts` — тип файлу: `File.type`, а якщо порожній (буває з HEIC) — за розширенням (`.jpg`/`.jpeg`, `.png`, `.webp`, `.heic`, `.pdf`); невідоме — помилка AC-5.
- `src/utils/invoiceForm.ts` — перевірка полів вікна до запиту (AC-4, AC-5), ті самі правила, що в DTO.
- `src/utils/invoiceLines.ts` — чисті функції в цілих копійках (AC-17, AC-18): застосувати відповідь до чернетки (рядки `memory` — одразу в `lines` з об'єднанням; `check`/`notFound` — у `pendingLines`), підтвердити рядок (перенести в `lines` з об'єднанням), різниця з `expectedTotal`, пари `itemMatches` для збереження.
- `src/types/receipt.ts`: `ReceiptLine` отримує `itemNos?: string[]` і `fromMemory?: boolean`; `ReceiptDraft` — `pendingLines: PendingInvoiceLine[]` і `recognition: { expectedTotal: string; differenceVisible: boolean } | null`.
- Компоненти: `RecognizeInvoiceModal` (вікно), `PendingInvoiceLines` (рядки «Перевірте»/«Не знайдено»). Сторінка — `ReceiptsPage` (стан, `AbortController`, виклики API). Деталі — `ux-flow.md`.

## Спільні типи (`packages/shared`)
`RecognizeInvoiceFile`, `RecognizeInvoiceRequest`, `RecognizedLineStatus` (`'memory' | 'check' | 'notFound'`), `RecognizedLine`, `RecognizeInvoiceResponse`, `ItemMatch`; `SaveReceiptRequest.itemMatches?: ItemMatch[]`; `NewProduct.invoiceLine?: { type: string; scent: string }`.

## Модулі
- `receipts/receipts.controller.ts`: новий метод `recognize`. `receipts/invoice-recognition/`: `invoice-recognition.service.ts`, `recognize-body.ts` (парсер і обробник помилок для `main.ts`), `invoice-recognition.dto.ts`, `recognition-request.ts` (тіло для Gemini), `recognition-response.ts` (розбір і білий список), `dedupe-lines.ts`, `invoice-costs.ts`, `line-matching.ts`, `recognition-note.ts`, `system-instruction.ts`.
- `receipts.service.ts` — upsert `itemMatches` у транзакції `create`/`update`. `products.service.ts` — upsert перекладу в транзакції `create`; `type-translation.ts` — чиста функція «назва + аромат → переклад або нічого».
- Новий маршрут — в `auth/access-matrix.test.ts`.

## Шлях у продакшн
- **Браузер:** Funnel → nginx (basic auth, `client_max_body_size 20m`, чекає 120 с) → `/api/receipts/recognize` з cookie і `X-Requested-With: crm`. 14 МБ тіла і 90 с вміщуються; nginx не змінюється.
- **API → Google:** вихідний HTTPS на `generativelanguage.googleapis.com:443`, як для питань до звітів.
- **MCP:** `403` (`@NoMcp()`); інших змін для MCP немає.
- **CI, інтеграційні, e2e:** до Gemini не звертаються. Юніт-тести підміняють `fetch`/`GeminiClient`; e2e перехоплює `POST /api/receipts/recognize` у браузері (`page.route`) і віддає готову відповідь. `e2e/stand.ts` уже задає `GEMINI_API_KEY: ''`.

## Змінні оточення
Нових немає. Використовуються наявні `GEMINI_API_KEY` і `GEMINI_MODEL` з їхніми правилами і повідомленнями (ADR 0005).

## Покриття AC
| AC | Контракт |
|---|---|
| AC-1 | ux-flow: кнопка, коли `lines` і `pendingLines` порожні і прихід не проведено |
| AC-2 | `@Roles('OWNER')` + `@NoMcp()`, access-matrix |
| AC-3 | ux-flow: вікно; `supplierId` активний |
| AC-4, AC-5 | `invoiceForm.ts` + DTO, таблиця перевірок, `413` |
| AC-6 | ux-flow: `AbortController`, відповідь після закриття ігнорується |
| AC-7 | виклик Gemini, тайм-аут 90 с, G6 |
| AC-8 | Розрахунок, крок 2 |
| AC-9, AC-11 | `warnings`, крок 6 |
| AC-10 | `invoiceNumber`, `note` |
| AC-12 | `422` |
| AC-13 | крок 1, 4; `quantity`/`unitCost` `null` |
| AC-14…AC-16 | кроки 3, 4 |
| AC-17 | `expectedTotal`, `invoiceLines.ts` |
| AC-18 | `invoiceLines.ts`, `itemNos` |
| AC-19 | ux-flow: `retailPrice: ''` для розпізнаних рядків |
| AC-20…AC-23 | Зіставлення |
| AC-24 | `typeUk` з `ProductTypeTranslation` або Gemini |
| AC-25, AC-26 | ux-flow: форма товару; `invoiceLine` у `POST /api/products` |
| AC-27 | ux-flow: «Зберегти чернетку» і «Провести» з непорожніми `pendingLines` |
| AC-28 | `itemMatches` у транзакції збереження |
| AC-29 | пам'ять пишеться лише при збереженні |
| AC-30, AC-31 | таблиця помилок, `GEMINI_MESSAGES`, `onEachModel` |
| AC-32 | ux-flow: кнопка `loading` |
| AC-33 | білий список полів, лог без тіла |
| AC-34 | файли лише в пам'яті, `store: false`, без Files API |
| AC-35 | `recognize` не пише в БД; записи лише в `POST/PUT /receipts` і `POST /products` |

## Handoff
1 новий ендпоінт і 3 розширені (`POST`/`PUT /api/receipts`, `POST /api/products`), міграція (2 таблиці), ADR 0007. 7 припущень про Gemini — у ранню задачу живої перевірки.
