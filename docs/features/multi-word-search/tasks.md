# Задачі: Пошук товарів зі словами в будь-якому порядку

### [x] T-01 Match every query word in any order
Залежить від: — · Закриває: AC-1, AC-2, AC-3
Файли: apps/api/src/products/product-search.ts, apps/api/src/products/product-search.test.ts
Контекст (з triage.md):
- AC-1. Дано товар з назвою «A Thousand Wishes sanitizer». Коли шукають «sanitizer a thousand WISHES». Тоді фільтр вимагає кожне слово (`sanitizer`, `a`, `thousand`, `wishes`): `AND` з окремим `OR` на кожне слово по name, brand, sku (`contains`, `mode: 'insensitive'`), barcode (точний збіг слова) і scentNotes (`has` слова в нижньому регістрі). Порядок слів у запиті на результат не впливає.
- AC-2. Дано запит з одного слова або штрихкоду «4820000000017» з пробілами навколо. Коли шукають. Тоді поведінка як раніше: одне `OR` по тих самих полях для обрізаного слова; повторні пробіли між словами не дають порожніх слів.
- AC-3. Дано запит лише з пробілів. Коли шукають. Тоді текстової умови немає (як зараз).
Чек-ліст: чиста функція, без змін контракту `GET /products`; тести — unit на форму `where` у `product-search.test.ts`.
Definition of done: unit-тести AC-1..AC-3 у `product-search.test.ts` зелені; typecheck і `npm test` зелені.

### [ ] T-02 (review 1.1) Match a multi-word scent note by the whole query
Залежить від: T-01 · Закриває: AC-4
Файли: apps/api/src/products/product-search.ts, apps/api/src/products/product-search.test.ts
Контекст (з review.md, ітерація 1, зауваження 1):
- AC-4. Дано товар з нотою аромату «white tea» (у назві, бренді й артикулі цих слів немає). Коли шукають «White  Tea». Тоді товар знаходиться: для запиту з 2+ слів текстова умова — `OR` з двох варіантів: `{ AND: [OR_слово1, OR_слово2, ...] }` (як у T-01) або `{ scentNotes: { has: 'white tea' } }` (весь обрізаний запит у нижньому регістрі, повторні пробіли зведені до одного).
- Запит з одного слова не змінюється (AC-2).
Чек-ліст: чиста функція, без змін контракту `GET /products`.
Definition of done: unit-тест AC-4 у `product-search.test.ts` зелений; тести AC-1..AC-3 оновлені під нову форму й зелені; typecheck і `npm test` зелені.

## Handoff
