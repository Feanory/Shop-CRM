# Рев'ю: Розпізнавання накладних постачальника

<!-- reviewer дописує нову ітерацію знизу; попередні не змінюються -->

## Ітерація 1 (2026-12-12, 97ffe7c)
| Критерій | Код | Тест | Статус |
|---|---|---|---|
| AC-1 | apps/web/src/components/ReceiptEditor.tsx:61 | apps/web/src/components/ReceiptEditor.test.tsx:162, apps/web/src/pages/ReceiptsPage.test.tsx:279 | ок |
| AC-2 | apps/api/src/receipts/receipts.controller.ts:20, :31 | apps/api/src/receipts/invoice-recognition/invoice-recognition.int.test.ts:118, :124; apps/api/src/auth/access-matrix.test.ts:142 | ок |
| AC-3 | apps/web/src/components/RecognizeInvoiceModal.tsx:40-60; apps/web/src/utils/invoiceLines.ts:99 | apps/web/src/components/RecognizeInvoiceModal.test.tsx:53; apps/web/src/utils/invoiceLines.test.ts:68 | не ок: порожня доставка не стає 0 (зауваження 1) |
| AC-4 | apps/web/src/utils/invoiceForm.ts:13; apps/api/src/receipts/invoice-recognition/invoice-recognition.dto.ts:59-65; apps/api/src/receipts/receipts.service.ts:64 | apps/web/src/components/RecognizeInvoiceModal.test.tsx:79; apps/api/src/receipts/invoice-recognition/invoice-recognition.dto.test.ts:59; invoice-recognition.int.test.ts:135 | ок |
| AC-5 | apps/web/src/utils/invoiceForm.ts:36; invoice-recognition.dto.ts:32; apps/api/src/receipts/invoice-recognition/recognize-body.ts:15 | RecognizeInvoiceModal.test.tsx:141; invoice-recognition.dto.test.ts:112; invoice-recognition.int.test.ts:154; recognize-body.test.ts:48 | ок |
| AC-6 | apps/web/src/pages/ReceiptsPage.tsx:155, :175, :188 | apps/web/src/pages/ReceiptsPage.test.tsx:316 | ок |
| AC-7 | apps/api/src/receipts/invoice-recognition/invoice-recognition.service.ts:69, :114 | invoice-recognition.service.test.ts:64; invoice-recognition.int.test.ts:103; e2e/invoice-recognition.spec.ts:22 (живий прогін — T-04, T-17) | ок |
| AC-8 | apps/api/src/receipts/invoice-recognition/dedupe-lines.ts:16 | dedupe-lines.test.ts:18 | ок |
| AC-9 | apps/api/src/receipts/invoice-recognition/invoice-costs.ts:30 | invoice-costs.test.ts:152; ReceiptsPage.test.tsx:289 | ок |
| AC-10 | apps/api/src/receipts/invoice-recognition/recognition-note.ts:1; invoiceLines.ts:100-101 | recognition-note.test.ts:8; invoiceLines.test.ts:68 | ок |
| AC-11 | invoice-costs.ts:39-48 | invoice-costs.test.ts:175 | ок |
| AC-12 | invoice-recognition.service.ts:85 | invoice-recognition.service.test.ts:357; ReceiptsPage.test.tsx:363 (нестабільний, зауваження 2) | ок |
| AC-13 | recognition-response.ts:74; invoice-costs.ts:69 | recognition-response.test.ts:91; invoice-costs.test.ts:128 | ок |
| AC-14 | invoice-costs.ts:65-83, :50 | invoice-costs.test.ts:45 | ок |
| AC-15 | invoice-costs.ts:68-83 | invoice-costs.test.ts:55 | ок |
| AC-16 | invoice-costs.ts:72-76 | invoice-costs.test.ts:100 | ок |
| AC-17 | invoice-costs.ts:85; apps/web/src/utils/invoiceLines.ts:130; ReceiptsPage.tsx:134-153 | invoice-costs.test.ts:62; invoiceLines.test.ts:338; ReceiptsPage.test.tsx:504 | частково: видалення рядка «Перевірте»/«Не знайдено» не ховає різницю (зауваження 3) |
| AC-18 | invoiceLines.ts:26, :56 | invoiceLines.test.ts:115 | ок |
| AC-19 | invoiceLines.ts:69 | invoiceLines.test.ts:100 | ок |
| AC-20 | apps/api/src/receipts/invoice-recognition/line-matching.repository.ts:24, :55; apps/web/src/components/ReceiptLinesTable.tsx:57 | line-matching.int.test.ts:52; ReceiptLinesTable.test.tsx:77; invoiceLines.test.ts:89 | ок |
| AC-21 | line-matching.repository.ts:39, :77; line-matching.ts:25 | line-matching.int.test.ts:123; line-matching.test.ts:21; PendingInvoiceLines.test.tsx:93 | ок |
| AC-22 | line-matching.ts:28 | line-matching.int.test.ts:170; PendingInvoiceLines.test.tsx:126 | ок |
| AC-23 | line-matching.repository.ts:35; apps/web/src/components/PendingInvoiceLines.tsx:18 | line-matching.int.test.ts:199; PendingInvoiceLines.test.tsx:102; ReceiptsPage.test.tsx:416 | ок |
| AC-24 | line-matching.repository.ts:34; invoice-recognition.service.ts:103 | line-matching.int.test.ts:223 | ок |
| AC-25 | apps/web/src/utils/pendingProduct.ts:7; ReceiptsPage.tsx:214, :233 | pendingProduct.test.ts:11; ReceiptsPage.test.tsx:383; e2e/invoice-recognition.spec.ts:22 | ок |
| AC-26 | apps/api/src/products/type-translation.ts:17; apps/api/src/products/products.service.ts:152; pendingProduct.ts:18 | type-translation.test.ts:5; type-translation.int.test.ts:30; products.service.test.ts:179; products.dto.test.ts:94 | ок |
| AC-27 | ReceiptsPage.tsx:264, :289 | ReceiptsPage.test.tsx:458 | ок |
| AC-28 | apps/api/src/receipts/receipts.service.ts:73-88, :113, :242; apps/web/src/utils/receiptDraft.ts:101 | item-matches.int.test.ts:34-151; receipts.service.test.ts:266; receiptDraft.test.ts:115; ReceiptsPage.test.tsx:480 | ок |
| AC-29 | пам'ять пишеться лише в receipts.service.ts:242 (з create/update) | invoice-recognition.int.test.ts:179 (recognize нічого не пише); тегу AC-29 у тестах немає | ок |
| AC-30 | invoice-recognition.service.ts:49-55 | invoice-recognition.service.test.ts:328; ReceiptsPage.test.tsx:364 | ок |
| AC-31 | invoice-recognition.service.ts:56-59, :114-143 | invoice-recognition.service.test.ts:237; ReceiptsPage.test.tsx:365 (нестабільний, зауваження 2) | ок |
| AC-32 | RecognizeInvoiceModal.tsx:97 | RecognizeInvoiceModal.test.tsx:233 | ок |
| AC-33 | recognition-response.ts:92-108; system-instruction.ts:18 | recognition-response.test.ts:61; system-instruction.test.ts:9 | ок |
| AC-34 | apps/api/src/report-questions/gemini-client.ts:47; invoice-recognition.service.ts:119 | invoice-recognition.service.test.ts:222 | ок |
| AC-35 | invoice-recognition.service.ts:64-67 (немає Prisma) | invoice-recognition.service.test.ts:369; invoice-recognition.int.test.ts:179; type-translation.int.test.ts:61 | ок |

