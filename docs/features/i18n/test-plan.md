# Test plan: Interface languages

Levels: **unit** (Vitest, pure functions / services with Prisma mock), **web** (Testing Library page/component tests through `src/test/render.tsx`, `TZ=Europe/Kyiv`), **int** (API on real PostgreSQL via Testcontainers, app built by `configureApp`), **e2e** (Playwright, fresh browser context = no saved language).

| AC | Level | Task | Test and edge cases |
|---|---|---|---|
| AC-1 | web, e2e | T-05, T-25 | Fresh render of LoginPage: "Cosmetics store", "Login", "Password", "Sign in"; `document.title`, `html lang="en"`. All e2e specs start in English. |
| AC-2 | web, e2e | T-05, T-25 | Click «УКР» → Ukrainian texts, title, `lang="uk"`, storage `crm.language = uk`; re-render from storage stays Ukrainian; «EN» back. e2e reload keeps Ukrainian. |
| AC-3 | web | T-05, T-13 | PosPage with 2 cart lines and "balm" in search → switch → texts Ukrainian, cart and search unchanged (no remount). |
| AC-4 | web | T-05 | Shell rendered with navbar collapsed (mobile breakpoint mocked via `matchMedia` at 375 px): switch in the header. |
| AC-5 | web | T-05 | Stored `uk`, logout → login form Ukrainian → login → shell Ukrainian. |
| AC-6 | unit | T-03 | Stored "de", "" → `en`, no throw. |
| AC-7 | unit, web | T-03 | Storage `getItem`/`setItem` throw → `en`; switch works in memory; new instance → `en`. |
| AC-8 | unit, web | T-06, T-13, T-16 | 1234.5, -0.12, 0 in both languages; checkout total in uk; return message uses the money format (no "₴"). |
| AC-9 | unit, web | T-06, T-16, T-21 | 2026-12-15T07:05Z → "15/12/2026, 09:05" / "15.12.26, 09:05"; day "15/12" / "15.12"; midnight edge (00:05 Kyiv). |
| AC-10 | unit, web | T-06, T-14 | 100→160 "60.0%" / "60,0 %"; cost 0 → "—"; negative markup "-25.0%". |
| AC-11 | unit, web | T-06, T-22 | 1, 2, 5, 11, 21, 22 days both languages; copied text "— 3 pcs" / "— 3 шт". |
| AC-12 | web | T-14 | Cyrillic product name, category, brand shown as stored in English UI. |
| AC-13 | unit, int, web | T-09, T-10, T-04 | Archived supplier on recognize → 400 coded body; web shows both texts. |
| AC-14 | unit, int, web | T-08, T-04 | Return for sale 999 → 404 with `params.id = 999`; uk "Чек №999 не знайдено". |
| AC-15 | unit, int, web | T-02, T-07, T-04, T-23 | Login "a" → 400 `LOGIN_INVALID` (top-level code, one item); "a" + "123" → two items in order, no top-level code; mixed coded/uncoded items; FILES_INVALID duplicates collapsed; both languages in UsersPage. |
| AC-16 | unit, web | T-02, T-04 | Built-in validation array without codes → English joined by "; " in uk too; ParseIntPipe error unchanged. |
| AC-17 | web | T-04 | `code: "SOMETHING_NEW"` → English `message` in both languages. |
| AC-18 | web | T-04 | `fetch` rejects; 502 with HTML; 503 with HTML; 504 with HTML → NO_CONNECTION text; 502 with a JSON coded body → its code (not NO_CONNECTION). |
| AC-19 | unit, int | T-07 | Wrong password → 401 `INVALID_CREDENTIALS`; guards/roles tests unchanged except messages; login flow int test green. |
| AC-20 | unit, int, web | T-10, T-18 | Each warning code with params (tax only, discount only, both; subtotal mismatch; delivery not distributed); web texts both languages, word-for-word Ukrainian. |
| AC-21 | unit | T-24 | `apps/api/src/no-cyrillic.test.ts` with the contracts allow-list; a planted Cyrillic string in a temp fixture is caught (guard self-test). |
| AC-22 | unit, web | T-01, T-09, T-15 | `parseSystemNote` all examples; API stores today's strings; MovementsTable shows translations in en, stored texts in uk. |
| AC-23 | web | T-15 | English write-off "Tester" + "for the shop window" → sent note "Тестер: for the shop window"; reason list labels in both languages; ADJUSTMENT label. |
| AC-24 | unit, web | T-10 | Note built from rate "41.25"/"41.2"/"41.1234" and delivery "12.00" in both languages; owner edits the note → not retranslated on language switch. |
| AC-25 | unit, web, live | T-11, T-12 | Instruction en/uk lines; missing language → en; "de" → 400 LANGUAGE_INVALID item; explain mode carries language; history marker per language; live check of answer language on the dev stand. |
| AC-26 | unit, typecheck | T-03, T-04 | Flattened keys equal; empty string fails; `errors` typed by `ApiErrorCode`; a wrong key in `t()` fails typecheck (checked by hand once). |
| AC-27 | unit | T-24 | `apps/web/src/no-cyrillic.test.ts` with the allow-list; guard self-test. |
| AC-28 | e2e | T-25 | Existing specs in English; `language.spec.ts`: «УКР» → login → "Каса" → reload → "Каса". |

Coverage: every AC (AC-1..AC-28) is in at least one task and one planned test.
