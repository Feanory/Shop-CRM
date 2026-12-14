# Задачі: Пошук товарів зі словами в будь-якому порядку

### [ ] T-01 Match every query word in any order
Залежить від: — · Закриває: AC-1, AC-2, AC-3
Файли: apps/api/src/products/product-search.ts, apps/api/src/products/product-search.test.ts
Контекст (з triage.md):
- AC-1. Дано товар з назвою «A Thousand Wishes sanitizer». Коли шукають «sanitizer a thousand WISHES». Тоді фільтр вимагає кожне слово (`sanitizer`, `a`, `thousand`, `wishes`): `AND` з окремим `OR` на кожне слово по name, brand, sku (`contains`, `mode: 'insensitive'`), barcode (точний збіг слова) і scentNotes (`has` слова в нижньому регістрі). Порядок слів у запиті на результат не впливає.
- AC-2. Дано запит з одного слова або штрихкоду «4820000000017» з пробілами навколо. Коли шукають. Тоді поведінка як раніше: одне `OR` по тих самих полях для обрізаного слова; повторні пробіли між словами не дають порожніх слів.
- AC-3. Дано запит лише з пробілів. Коли шукають. Тоді текстової умови немає (як зараз).
Чек-ліст: чиста функція, без змін контракту `GET /products`; тести — unit на форму `where` у `product-search.test.ts`.
Definition of done: unit-тести AC-1..AC-3 у `product-search.test.ts` зелені; typecheck і `npm test` зелені.

## Handoff
