# План тестів: Пошук товару на касі і продаж у мінус

| Критерій | Рівень | Файл тесту | Крайні випадки |
|---|---|---|---|
| AC-1 | page | `apps/web/src/pages/PosPage.test.tsx` | фокус у сканері після рендеру |
| AC-2 | page | `PosPage.test.tsx` | жодного запиту під час друку; рівно один після 300 мс; текст запиту обрізаний |
| AC-3 | page (+ наявні unit `product-search.test.ts`) | `PosPage.test.tsx` | бренд і артикул в іншому регістрі передаються як є; збіг рахує API |
| AC-4 | component | `apps/web/src/components/ProductPicker.test.tsx` | без бренду; `showCost` разом із `price="retail"` не показує закупівельну |
| AC-5 | page | `PosPage.test.tsx` | `pageSize: 8` у запиті |
| AC-6 | page | `PosPage.test.tsx` | порожня відповідь → «Нічого не знайдено», кошик без змін |
| AC-7 | page | `PosPage.test.tsx` | порожній текст; лише пробіли |
| AC-8 | page + e2e | `PosPage.test.tsx`, `e2e/pos-name-search.spec.ts` | очищене поле, сховані результати, фокус у сканері |
| AC-9 | page | `PosPage.test.tsx` | той самий рядок, кількість 2 |
| AC-10 | page | `PosPage.test.tsx` | 500 від API; мережа; сканер працює далі |
| AC-10a | component + page | `ProductPicker.test.tsx`, `PosPage.test.tsx` | старі результати під новим текстом; помилка після успішного пошуку; очищення поля під час запиту |
| AC-11 | unit + component + page | `utils/cart.test.ts`, `CartTable.test.tsx`, `PosPage.test.tsx` | залишок 0; оплата доступна |
| AC-12 | unit + component | `cart.test.ts`, `CartTable.test.tsx` | рівно залишок; на 1 більше; назад |
| AC-12a | unit + component | `cart.test.ts`, `CartTable.test.tsx` | від'ємний залишок |
| AC-13 | unit + integration (Postgres) + e2e | `sale-totals.test.ts`, `sales.int.test.ts`, `e2e/pos-name-search.spec.ts` | залишок 0 → −1; рух `SALE` −1 |
| AC-14 | integration | `apps/api/src/sales/sales.int.test.ts` | кількість більша за залишок на 2 |
| AC-15 | integration | `sales.int.test.ts` | два паралельні продажі; рівно −1; два рухи |
| AC-16 | integration | `sales.int.test.ts` | одна позиція в мінус, друга ні, в одному чеку |
| AC-17 | integration + e2e | `apps/api/src/products/negative-stock.int.test.ts`, `e2e/pos-name-search.spec.ts` | фільтри `out`/`low`; low-stock з мін. 0 |
| AC-18 | integration | `negative-stock.int.test.ts` | stock-value без від'ємних |
| AC-19 | integration | `negative-stock.int.test.ts` | прихід на −2: середня = ціна поставки |
| AC-20 | unit + integration | `stocktake-math.test.ts`, `negative-stock.int.test.ts` | −2 → 3, +5 |
| AC-21 | integration | `negative-stock.int.test.ts` | повернення на −1 → 0 |
| AC-22 | integration (+ наявний web-тест `StockOperationForm`) | `negative-stock.int.test.ts` | списання з залишку 0 |
| AC-23 | unit + integration | `sale-totals.test.ts`, `sales.int.test.ts` | невідомий товар разом з архівним → `404` |
| AC-24 | page | `PosPage.test.tsx` | скан архівного; кошик без змін |
| AC-25 | unit + integration | `sale-totals.test.ts`, `sales.service.test.ts`, `sales.int.test.ts` | архівний у чеку з активним → нічого не записано; `updateMany` count 0 |
| AC-26 | unit + integration | `stocktake-math.test.ts`, `negative-stock.int.test.ts` | продаж після підрахунку → −1 |
| AC-27 | component | `ProductPicker.test.tsx` | пропси за замовчуванням; `hideStock` |

Рівні: unit (Vitest, мок Prisma) · integration (Testcontainers, справжній Postgres) · component/page (Testing Library) · e2e (Playwright).

Hard-шлях: кожен критерій про залишки (AC-13…AC-22, AC-25, AC-26) має інтеграційний тест на Postgres; головний потік — e2e (T-06).

## Handoff
Усі 29 критеріїв мають тест. Далі: /implement pos-name-search T-01.