## Попередні зауваження
—

## Нові зауваження
1. [major] apps/web/src/pages/ReceiptsPage.tsx:172 і apps/api/src/receipts/invoice-recognition/invoice-recognition.dto.ts:65. Якщо доставку лишити порожньою, браузер надсилає `delivery: ""` (RecognizeInvoiceModal.test.tsx:222 це підтверджує). DTO підставляє `'0'` лише для відсутнього ключа, а `""` відхиляє через `@Matches` (invoice-recognition.dto.test.ts:103 очікує саме це). Тому розпізнавання без доставки завжди отримує 400 «Доставка має бути числом…», і AC-3 («необов'язково, за замовчуванням 0») у реальному потоці не виконується. Тести цього не ловлять: у тесті сторінки доставка `12,5`, а e2e перехоплює запит. Fix: у `handleRecognizeSubmit` не передавати `delivery`, коли поле порожнє (або надсилати `'0'`), і додати тест сторінки, що порожня доставка не потрапляє в тіло запиту як `""`.
2. [major] apps/web/src/pages/ReceiptsPage.test.tsx:378. Тест `it.each` для AC-12/AC-30/AC-31 нестабільний. `waitFor` чекає лише `notifyError`, а `setRecognizing(false)` спрацьовує вже після нього (ReceiptsPage.tsx:191-193). Тому `toBeEnabled()` іноді бачить кнопку ще в `loading`. Повний `npm test` упав на випадку 422; з трьох повторних прогонів файлу один упав на випадку 503. Fix: перенести перевірку `toBeEnabled()` (і решту перевірок стану вікна) усередину `vi.waitFor` / `findBy…`.
3. [minor] apps/web/src/pages/ReceiptsPage.tsx:202. `handleRemovePending` видаляє рядок «Перевірте»/«Не знайдено», але не викликає `hideDifference`. Після цього `invoiceDifference` порівнює неповний прихід з `expectedTotal` усієї накладної і показує як «різницю через округлення» суму видаленого рядка. AC-17 і ux-flow кажуть, що видалення рядка ховає різницю назовсім. Fix: у `handleRemovePending` загорнути зміну в `hideDifference` і додати тест.

## Перевірки
npm run typecheck: ok · npm test: fail (api 1407 passed, mcp 15 passed, web 830 passed / 1 failed: ReceiptsPage.test.tsx:378, нестабільний, з 3 повторних прогонів файлу 1 упав) · npm run test:int -w api: 220 passed

Задачі: T-01…T-18 позначені [x], кожна має власний коміт (плюс окремий 77e161a без номера задачі, описаний у T-17).

## Вердикт: changes requested

## Ітерація 2 (2026-12-12, 7538b2a)
| Критерій | Код | Тест | Статус |
|---|---|---|---|
| AC-1 | без змін з ітерації 1 | без змін | ок |
| AC-2 | без змін | без змін | ок |
| AC-3 | apps/web/src/pages/ReceiptsPage.tsx:171-174; apps/api/src/receipts/invoice-recognition/invoice-recognition.dto.ts:65 | apps/web/src/pages/ReceiptsPage.test.tsx:385; RecognizeInvoiceModal.test.tsx:53; invoiceLines.test.ts:68 | ок |
| AC-4 … AC-11 | без змін | без змін | ок |
| AC-12 | invoice-recognition.service.ts:85 | invoice-recognition.service.test.ts:357; ReceiptsPage.test.tsx:362 (стабільний) | ок |
| AC-13 … AC-16 | без змін | без змін | ок |
| AC-17 | invoice-costs.ts:85; invoiceLines.ts:130; ReceiptsPage.tsx:134-153, :205 | invoice-costs.test.ts:62; invoiceLines.test.ts:338; ReceiptsPage.test.tsx:554 | ок |
| AC-18 … AC-29 | без змін | без змін | ок |
| AC-30 | invoice-recognition.service.ts:49-55 | invoice-recognition.service.test.ts:328; ReceiptsPage.test.tsx:362 | ок |
| AC-31 | invoice-recognition.service.ts:56-59, :114-143 | invoice-recognition.service.test.ts:237; ReceiptsPage.test.tsx:362 (стабільний) | ок |
| AC-32 … AC-35 | без змін | без змін | ок |

## Попередні зауваження
- [1.1] fixed: e758f9a. `handleRecognizeSubmit` додає `delivery` у тіло лише тоді, коли поле непорожнє (ReceiptsPage.tsx:171-174). Тоді DTO підставляє `'0'` для відсутнього ключа. Тест сторінки ReceiptsPage.test.tsx:385 перевіряє, що в тілі немає ключа `delivery`.
- [1.2] fixed: 6e19f21. Перевірки стану вікна (поля, `toBeEnabled()`) перенесено всередину `vi.waitFor` (ReceiptsPage.test.tsx:374-380). Файл пройшов 5 запусків поспіль (29/29 кожного разу) і повний `npm test`.
- [1.3] fixed: 7538b2a. `handleRemovePending` загортає `removePendingLine` у `hideDifference` (ReceiptsPage.tsx:205). Новий тест ReceiptsPage.test.tsx:554: спершу різниця видна, після «Видалити» вона зникає.

## Нові зауваження
—

## Перевірки
npm run typecheck: ok · npm test: api 1407 passed, mcp 15 passed, web 833 passed · npm run test:int -w api: 220 passed

Задачі: T-01…T-21 позначені [x], кожна має власний коміт (T-19 e758f9a, T-20 6e19f21, T-21 7538b2a).

## Вердикт: approve
