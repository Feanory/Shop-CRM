# Задачі: Пошук товару на касі і продаж у мінус

Порядок: T-01 → T-02 → T-03 → T-04 → T-05 → T-06. T-01/T-02 (API) і T-03/T-04 (веб-компоненти) не залежать одна від одної; T-05 потребує T-03 і T-04; T-06 — усіх.
Після кожної задачі `npm run typecheck` і `npm test` зелені; для T-01, T-02 ще `npm run test:int -w api`.

Деякі наявні тести перевіряють стару поведінку (відмова при нестачі, обрізання ревізії до 0). Їх переписує `test-writer` у задачі, яка змінює цю поведінку; `implementer` тести не чіпає.

---

### [x] T-01 Sale without stock check, archived products rejected
Залежить від: — · Закриває: AC-13, AC-14, AC-15, AC-16, AC-23, AC-25
Файли:
- `apps/api/src/sales/sale-totals.ts`, `apps/api/src/sales/sale-totals.test.ts`
- `apps/api/src/sales/sales.service.ts`, `apps/api/src/sales/sales.service.test.ts`
- `apps/api/src/sales/sales.int.test.ts`

Контекст (скопійовано, з джерелом):
- [spec.md#AC-13] Залишок 0, ціна 120,00 грн. Продаж 1 шт. готівкою проводиться; залишок −1; рух `SALE` −1 для цього чека.
- [spec.md#AC-14] Залишок 1, продаж 3 шт. → залишок −2, рух `SALE` −3.
- [spec.md#AC-15] Залишок 1, дві каси одночасно по 1 шт. → обидва продажі проводяться, залишок рівно −1, два рухи `SALE` по −1.
- [spec.md#AC-16] Крем (залишок 0) і шампунь (залишок 5), по 1 шт. → один чек з обома позиціями; залишки −1 і 4.
- [spec.md#AC-23] Позиція з `productId` 999, якого немає → продаж відхиляється (як і зараз, `404`), залишки й рухи не змінюються.
- [spec.md#AC-25] Архівний «Мус Old» (залишок 0) у `POST /api/sales` → `400` «Товар «Мус Old» в архіві», чек не створюється, залишки й рухи не змінюються.
- [contracts.md#POST /api/sales]
  - `calculateSaleTotals`: прибрати гілку `product.stock < line.quantity`; `PricedProduct` без `stock`, з `isActive: boolean`; `isActive === false` → `BadRequestException('Товар «<name>» в архіві')`. Порядок: невідомий товар (`404`) → архівний (`400`) → знижки.
  - `saveSale`: `tx.product.updateMany({ where: { id, isActive: true }, data: { stock: { decrement: q } } })`; `count === 0` → `BadRequestException('Товар «<name>» в архіві')` (товар заархівували між читанням і записом), транзакція відкочується.
  - Повідомлення `Not enough stock…` і `Stock changed for product N, retry` більше не повертаються.

Чек-ліст: продаж, зменшення залишку і `StockMovement` в одній транзакції · зменшення атомарне (`decrement`) · гроші лише `Decimal`, розрахунок сум не змінюється · контролер і DTO не змінюються.
Definition of done:
- unit `sale-totals.test.ts`: кількість більша за залишок рахується без помилки; архівний → `400` з текстом; невідомий → `404` раніше за архівний.
- unit `sales.service.test.ts`: `updateMany` з `{ id, isActive: true }` без умови на `stock`; `count 0` → `400` «… в архіві».
- integration `sales.int.test.ts`: AC-13, AC-14, AC-16 (залишки й рухи), AC-15 (два паралельні продажі → −1, два рухи; замінює тест «only one of two concurrent sales»), AC-25 (нічого не записано), тест «rejects a sale over the stock» замінено на продаж у мінус.

---

### [x] T-02 Stocktake without the zero clamp; negative stock regression tests
Залежить від: — · Закриває: AC-19, AC-20, AC-21, AC-26 (і закріплює AC-17, AC-18, AC-22 на рівні API)
Файли:
- `apps/api/src/stocktakes/stocktake-math.ts`, `apps/api/src/stocktakes/stocktake-math.test.ts`
- `apps/api/src/stocktakes/stocktakes.service.ts`, `apps/api/src/stocktakes/stocktakes.service.test.ts`
- нове: `apps/api/src/products/negative-stock.int.test.ts`

Контекст (скопійовано, з джерелом):
- [spec.md#AC-26] Залишок 3; ревізія нарахувала 1; після підрахунку, до проведення, продано 2 (залишок 1). Проведення → залишок −1, рух `ADJUSTMENT` −2.
- [spec.md#AC-20] Залишок −2, ревізія фіксує 3 → залишок 3, `ADJUSTMENT` +5.
- [spec.md#AC-19] Залишок −2, закупівельна 60,00; прихід 10 шт. по 70,00 → залишок 8, закупівельна 70,00.
- [spec.md#AC-21] Залишок −1; повернення 1 шт. з чека → залишок 0, рух `RETURN` +1.
- [spec.md#AC-17] Залишок −1: є у фільтрі `stock=out`, нема у `stock=low`; є у `GET /reports/low-stock` (мін. залишок 0).
- [spec.md#AC-18] Залишок −1, закупівельна 60,00: не враховується у `GET /reports/stock-value` (ні −1 шт., ні −60,00).
- [spec.md#AC-22] Залишок 0, списання 1 шт. → `400`, залишок 0.
- [contracts.md#Проведення ревізії] `adjustment(counted, expected)` = `counted − expected`, без обрізання; параметр `currentStock` прибрати; виклик у `stocktakes.service.ts:193`.

Чек-ліст: проведення ревізії — одна транзакція з рухами `ADJUSTMENT` · `costTotals` від тієї самої різниці · гроші `Decimal`.
Definition of done:
- unit `stocktake-math.test.ts`: `adjustment(1, 3)` = −2, `adjustment(3, -2)` = 5; старий тест на обрізання (`adjustment(0, 3, 2)` = −2) переписано.
- integration `negative-stock.int.test.ts`: AC-26 і AC-20 (проведення ревізії), AC-19 (проведення приходу), AC-21 (повернення), AC-17 (фільтри й low-stock), AC-18 (stock-value), AC-22 (списання). Тести AC-17…AC-22, крім AC-20/AC-26, закріплюють наявну поведінку і можуть бути зеленими одразу — test-writer так і позначає їх у звіті.

---

### [x] T-03 ProductPicker: retail price, brand, answered
Залежить від: — · Закриває: AC-4, AC-27 (і компонентну частину AC-10, AC-10a)
Файли: `apps/web/src/components/ProductPicker.tsx`, `apps/web/src/components/ProductPicker.test.tsx`

Контекст (скопійовано, з джерелом):
- [spec.md#AC-4] Рядок: назва; під нею «Kallos · KL-101 · залишок 4»; праворуч роздрібна «189,00 грн». Закупівельної ціни на касі не бачить ніхто. Без бренду — «KL-101 · залишок 4».
- [spec.md#AC-27] На приході — «артикул · залишок N» і закупівельна ціна праворуч; у ревізії (`hideStock`) — лише артикул, без залишку і ціни.
- [contracts.md#ProductPicker] Нові необов'язкові пропси:
  ```ts
  /** What price to show on the right: purchase price (receipts, default) or retail price (till). */
  price?: 'cost' | 'retail';
  /** Show the brand before the SKU: "Kallos · KL-101 · залишок 4". */
  showBrand?: boolean;
  /** False while the results do not answer the current text (typing, loading, failed request). Default true. */
  answered?: boolean;
  ```
  `price: 'retail'` → `formatMoney(retailPrice)`, ніколи `purchasePrice`, незалежно від `showCost`; `hideStock` ховає і залишок, і ціну. Бренд `null`/порожній пропускається разом із « · ». «Нічого не знайдено» лише коли `answered`, текст непорожній, `!loading`, `results` порожні.

Чек-ліст: презентаційний компонент, без API-викликів · лише Mantine і style props · стрілкові функції · значення за замовчуванням дають нинішній вигляд.
Definition of done: `ProductPicker.test.tsx` — роздрібна ціна і бренд з `price="retail" showBrand`; без бренду; `purchasePrice` не показується з `price="retail"` навіть з `showCost`; за замовчуванням вигляд як і раніше (наявні тести зелені); `answered={false}` ховає «Нічого не знайдено».

---

### [x] T-04 Cart shortage badge
Залежить від: — · Закриває: AC-11, AC-12, AC-12a
Файли: `apps/web/src/utils/cart.ts`, `apps/web/src/utils/cart.test.ts`, `apps/web/src/components/CartTable.tsx`, `apps/web/src/components/CartTable.test.tsx`

Контекст (скопійовано, з джерелом):
- [spec.md#AC-11] Крем із залишком 0 у кошику → жовта позначка «на складі 0»; кнопки оплати доступні.
- [spec.md#AC-12] Залишок 2, 2 шт. — позначки немає; 3 шт. — «на складі 2»; знову 2 шт. — зникає.
- [spec.md#AC-12a] Залишок −1 → «на складі -1» (на екрані звичайний мінус).
- [contracts.md#CartTable] `Badge color="yellow"` під назвою, текст `на складі ${line.product.stock}`, коли `line.quantity > line.product.stock`. Новий чистий хелпер `isShort(line)` у `utils/cart.ts`. Текст порожнього кошика: «Кошик порожній. Відскануйте або знайдіть товар.»

Чек-ліст: логіка в `utils/`, компонент лише показує · без `useMemo` · Mantine `Badge`.
Definition of done: `cart.test.ts` — `isShort` для 2/2, 3/2, 1/0, 1/−1; `CartTable.test.tsx` — позначка є/нема для цих випадків, новий текст порожнього кошика.

---

### [x] T-05 Till: name search, archived scan, focus
Залежить від: T-03, T-04 · Закриває: AC-1, AC-2, AC-3, AC-5, AC-6, AC-7, AC-8, AC-9, AC-10, AC-10a, AC-24 (і сторінкову частину AC-11, AC-13)
Файли: `apps/web/src/pages/PosPage.tsx`, `apps/web/src/pages/PosPage.test.tsx`

Контекст (скопійовано, з джерелом):
- [spec.md#AC-1] Під полем сканера поле пошуку «Або знайдіть за назвою чи артикулом»; курсор у полі сканера.
- [spec.md#AC-2/AC-3/AC-5] Поки друкую — запиту немає; через 300 мс без натискань — один запит `getProducts({ q: 'мус', pageSize: 8 })`; показуються лише знайдені активні (фільтрує API).
- [spec.md#AC-6/AC-7] «xyz» без збігів → «Нічого не знайдено»; порожній текст або пробіли — запиту немає, списку немає.
- [spec.md#AC-8/AC-9] Клік → +1 у кошик (той самий рядок, якщо товар уже є); поле пошуку очищено, список сховано, фокус у полі сканера.
- [spec.md#AC-10/AC-10a] Помилка пошуку → `notifyError`, кошик без змін; старі результати не показуються і не клікаються для нового тексту; «Нічого не знайдено» лише для відповіді на поточний текст.
- [spec.md#AC-24] Скан архівного «Мус Old» → `notifyError` «Товар «Мус Old» в архіві», кошик без змін, курсор у сканері.
- [ux-flow.md#Стан сторінки каси] `text = search.trim()`, `debouncedText = debouncedSearch.trim()` (`useDebouncedValue(search, 300)`); `found = useLoad(() => debouncedText ? getProducts({ q: debouncedText, pageSize: 8 }).then((page) => ({ query: debouncedText, items: page.items })) : Promise.resolve(null), [debouncedText])`; `answered = text !== '' && found.data?.query === text`; `results = answered ? found.data.items : []`; `loading = text !== '' && !answered && (text !== debouncedText || found.loading)`. Пікер: `price="retail" showBrand answered={answered}`.

Чек-ліст: сторінка вантажить дані, компоненти лише показують · API через `src/api/products` · помилки через `notifyError` · без `useMemo`/`useCallback` · стрілкові функції.
Definition of done: `PosPage.test.tsx` (мок `api/products`, `api/sales`, `utils/notify`, фейкові таймери або `waitFor`) — по тесту на AC-1, AC-2 (один запит після паузи), AC-6, AC-7, AC-8 (кошик, очищене поле, фокус), AC-9, AC-10, AC-10a (старі результати не видно під новим текстом; після помилки немає «Нічого не знайдено»), AC-24; оплата кошика з товаром із залишком 0 викликає `createSale` (AC-11/AC-13 на сторінці).

---

### [x] T-06 E2E: sell a product found by name into minus
Залежить від: T-01 … T-05 · Закриває: e2e для AC-8, AC-13, AC-17
Файли: нове `e2e/pos-name-search.spec.ts`

Контекст (скопійовано, з джерелом):
- Головний потік: продавець на касі шукає «Nivea» (залишок 0), клікає результат, бачить позначку «на складі 0», оплачує готівкою → сповіщення «Чек №… на 120,00 грн, …»; власник у «Товари» бачить залишок «-1» (червона позначка).
- Дані готувати через API, як у `e2e/sale-returns.spec.ts`; логін — `e2e/auth.ts`.

Чек-ліст: свій стенд (Testcontainers, API :3100, Vite :5174), дев-база не чіпається.
Definition of done: `npm run test:e2e` зелений з новим сценарієм.

### [x] T-07 (review 1.1, 1.2) Till page tests for AC-3, AC-10, AC-10a edge cases
Залежить від: T-05 · Закриває: AC-3, AC-10, AC-10a (додаткові page-тести)
Файли: `apps/web/src/pages/PosPage.test.tsx`

Контекст (скопійовано, з джерелом):
- [review.md#1.1] Page-тест для AC-3: «kl-205» іде в `getProducts({ q: 'kl-205', pageSize: 8 })` і показується лише «Шампунь Kallos»; так само бренд «kallos».
- [review.md#1.2] AC-10: після помилки пошуку сканер далі додає товар у кошик. AC-10a: відповідь, що прийшла після очищення поля (і після кліку на результат), не показує список знову.
- Код уже є (`PosPage.tsx`), тож тести закріплюють поведінку і можуть бути зеленими одразу; implementer не потрібен, якщо вони зелені.

Чек-ліст: мок `api/products`, `api/sales`, `utils/notify`; без змін продакшн-коду.
Definition of done: нові тести в `PosPage.test.tsx` зелені; `npm test` зелений.

## Handoff
6 задач. Порядок: T-01 → T-02 → T-03 → T-04 → T-05 → T-06. Далі: /implement pos-name-search T-01.
