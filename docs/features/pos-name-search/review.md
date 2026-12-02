# Рев'ю: Пошук товару на касі і продаж у мінус

<!-- reviewer дописує нову ітерацію знизу; попередні не змінюються -->

## Ітерація 1 (2026-12-03, 3f91047)
| Критерій | Код | Тест | Статус |
|---|---|---|---|
| AC-1 | apps/web/src/pages/PosPage.tsx:107, apps/web/src/components/ProductPicker.tsx:66 | apps/web/src/pages/PosPage.test.tsx:160 | ок |
| AC-2 | apps/web/src/pages/PosPage.tsx:39-53; фільтр активних apps/api/src/products/product-search.ts (без змін) | apps/web/src/pages/PosPage.test.tsx:167; apps/api/src/products/product-search.test.ts:8 | ок |
| AC-3 | apps/web/src/pages/PosPage.tsx:46 (текст як є); apps/api/src/products/product-search.ts (insensitive, без змін) | apps/api/src/products/product-search.test.ts:17 (лише API, без page-тесту, див. зауваження 1) | ок |
| AC-4 | apps/web/src/components/ProductPicker.tsx:25-45 | apps/web/src/components/ProductPicker.test.tsx:85, :95, :104, :113, :130 | ок |
| AC-5 | apps/web/src/pages/PosPage.tsx:28,46 | apps/web/src/pages/PosPage.test.tsx:177 (`pageSize: 8`); apps/api/src/products/products.service.test.ts:47 (сортування за назвою) | ок |
| AC-6 | apps/web/src/components/ProductPicker.tsx:60 | apps/web/src/pages/PosPage.test.tsx:180 | ок |
| AC-7 | apps/web/src/pages/PosPage.tsx:43-45 | apps/web/src/pages/PosPage.test.tsx:190 | ок |
| AC-8 | apps/web/src/pages/PosPage.tsx:68-72 | apps/web/src/pages/PosPage.test.tsx:201; e2e/pos-name-search.spec.ts:22 | ок |
| AC-9 | apps/web/src/pages/PosPage.tsx:69 (`addToCart`) | apps/web/src/pages/PosPage.test.tsx:215 | ок |
| AC-10 | apps/web/src/pages/PosPage.tsx:42 (`useLoad` → `notifyError`) | apps/web/src/pages/PosPage.test.tsx:236 | ок |
| AC-10a | apps/web/src/pages/PosPage.tsx:51-53; apps/web/src/components/ProductPicker.tsx:60 | apps/web/src/pages/PosPage.test.tsx:247, :266; apps/web/src/components/ProductPicker.test.tsx:173 | ок |
| AC-11 | apps/web/src/utils/cart.ts:50; apps/web/src/components/CartTable.tsx:37-44 | apps/web/src/utils/cart.test.ts:150; apps/web/src/components/CartTable.test.tsx:75; apps/web/src/pages/PosPage.test.tsx:288 | ок |
| AC-12 | apps/web/src/utils/cart.ts:50; apps/web/src/components/CartTable.tsx:39 | apps/web/src/utils/cart.test.ts:142, :146; apps/web/src/components/CartTable.test.tsx:81, :87, :93 | ок |
| AC-12a | apps/web/src/components/CartTable.tsx:41 | apps/web/src/utils/cart.test.ts:154; apps/web/src/components/CartTable.test.tsx:104 | ок |
| AC-13 | apps/api/src/sales/sale-totals.ts:64; apps/api/src/sales/sales.service.ts:106-118 | apps/api/src/sales/sales.int.test.ts:74; apps/api/src/sales/sale-totals.test.ts:123; e2e/pos-name-search.spec.ts:9 | ок |
| AC-14 | apps/api/src/sales/sales.service.ts:109-112 | apps/api/src/sales/sales.int.test.ts:86; apps/api/src/sales/sales.service.test.ts:127 | ок |
| AC-15 | apps/api/src/sales/sales.service.ts:109-112 (атомарний `decrement`) | apps/api/src/sales/sales.int.test.ts:97 | ок |
| AC-16 | apps/api/src/sales/sales.service.ts:106-118 | apps/api/src/sales/sales.int.test.ts:111 | ок |
| AC-17 | apps/web/src/components/ProductsTable.tsx:29-31; apps/api/src/reports/reports.service.ts:41 (без змін) | apps/api/src/products/negative-stock.int.test.ts:115; e2e/pos-name-search.spec.ts:36-41 | ок |
| AC-18 | apps/api/src/reports/reports.service.ts:196 (без змін) | apps/api/src/products/negative-stock.int.test.ts:127, :135 | ок |
| AC-19 | apps/api/src/receipts/receipt-costs.ts:31 (без змін) | apps/api/src/products/negative-stock.int.test.ts:90 | ок |
| AC-20 | apps/api/src/stocktakes/stocktake-math.ts:45-47; apps/api/src/stocktakes/stocktakes.service.ts:193 | apps/api/src/products/negative-stock.int.test.ts:77; apps/api/src/stocktakes/stocktake-math.test.ts:48; apps/api/src/stocktakes/stocktakes.service.test.ts:301 | ок |
| AC-21 | apps/api/src/sales/sale-returns.service.ts:192 (без змін) | apps/api/src/products/negative-stock.int.test.ts:101 | ок |
| AC-22 | apps/api/src/products/products.service.ts:88 (без змін) | apps/api/src/products/negative-stock.int.test.ts:147 | ок |
| AC-23 | apps/api/src/sales/sale-totals.ts:61-63 | apps/api/src/sales/sales.int.test.ts:169; apps/api/src/sales/sale-totals.test.ts:160 | ок |
| AC-24 | apps/web/src/pages/PosPage.tsx:58-61 | apps/web/src/pages/PosPage.test.tsx:276 | ок |
| AC-25 | apps/api/src/sales/sale-totals.ts:64-66; apps/api/src/sales/sales.service.ts:109-116 | apps/api/src/sales/sales.int.test.ts:133, :147; apps/api/src/sales/sales.service.test.ts:141, :149; apps/api/src/sales/sale-totals.test.ts:139, :146 | ок |
| AC-26 | apps/api/src/stocktakes/stocktake-math.ts:45-47 | apps/api/src/products/negative-stock.int.test.ts:60; apps/api/src/stocktakes/stocktake-math.test.ts:42; apps/api/src/stocktakes/stocktakes.service.test.ts:283 | ок |
| AC-27 | apps/web/src/components/ProductPicker.tsx:25-45 (за замовчуванням `price='cost'`, `showBrand=false`, `answered=true`) | apps/web/src/components/ProductPicker.test.tsx:50, :56, :145, :164 | ок |

