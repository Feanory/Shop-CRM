# Triage: Пошук товарів зі словами в будь-якому порядку

Дата: 2026-12-14 · Гілка: `feature/multi-word-search`

## Задача
Зараз пошук товарів шукає весь запит як один підрядок, тому «sanitizer A Thousand Wishes» не знаходить «A Thousand Wishes sanitizer». Треба розбивати запит на слова: товар підходить, якщо кожне слово є в назві, бренді, артикулі, штрихкоді або нотах аромату. Порядок і регістр неважливі. Пошук спільний для каталогу, каси, приходів, ревізій і MCP-інструмента `search_products`, тож виправлення на сервері покриває їх усі.

## Що зачіпає (від scout)
- `apps/api/src/products/product-search.ts:40-51` — `buildProductFilter()`: один `OR` по name, brand, sku (`contains`, insensitive), barcode (точний збіг), scentNotes (`has`) для всього рядка.
- `apps/api/src/products/product-search.test.ts:20-43` — перевіряє точну форму `OR` для `q: '  Vanilla '`.
- Виклики без змін: `products.service.ts:26-29` (`list()`), `GET /products?q=` (`products.controller.ts:19-22`); web: `PosPage.tsx:46`, `ReceiptsPage.tsx:106,113`, `StocktakesPage.tsx:95`, `ProductsPage.tsx:70-71`; MCP: `apps/mcp/src/server.ts:13-19`.
- `docs/architecture-map.md`: після `356bd4d` були лише форматування Prettier і рядки логу вебхука; структура не змінилась, оновлювати не треба.

## Шлях: fast
Причина: зміна одного helper-файлу і його тесту, без міграції, грошей і зміни контракту: маршрут `GET /products?q=` і JSON ті самі.

## Handoff
Далі: /implement multi-word-search T-01
