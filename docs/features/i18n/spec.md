# Interface languages: English by default, Ukrainian on demand

## Problem and who it is for
The CRM interface is only in Ukrainian. The owner shows the project and its code at job interviews and shares the link, and most reviewers do not read Ukrainian. The people who use the CRM every day (the owner and the seller at the till) speak Ukrainian. The interface therefore opens in English and lets anyone switch to Ukrainian with one click; the choice is remembered in the browser.

## Goals / Out of scope
- Goal: every interface text (menus, headings, buttons, labels, placeholders, table headers, empty states, notifications, confirm dialogs, validation and error messages) is available in English and Ukrainian; English is the default.
- Goal: money, dates, percentages and plurals are formatted for the chosen language.
- Goal: API error messages and warnings are in English and carry a stable `code`, so the web shows them in the chosen language.
- Goal: system notes (fixed note texts the CRM writes or offers itself) are shown in the chosen language; what is stored in the DB does not change.
- Goal: AI answers on the Questions tab come in the chosen language.
- Out of scope: translating data (product names, brands, categories, scent notes, supplier names, notes typed by people); Telegram alerts; the Torgsoft import's parsing patterns (Ukrainian by nature; its stock-movement note is a system note, AC-22); the Gemini prompt for invoice recognition (it asks for `typeUk`, a Ukrainian product type); MCP tool descriptions; a per-user language stored in the DB; languages other than English and Ukrainian; fiscal receipt texts (PRRO is still a stub).
- Out of scope, separate docs-only follow-up (owner's decision): pipeline documents are written in English from this feature on (this spec already is); `docs/pipeline.md` and the commands get updated to say so, and the existing documents in `docs/features/*` get translated.

## User stories
- As an interviewer who opens the project link, I see the CRM in English without doing anything.
- As the seller, I press «УКР» once on the till and the CRM stays in Ukrainian in this browser.
- As the owner, I get API errors, warnings and AI answers in the language I chose.

## Acceptance criteria

### Choosing the language
- AC-1. Given a browser that has never opened the CRM (no saved language). When the login page opens. Then it is in English: the heading "Cosmetics store", the fields "Login" and "Password", the button "Sign in"; the browser tab title is "Cosmetics store"; `<html lang="en">`.
- AC-2. Given the login page in English. When the user clicks «УКР» in the language switch. Then without a page reload the page shows "Магазин косметики", "Логін", "Пароль", "Увійти", the tab title is "Магазин косметики", `<html lang="uk">`; after a reload the page is still Ukrainian. Clicking «EN» switches back the same way.
- AC-3. Given a logged-in user on the till page in English, with 2 products in the cart and "balm" typed in the search box. When they click «УКР» in the header. Then the menu, the page heading and the buttons switch to Ukrainian without a reload, and the cart still holds the same 2 products and the search box still shows "balm".
- AC-4. Given a screen 375 px wide (mobile layout, navigation collapsed). When any page after login is open. Then the language switch is visible in the header without opening the navigation.
- AC-5. Given the saved language is Ukrainian and the owner logs out. When the seller logs in on the same browser. Then the CRM is in Ukrainian (the choice belongs to the browser, not to the user).
- AC-6. Given the browser storage holds an unknown language value (e.g. "de" or an empty string). When the CRM opens. Then it is in English and no error is shown.
- AC-7. Given the browser blocks storage (reading or writing it throws). When the CRM opens and the user switches to «УКР». Then the CRM opens in English, switches to Ukrainian for the current page without an error, and is English again after a reload.

### Formats
- AC-8. Given an amount of 1234.5 and of -0.12. When it is shown. Then English shows "1,234.50 UAH" and "-0.12 UAH"; Ukrainian shows "1 234,50 грн" and "-0,12 грн" (as now). Every place that shows money uses this format, including the sale-return message that now writes "₴".
- AC-9. Given a browser in the Europe/Kyiv time zone (dates keep using the browser's zone, as now; tests pin it to Europe/Kyiv) and a sale made on 15 December 2026 at 09:05 Kyiv time. When its date is shown. Then English shows "15/12/2026, 09:05" and Ukrainian "15.12.26, 09:05" (as now); a short day label shows "15/12" and "15.12".
- AC-10. Given a product bought for 100.00 and sold for 160.00. When its markup is shown. Then English shows "60.0%" and Ukrainian "60,0 %" (as now); an unknown cost shows "—" in both.
- AC-11. Given the order list for 1, 2, 5 and 21 days. When its title is shown. Then English shows "Stock for 1 day", "Stock for 2 days", "Stock for 5 days", "Stock for 21 days"; Ukrainian shows "Запас на 1 день", "Запас на 2 дні", "Запас на 5 днів", "Запас на 21 день". The copied text for the supplier uses "pcs" in English and "шт" in Ukrainian ("Rose cream (A-1) — 3 pcs").
- AC-12. Given a product named "Крем ваніль" with category "Креми" and brand "Bioderma". When the catalog is shown in English. Then the name, category and brand are shown exactly as stored; only the interface around them is in English.

### API errors and warnings
- AC-13. Given invoice recognition is started with a supplier that is archived. When the API rejects it. Then the response is 400 with `{ "statusCode": 400, "code": "SUPPLIER_REQUIRED", "message": "Choose a supplier", "error": "Bad Request" }`; the English UI shows "Choose a supplier" and the Ukrainian UI shows "Виберіть постачальника".
- AC-14. Given a return is requested for sale 999 that does not exist. When the API rejects it. Then the response is 404 with `code: "SALE_NOT_FOUND"`, `params: { "id": 999 }` and `message: "Sale #999 not found"`; the Ukrainian UI shows "Чек №999 не знайдено".
- AC-15. Given the owner creates a user with the login "a" (shorter than the login rule allows). When the API rejects it. Then the response is 400 with `code: "LOGIN_INVALID"`; the English UI shows "Login: 3–32 characters, Latin letters, digits, . _ -" and the Ukrainian UI "Логін: 3–32 символи, латиниця, цифри, . _ -". When one validation response holds several failed fields (e.g. login "a" and password "123"), each item carries its own code; the UI shows every item in the chosen language, joined by "; ". If such a response mixes coded items with framework items without a code, the coded ones are translated and the others are shown in English, in the order the API sent them. The same holds for every message the API code writes itself, including custom DTO and validator messages (user name/login/password rules, question length 1–500, invoice rate/delivery/files, recognize body size and format).
- AC-16. Given an API error with no `code`. Only errors the framework produces by itself may come without one: class-validator's built-in messages (e.g. `message: ["price must not be less than 0", "sku should not be empty"]`), `ParseIntPipe` ("Validation failed (numeric string is expected)"), the unknown-route 404 ("Cannot GET …") and the body-size 413. When it is shown in either language. Then the UI shows the API's English text, array items joined by "; ".
- AC-17. Given an API error whose `code` the web does not know (e.g. "SOMETHING_NEW"). When it is shown. Then the UI shows the API's English `message`, in either language.
- AC-18. Given the server cannot be reached: the request fails with a network error, or the response is 502, 503 or 504 without a JSON body (nginx when the API container is down). When it is shown. Then the UI shows "No connection to the server" in English and "Немає зв'язку з сервером" in Ukrainian.
- AC-19. Given a wrong login or password. When the user signs in. Then the response is 401 with `code: "INVALID_CREDENTIALS"`; the UI shows "Wrong login or password" / "Невірний логін або пароль". Who may log in and which routes need which role do not change.
- AC-20. Given invoice recognition finds that the line sum $120.00 differs from the invoice subtotal $125.00. When the warning is shown. Then the API returns the warning as a `code` with `params` (not as a ready sentence); English shows "Line total $120.00 does not match the invoice subtotal $125.00. A screenshot may be missing" and Ukrainian the current Ukrainian text with the same numbers. The tax/order-discount and the undistributed-delivery warnings work the same way.
- AC-21. Given the API source code. When the check runs (a unit test in CI). Then no message or warning the API returns contains Cyrillic; the only Cyrillic left in `apps/api/src` outside tests is in an explicit allow-list: Gemini prompts (and the model context they include), Telegram alert text, the scrub replacement, the Torgsoft import's parsing patterns, and the seeded owner name. The system note texts (AC-22) live in `packages/shared`, outside both `apps/api/src` and `apps/web/src`. Comments count: Cyrillic examples in comments are rewritten in English.

### System notes
- AC-22. Given the system note texts, kept in one module in `packages/shared` (used by both API and web) and stored in the DB exactly as today (Ukrainian), so the reports, MCP and AI tools see the same `note` values: "Інвентаризація" (stock correction from a product card without a typed note), "Ревізія №N" (stocktake), "Імпорт залишків з Торгсофт" (Torgsoft import), and the write-off reasons "Брак / пошкодження", "Закінчився термін придатності", "Тестер", "Втрата / нестача", "Подарунок клієнту", "Інше". When movement history is shown in English. Then, for a movement of any type, a note exactly equal to a system text is translated ("Stock correction", "Stocktake #5", "Torgsoft stock import", "Damaged", "Expired", "Tester", "Lost / shortage", "Gift to a customer", "Other"). For a WRITE_OFF movement only, a note that starts with a reason followed by exactly ": " is shown with the reason translated and the rest kept: "Тестер: для вітрини" shows as "Tester: для вітрини"; "Тестерний набір" (no ": ") and a receipt note "Інше: акція" (not a write-off) are shown as typed. Any other note is shown exactly as typed ("розбитий флакон"). In Ukrainian all notes show as stored. A typed note that happens to equal a system text is shown as that system note.
- AC-23. Given the English UI. When a seller writes off a product with the reason "Tester" and the note "for the shop window". Then the stored note is "Тестер: for the shop window" (the reason is stored as its system text, the typed part as typed); the reason list in the form shows the reasons in the UI language. The movement type label follows the same terms: ADJUSTMENT is "Stock correction" / "Інвентаризація".
- AC-24. Given invoice recognition with rate 41.25 and delivery $12.00 fills a receipt draft. When the draft note is filled in. Then the web builds the note in the UI language at that moment from the rate and delivery the API returns (the API returns no ready note text): "Recognised: rate 41.25, delivery $12.00" in English, "Розпізнано: курс 41,25, доставка $12.00" in Ukrainian. After that the note is ordinary text the owner can edit, and it is not translated later.

### AI answers
- AC-25. Given the UI is in English. When the owner asks "How much did we sell yesterday?" on the Questions tab, or asks to explain the order list. Then the request carries the language "en" and the model is told to answer in English; in Ukrainian the request carries "uk" and the model is told to answer in Ukrainian. A request with no language is answered in English; a request with any other value ("de") is rejected with 400 and a `code`. The conversation-history text the web sends to the model and the tab names the model mentions («Продажі» / "Sales", «Склад» / "Stock") follow the same language.

### Guards
- AC-26. Given the English and Ukrainian dictionaries. When `npm run typecheck` and `npm test` run. Then a key that exists in one dictionary and not in the other fails the build, and a call with a key that does not exist fails typecheck.
- AC-27. Given the web source code. When the check runs (a unit test in CI). Then no file in `apps/web/src` contains Cyrillic, comments included, except: the dictionaries and the language names («УКР») in `apps/web/src/i18n/`; test files (`*.test.ts`, `*.test.tsx`) and `apps/web/src/test/`; the scrub replacement. The system note texts (AC-22) come from the shared module, not from web files.
- AC-28. Given the e2e suite. When it runs. Then the existing scenarios pass in English, and one scenario switches to «УКР» on the login page, logs in, sees the till heading "Каса", reloads and still sees "Каса".

## Non-functional requirements
- Switching the language does not reload the page and does not lose unsaved form input or the cart.
- The till stays as fast as now: both dictionaries ship in the main bundle (they are small); no request is made to load a language.
- Rights do not change: sellers and the owner both can switch the language; cost fields are still stripped for sellers.
- Unit tests render in English by default; a test can render in Ukrainian when it checks a Ukrainian text.

## Open questions
- None.

## Handoff
28 criteria (AC-1..AC-28), no open questions. Path: easy, but `/design` is planned: the library choice gets an ADR; the error and warning `code` contract, the system-note display and the AI language field go into `contracts.md`.