Контракти: `POST /api/sales` без перевірки залишку, `400 Товар «…» в архіві` з відкатом транзакції, порядок 404 → архів → знижки; `adjustment(counted, expected)` без обрізання; пропси `ProductPicker` і `CartTable` відповідають `contracts.md`. Гроші не змінювались (`Decimal` на сервері). Правила CLAUDE.md: продаж, `decrement` і `StockMovement` в одній транзакції; фіскалізація після коміту без змін; компоненти без API-викликів, помилки через `notifyError`, без `useMemo`/`useCallback`. Залишків старих повідомлень `Not enough stock…`/`Stock changed for product…` у продажах немає. Усі 6 задач у `tasks.md` позначені `[x]`, кожна має окремий коміт (6880c50, 7bbe0a3, 295c4cf, 31db370, 6060c84, 3f91047).

## Попередні зауваження
—

## Нові зауваження
1. [minor] apps/web/src/pages/PosPage.test.tsx:159 — план тестів передбачав page-тест для AC-3 (бренд «kallos» і артикул «kl-205» в іншому регістрі передаються в запит як є); його немає, критерій покритий лише unit-тестом побудови фільтра apps/api/src/products/product-search.test.ts:17. Fix: додати в `PosPage.test.tsx` тест, що «kl-205» іде в `getProducts({ q: 'kl-205', pageSize: 8 })` і показується лише «Шампунь Kallos».
   - Власник: виправити → T-07.
