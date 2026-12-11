# План тестів: Розпізнавання накладних постачальника

Жоден автотест не звертається до Gemini: unit-тести підміняють `fetch` або `GeminiClient`, integration — провайдер `GEMINI_CLIENT`, e2e — `page.route` на `POST /api/receipts/recognize`. Справжній Gemini — лише в ручних T-04 і T-17.

| Критерій | Рівень | Файл тесту | Крайні випадки |
|---|---|---|---|
| AC-1 | page | `ReceiptEditor.test.tsx`, `ReceiptsPage.test.tsx` | новий прихід; чернетка без рядків; є рядок; є лише `pendingLines`; проведений; видалили всі рядки — кнопка знову є |
| AC-2 | integration | `invoice-recognition.int.test.ts`, `access-matrix.test.ts` | продавець 403; MCP-токен 403; Gemini не викликано |
| AC-3 | page | `RecognizeInvoiceModal.test.tsx`, `ReceiptsPage.test.tsx` | постачальник з чернетки; лише активні; після 200 постачальник приходу змінився |
| AC-4 | unit + integration + page | `invoiceForm.test.ts`, `invoice-recognition.dto.test.ts`, `invoice-recognition.int.test.ts`, `RecognizeInvoiceModal.test.tsx` | курс 0, −1, 1000, 1000,0001, 5 знаків, «41,5» = «41.5»; доставка −1, 3 знаки; без постачальника; архівований постачальник |
| AC-5 | unit + integration + page | `invoiceFiles.test.ts`, `invoiceForm.test.ts`, `invoice-recognition.dto.test.ts`, `recognize-body.test.ts`, `invoice-recognition.int.test.ts` | 11 файлів; PDF + зображення; 2 PDF; GIF; HEIC з порожнім `File.type`; 10 МБ і 10 МБ + 1 байт; тіло 15 МБ → 413 з текстом; інший маршрут лишився на 100 КБ |
| AC-6 | page | `ReceiptsPage.test.tsx` | закриття до відповіді: `abort` викликано, пізня відповідь не змінила чернетку |
| AC-7 | unit + e2e + ручна | `invoice-recognition.service.test.ts`, `e2e/invoice-recognition.spec.ts`, T-04, T-17 | 16 рядків з 4 скріншотів (живцем); тайм-аут 90 с на обидві моделі |
| AC-8 | unit | `dedupe-lines.test.ts` | 1+1 → 1; 2+2 → 2; 2+1 → 2; той самий Item No з іншою кількістю; без Item No; регістр і пробіли; сторінки PDF |
| AC-9 | unit + page + e2e | `invoice-costs.test.ts`, `ReceiptsPage.test.tsx`, `e2e/invoice-recognition.spec.ts` | $88.35 = $88.35 — немає; $84.17 ≠ $88.35 — текст; підсумок не прочитано — немає |
| AC-10 | unit | `recognition-note.test.ts`, `invoiceLines.test.ts` | `41,5` → `41,50`; `41,5375`; `$0.00`; поля заповнені — не перезаписуються |
| AC-11 | unit | `invoice-costs.test.ts` | лише податок; лише знижка; обидва; нулі — немає |
| AC-12 | unit + page | `invoice-recognition.service.test.ts`, `ReceiptsPage.test.tsx` | 0 рядків → 422 з текстом; вікно відкрите з файлами |
| AC-13 | unit | `recognition-response.test.ts`, `invoice-costs.test.ts` | кількість `null`, 0, −1, 2.5; сума `null`; рядок без кількості бере участь у розподілі, без суми — ні |
| AC-14 | unit + integration | `invoice-costs.test.ts`, `invoice-recognition.int.test.ts` | 266.86 і 40.82 на всіх 16 рядках зразка; без проміжного округлення частки; `S` = 0 з доставкою — текст |
| AC-15 | unit | `invoice-costs.test.ts` | без доставки 217.60 і 33.28 |
| AC-16 | unit | `invoice-costs.test.ts` | рядок $0.00 → 0.00 при доставці $20 |
| AC-17 | unit + page | `invoice-costs.test.ts`, `invoiceLines.test.ts`, `ReceiptsPage.test.tsx` | `expectedTotal` 4496.53 (половина вгору з 4496.525); різниця 0,12; мінус; рядок без ціни — немає; зміна кількості ховає, підтвердження — ні; після збереження зникає |
| AC-18 | unit | `invoiceLines.test.ts` | 4130 коп.; обидва Item No; порожня кількість; порожня ціна; роздрібна з першого / з другого рядка |
| AC-19 | unit | `invoiceLines.test.ts` | `retailPrice: ''` у розпізнаних рядках |
| AC-20 | unit + integration + page | `line-matching.test.ts`, `line-matching.int.test.ts`, `ReceiptLinesTable.test.tsx` | активний товар з пам'яті; архівований — як без пам'яті; бейдж «З пам'яті» |
| AC-21 | integration + page | `line-matching.int.test.ts`, `PendingInvoiceLines.test.tsx` | один збіг серед 7 товарів з тим самим ароматом; регістр; подвійні пробіли; «Підтвердити» |
| AC-22 | integration + page | `line-matching.int.test.ts`, `PendingInvoiceLines.test.tsx` | 2 і 6 збігів (показано 5); `Select` варіантів |
| AC-23 | unit + integration + page | `line-matching.test.ts`, `line-matching.int.test.ts`, `PendingInvoiceLines.test.tsx` | 0 збігів; немає аромату; немає типу; дії «Інший товар», «Створити товар», «Видалити» |
| AC-24 | integration | `line-matching.int.test.ts` | переклад з пам'яті перемагає Gemini; без пам'яті — Gemini |
| AC-25 | page + e2e | `ReceiptsPage.test.tsx`, `e2e/invoice-recognition.spec.ts` | `initialValues` (назва, бренд, ціна); товар стає товаром цього рядка; товар уже в іншому рядку — об'єднання |
| AC-26 | unit + integration | `type-translation.test.ts`, `type-translation.int.test.ts` | змінений тип; лишений запропонований; назва без аромату в кінці; порожній префікс; заміна попереднього; продавець 403; `PATCH` ігнорує поле |
| AC-27 | page + e2e | `ReceiptsPage.test.tsx`, `e2e/invoice-recognition.spec.ts` | «Зберегти чернетку» і «Провести» з `pendingLines` — без запитів і без вікна підтвердження |
| AC-28 | unit + integration + page + e2e | `receipts.service.test.ts`, `item-matches.int.test.ts`, `invoiceLines.test.ts`, `e2e/invoice-recognition.spec.ts` | пари з приходом в одній транзакції; заміна товару; без постачальника — нічого; невдала транзакція — нічого; `productId` поза `items` → 400 |
| AC-29 | integration + page | `item-matches.int.test.ts`, `ReceiptsPage.test.tsx` | розпізнали і закрили — таблиця порожня |
| AC-30 | unit + page | `gemini-client.test.ts`, `invoice-recognition.service.test.ts`, `ReceiptsPage.test.tsx` | ключ порожній → 503; з пробілами, 401, 403, 400 `API_KEY_INVALID` → 502; вікно відкрите |
| AC-31 | unit + page | `gemini-client.test.ts`, `invoice-recognition.service.test.ts`, `ReceiptsPage.test.tsx` | 429 → запасна модель; 5xx на обох → 503; мережа; тайм-аут; тіло не JSON; текст не JSON; чужа форма; 400 → 502 без запасної |
| AC-32 | page | `RecognizeInvoiceModal.test.tsx` | `busy`: кнопка `loading`, поля неактивні |
| AC-33 | unit + integration | `recognition-response.test.ts`, `invoice-recognition.service.test.ts`, `invoice-recognition.int.test.ts` | `shipTo`/`billTo` у відповіді Gemini відкинуто; немає у відповіді API; лог без тіла |
| AC-34 | unit | `invoice-recognition.service.test.ts`, `recognition-request.test.ts` | `store: false`; немає звернень до файлової системи і Files API |
| AC-35 | unit + integration | `invoice-recognition.service.test.ts`, `invoice-recognition.int.test.ts`, `type-translation.int.test.ts` | після розпізнавання кількість рядків у таблицях не змінилась; переклад лише при створенні товару |

Рівні: unit (Vitest, мок Prisma) · integration (Testcontainers, справжній Postgres) · page (Testing Library) · e2e (Playwright) · ручна (T-04, T-17).

Гроші й пам'ять (hard path): AC-14 і AC-28 мають integration-тести; головний потік — e2e у T-16.

## Handoff
Усі 35 AC мають задачу і запланований тест. Ручні перевірки: T-04 (Gemini на зразках, до UI) і T-17 (dev-стенд).
