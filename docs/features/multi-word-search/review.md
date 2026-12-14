# Рев'ю: Пошук товарів зі словами в будь-якому порядку

<!-- reviewer дописує нову ітерацію знизу; попередні не змінюються -->

## Ітерація 1 (2026-12-14, ef66fac)
| Критерій | Код | Тест | Статус |
|---|---|---|---|
| AC-1 | apps/api/src/products/product-search.ts:30-40, :55-59 | apps/api/src/products/product-search.test.ts:50, :61, :73, :93 | ок |
| AC-2 | apps/api/src/products/product-search.ts:53-57 | apps/api/src/products/product-search.test.ts:27, :44, :80 | ок |
| AC-3 | apps/api/src/products/product-search.ts:53-54 | apps/api/src/products/product-search.test.ts:86 | ок |

Контракт `GET /products?q=` без змін (DTO `products.dto.ts:55`, сервіс і контролер не зачеплені). Гроші, склад, фіскалізація, AI, авторизація — не зачіпаються. T-01 позначено `[x]` і має окремий коміт `ef66fac`.

## Попередні зауваження
—

## Нові зауваження
1. [minor] apps/api/src/products/product-search.ts:37 — нота аромату з кількох слів (напр. «white tea») раніше знаходилась запитом «white tea» через `scentNotes: { has: 'white tea' }`; тепер кожне слово перевіряється окремо через точний `has`, тож такий товар знайдеться лише якщо слова є в назві/бренді/артикулі. Поведінка відповідає букві AC-1, але це тиха регресія для багатослівних нот. Fix: додати до умови ще один `OR`-варіант `{ scentNotes: { has: text.toLowerCase() } }` для всього запиту або свідомо прийняти як "won't fix".

## Перевірки
npm run typecheck: ok · npm test: 2264 passed (api 1416, mcp 15, web 833) · npm run test:int -w api: 220 passed

## Вердикт: approve

## Ітерація 2 (2026-12-14, 13bd1c7)
| Критерій | Код | Тест | Статус |
|---|---|---|---|
| AC-1 | apps/api/src/products/product-search.ts:30-40, :55, :58-62 | apps/api/src/products/product-search.test.ts:54, :63, :76 | ок |
| AC-2 | apps/api/src/products/product-search.ts:53-57 | apps/api/src/products/product-search.test.ts:31, :48, :83, :102 | ок |
| AC-3 | apps/api/src/products/product-search.ts:53-54 | apps/api/src/products/product-search.test.ts:108 | ок |
| AC-4 | apps/api/src/products/product-search.ts:58-62 | apps/api/src/products/product-search.test.ts:89, :95 | ок |

Контракт `GET /products?q=` без змін (зачеплено лише `product-search.ts` і його тест). Гроші, склад, фіскалізація, AI, авторизація — не зачіпаються. T-01 (`ef66fac`) і T-02 (`13bd1c7`) позначені `[x]`, кожна має окремий коміт.

## Попередні зауваження
- [1.1] fixed: для запиту з 2+ слів умова тепер `OR` з `{ AND: [OR_слово...] }` та `{ scentNotes: { has: words.join(' ').toLowerCase() } }` (product-search.ts:60-62); повторні пробіли зведені через `split(/\s+/)` + `join(' ')`; покрито тестами product-search.test.ts:89 («  White  Tea » -> `'white tea'`) і :95 (альтернатива, а не додаткова вимога). Запит з одного слова не змінився (:102).

## Нові зауваження
—

## Перевірки
npm run typecheck: ok · npm test: 2267 passed (api 1419, mcp 15, web 833) · npm run test:int -w api: 220 passed

## Вердикт: approve