2. [minor] apps/web/src/pages/PosPage.test.tsx:236, :247 — не перевірено крайні випадки з плану: після помилки пошуку сканер далі додає товар (AC-10) і пізня відповідь після очищення поля чи кліку на результат не показує список знову (AC-10a). Код це обробляє (`PosPage.tsx:51`, `text === ''` → `answered = false`). Fix: дописати два page-тести: скан після помилки пошуку і очищення поля до відповіді.
   - Власник: виправити → T-07.

## Перевірки
npm run typecheck: ok · npm test: 1178 passed (639 + 15 + 524, 156 файлів) · npm run test:int -w api: 121 passed (10 файлів). `npm run test:e2e` рецензент не запускав.

## Вердикт: approve

## Ітерація 2 (2026-12-03, f6787d4)
Після ітерації 1 (3f91047) змінились лише `apps/web/src/pages/PosPage.test.tsx` (+67 рядків, коміт T-07 f6787d4) і документи фічі; продакшн-код не змінювався, тож посилання на код з ітерації 1 чинні. Нижче оновлені рядки тестів.

| Критерій | Код | Тест | Статус |
|---|---|---|---|
| AC-1 | apps/web/src/pages/PosPage.tsx:107, apps/web/src/components/ProductPicker.tsx:66 | apps/web/src/pages/PosPage.test.tsx:160 | ок |
| AC-2 | apps/web/src/pages/PosPage.tsx:39-53 | apps/web/src/pages/PosPage.test.tsx:167; apps/api/src/products/product-search.test.ts:8 | ок |
| AC-3 | apps/web/src/pages/PosPage.tsx:46; apps/api/src/products/product-search.ts (без змін) | apps/web/src/pages/PosPage.test.tsx:276; apps/api/src/products/product-search.test.ts:17 | ок |
| AC-4 | apps/web/src/components/ProductPicker.tsx:25-45 | apps/web/src/components/ProductPicker.test.tsx:85, :95, :104, :113, :130 | ок |
| AC-5 | apps/web/src/pages/PosPage.tsx:28,46 | apps/web/src/pages/PosPage.test.tsx:167 (`pageSize: 8`); apps/api/src/products/products.service.test.ts:47 | ок |
| AC-6 | apps/web/src/components/ProductPicker.tsx:60 | apps/web/src/pages/PosPage.test.tsx:180 | ок |
| AC-7 | apps/web/src/pages/PosPage.tsx:43-45 | apps/web/src/pages/PosPage.test.tsx:190 | ок |
| AC-8 | apps/web/src/pages/PosPage.tsx:68-72 | apps/web/src/pages/PosPage.test.tsx:201; e2e/pos-name-search.spec.ts:22 | ок |
| AC-9 | apps/web/src/pages/PosPage.tsx:69 | apps/web/src/pages/PosPage.test.tsx:215 | ок |
| AC-10 | apps/web/src/pages/PosPage.tsx:42 | apps/web/src/pages/PosPage.test.tsx:236, :294 | ок |
| AC-10a | apps/web/src/pages/PosPage.tsx:51-53; apps/web/src/components/ProductPicker.tsx:60 | apps/web/src/pages/PosPage.test.tsx:247, :266, :306, :321; apps/web/src/components/ProductPicker.test.tsx:173 | ок |
| AC-11 | apps/web/src/utils/cart.ts:50; apps/web/src/components/CartTable.tsx:37-44 | apps/web/src/utils/cart.test.ts:150; apps/web/src/components/CartTable.test.tsx:75; apps/web/src/pages/PosPage.test.tsx:355 | ок |
| AC-12 | apps/web/src/utils/cart.ts:50; apps/web/src/components/CartTable.tsx:39 | apps/web/src/utils/cart.test.ts:142, :146; apps/web/src/components/CartTable.test.tsx:81, :87, :93 | ок |
| AC-12a | apps/web/src/components/CartTable.tsx:41 | apps/web/src/utils/cart.test.ts:154; apps/web/src/components/CartTable.test.tsx:104 | ок |
| AC-13 | apps/api/src/sales/sale-totals.ts:64; apps/api/src/sales/sales.service.ts:106-118 | apps/api/src/sales/sales.int.test.ts:74; apps/api/src/sales/sale-totals.test.ts:123; e2e/pos-name-search.spec.ts:9 | ок |
| AC-14 | apps/api/src/sales/sales.service.ts:109-112 | apps/api/src/sales/sales.int.test.ts:86; apps/api/src/sales/sales.service.test.ts:127 | ок |
| AC-15 | apps/api/src/sales/sales.service.ts:109-112 | apps/api/src/sales/sales.int.test.ts:97 | ок |
| AC-16 | apps/api/src/sales/sales.service.ts:106-118 | apps/api/src/sales/sales.int.test.ts:111 | ок |
| AC-17 | apps/web/src/components/ProductsTable.tsx:29-31; apps/api/src/reports/reports.service.ts:41 | apps/api/src/products/negative-stock.int.test.ts:115; e2e/pos-name-search.spec.ts:36-41 | ок |
| AC-18 | apps/api/src/reports/reports.service.ts:196 | apps/api/src/products/negative-stock.int.test.ts:127, :135 | ок |
| AC-19 | apps/api/src/receipts/receipt-costs.ts:31 | apps/api/src/products/negative-stock.int.test.ts:90 | ок |
| AC-20 | apps/api/src/stocktakes/stocktake-math.ts:45-47; apps/api/src/stocktakes/stocktakes.service.ts:193 | apps/api/src/products/negative-stock.int.test.ts:77; apps/api/src/stocktakes/stocktake-math.test.ts:48; apps/api/src/stocktakes/stocktakes.service.test.ts:301 | ок |
| AC-21 | apps/api/src/sales/sale-returns.service.ts:192 | apps/api/src/products/negative-stock.int.test.ts:101 | ок |
| AC-22 | apps/api/src/products/products.service.ts:88 | apps/api/src/products/negative-stock.int.test.ts:147 | ок |
| AC-23 | apps/api/src/sales/sale-totals.ts:61-63 | apps/api/src/sales/sales.int.test.ts:169; apps/api/src/sales/sale-totals.test.ts:160 | ок |
| AC-24 | apps/web/src/pages/PosPage.tsx:58-61 | apps/web/src/pages/PosPage.test.tsx:343 | ок |
| AC-25 | apps/api/src/sales/sale-totals.ts:64-66; apps/api/src/sales/sales.service.ts:109-116 | apps/api/src/sales/sales.int.test.ts:133, :147; apps/api/src/sales/sales.service.test.ts:141, :149; apps/api/src/sales/sale-totals.test.ts:139, :146 | ок |
| AC-26 | apps/api/src/stocktakes/stocktake-math.ts:45-47 | apps/api/src/products/negative-stock.int.test.ts:60; apps/api/src/stocktakes/stocktake-math.test.ts:42; apps/api/src/stocktakes/stocktakes.service.test.ts:283 | ок |
| AC-27 | apps/web/src/components/ProductPicker.tsx:25-45 | apps/web/src/components/ProductPicker.test.tsx:50, :56, :145, :164 | ок |

