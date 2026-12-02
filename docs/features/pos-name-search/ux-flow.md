# UX-flow: Пошук товару на касі і продаж у мінус

## Екрани
| Екран | Де (`src/pages/...`) | Компоненти (з design-system.md) |
|---|---|---|
| Каса | `PosPage.tsx` | `BarcodeForm` (без змін), `ProductPicker` (`price="retail"`, `showBrand`), `CartTable` (+ `Badge` нестачі), `CheckoutBar` (без змін) |
| Товари | `ProductsTable.tsx` | без змін: червоний `Badge` для `stock <= 0` уже показує «-1» |
| Прихід, Ревізія | `ReceiptEditor.tsx`, `StocktakeCountPanel.tsx` | `ProductPicker` без нових пропсів — вигляд не змінюється |

Розкладка каси: заголовок «Каса» → `BarcodeForm` (autoFocus, як і зараз) → `ProductPicker` → `Paper` з кошиком і оплатою. Список результатів пікера розгортається під полем пошуку і зсуває кошик униз (як у приходах).

## Стан сторінки каси
- `search` — текст поля пошуку; `debouncedSearch` = `useDebouncedValue(search, 300)`.
- `text = search.trim()`, `debouncedText = debouncedSearch.trim()`.
- `found = useLoad(() => debouncedText ? getProducts({ q: debouncedText, pageSize: 8 }).then((page) => ({ query: debouncedText, items: page.items })) : Promise.resolve(null), [debouncedText])`. Порожній або з пробілів текст — без запиту (AC-7). Відповідь несе текст запиту, на який вона відповідає.
- `answered = text !== '' && found.data?.query === text` — є відповідь саме на поточний текст.
- У пікер передається:
  - `results` = `answered ? found.data.items : []`;
  - `loading` = `text !== '' && !answered && (text !== debouncedText || found.loading)`;
  - `answered` (новий проп, див. контракти) — «Нічого не знайдено» показується лише коли `answered` і `results` порожні.
- Наслідки (AC-10, AC-10a):
  - поки друкую або йде новий запит, старі результати не показуються і їх не можна клікнути;
  - якщо запит упав, `useLoad` лишає старі `data`, але їхній `query` не збігається з текстом: список порожній, «Нічого не знайдено» немає, є лише `notifyError`;
  - пізня відповідь після очищення поля нічого не показує (`text === ''`); `useLoad` до того ж ігнорує відповіді на застарілі запити.

## Потік
```mermaid
flowchart TD
  idle[Каса, курсор у сканері] -->|сканує штрихкод| lookup[GET /products/barcode/:code]
  lookup -->|isActive=false| archived[notifyError «Товар «X» в архіві»; кошик без змін; курсор у сканері]
  lookup -->|активний| add[addToCart: +1]
  lookup -->|404 / помилка| err1[notifyError]
  idle -->|друкує в полі пошуку| wait[300 мс без натискань]
  wait --> search[GET /products?q=…&pageSize=8]
  search -->|є результати| list[Список: назва; бренд · артикул · залишок; роздрібна ціна]
  search -->|0 результатів| empty[«Нічого не знайдено»]
  search -->|помилка| err2[notifyError; кошик без змін]
  list -->|клік| add
  add -->|з пошуку| reset[поле пошуку очищено, список сховано, фокус у сканер]
  add --> cart[Кошик; Badge «на складі N», якщо кількість > N]
  cart -->|Готівка / Картка| pay[POST /sales]
  pay -->|201| ok[notifySuccess «Чек №… на … грн, …»]
  pay -->|400 в архіві / інша помилка| err3[notifyError; кошик лишається]
```

## Стани
- Завантаження: `Loader` праворуч у полі пошуку, поки йде пауза 300 мс або запит.
- Порожньо: поле пошуку порожнє — нічого під ним; відповідь без збігів — «Нічого не знайдено»; кошик порожній — «Кошик порожній. Відскануйте або знайдіть товар.»
- Помилка:
  - пошук: `notifyError(error)` (робить `useLoad`), AC-10;
  - сканування архівного товару: `notifyError(new Error(\`Товар «${product.name}» в архіві\`))`, AC-24;
  - оплата з архівним товаром: `notifyError` з текстом API «Товар «…» в архіві», AC-25.
- Успіх: `notifySuccess("Чек №… на … грн, …")` — без змін. Додавання в кошик сповіщень не показує.
- Нестача: жовтий `Badge` «на складі N» у рядку кошика; оплата доступна (AC-11, AC-12, AC-12a).

## Фокус
- Після вибору з пошуку: `barcodeInput.current?.focus()` (AC-8).
- Після сканування (будь-який результат) і після оплати — як і зараз, фокус у сканері.

## Handoff
Один змінений екран (Каса) і два змінені компоненти (`ProductPicker`, `CartTable`). Далі: /tasks pos-name-search.