Задачі: усі 7 у `tasks.md` позначені `[x]`, кожна з окремим комітом (T-07 — f6787d4, тільки тести, як і передбачав чек-ліст задачі).

## Попередні зауваження
- [1.1] fixed: apps/web/src/pages/PosPage.test.tsx:276 — «kallos» іде в `getProducts({ q: 'kallos', pageSize: 8 })` і показує обидва товари Kallos; «kl-205» іде в `getProducts({ q: 'kl-205', pageSize: 8 })` і показує лише «Шампунь Kallos».
- [1.2] fixed: apps/web/src/pages/PosPage.test.tsx:294 — після помилки пошуку скан «111» додає «Мило» і разом 50,00 грн (AC-10); :306 — відповідь, що прийшла після очищення поля, не показує ні списку, ні «Нічого не знайдено»; :321 — після кліку на результат пізня відповідь не показує список знову, поле порожнє, назва товару лише в кошику (AC-10a).

## Нові зауваження
—

## Перевірки
npm run typecheck: ok · npm test: 1182 passed (639 + 15 + 528, 156 файлів) · npm run test:int -w api: 121 passed (10 файлів; «Error: PRRO down» у лозі — очікуваний вивід тесту фіскалізації). `npm run test:e2e` рецензент не запускав.

## Вердикт: approve
