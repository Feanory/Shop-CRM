# Рев'ю: Збір помилок у GlitchTip

<!-- reviewer дописує нову ітерацію знизу; попередні не змінюються -->

## Ітерація 1 (2026-12-07, 0068891)
| Критерій | Код | Тест | Статус |
|---|---|---|---|
| AC-1 | apps/api/src/error-tracking/report-exceptions.filter.ts:59, apps/api/src/error-tracking/error-reporter.ts:135 | apps/api/src/error-tracking/report-exceptions.filter.http.test.ts:48, apps/api/src/error-tracking/report-exceptions.filter.test.ts:64, apps/api/src/error-tracking/error-reporter.test.ts:77 | ок (див. зауваження 2) |
| AC-2 | apps/api/src/error-tracking/report-exceptions.filter.ts:36 | apps/api/src/error-tracking/report-exceptions.filter.test.ts:96, apps/api/src/error-tracking/report-exceptions.filter.http.test.ts:60 | ок |
| AC-3 | apps/api/src/sales/sales.service.ts:138, apps/api/src/sales/sale-returns.service.ts:221 | apps/api/src/error-tracking/error-tracking.int.test.ts:32, apps/api/src/sales/sales.service.test.ts:181, apps/api/src/sales/sale-returns.service.test.ts:90 | ок |
| AC-3a | apps/api/src/error-tracking/error-reporter.ts:115 | apps/api/src/error-tracking/error-reporter.test.ts:196, apps/api/src/sales/sale-returns.service.test.ts:105 | ок |
| AC-4 | apps/api/src/sales/fiscal.service.ts:35 (SKIPPED не кидає, warn лише в catch) | apps/api/src/sales/sales.service.test.ts:193, apps/api/src/error-tracking/error-tracking.int.test.ts:55, apps/api/src/sales/sale-returns.service.test.ts:113 | ок |
| AC-5 | apps/api/src/report-questions/model-fallback.ts:17 (GeminiError стає полем `error`, до фільтра не доходить; у сервісі питань звітувальника немає) | apps/api/src/report-questions/report-questions.service.test.ts:328 | ок |
| AC-6 | apps/api/src/report-questions/ai-tools.ts:71 | apps/api/src/report-questions/ai-tools.test.ts:102, :114 | ок |
| AC-7 | apps/api/src/error-tracking/process-handlers.ts:22, apps/api/src/main.ts:11 | apps/api/src/error-tracking/process-handlers.test.ts:40, :71, :82, :103 | ок |
| AC-7a | apps/api/src/error-tracking/report-exceptions.filter.ts:17, apps/api/src/error-tracking/envelope.controller.ts:64 | apps/api/src/error-tracking/report-exceptions.filter.test.ts:109, :122, :134 | ок |
| AC-8 | apps/web/src/App.tsx:112, apps/web/src/components/ErrorFallback.tsx:9 | apps/web/src/App.test.tsx:364, :375, :385, :396, apps/web/src/components/ErrorFallback.test.tsx:8 | ок |
| AC-8a | apps/web/src/App.tsx:186 | apps/web/src/App.test.tsx:417, :433 | ок |
| AC-9 | apps/web/src/errors/errorTracking.ts:8, :38 | apps/web/src/errors/errorTracking.test.ts:51, :57 | ок |
| AC-10 | apps/web/src/errors/errorTracking.ts:18, apps/web/src/api/request.ts:33, :44 | apps/web/src/errors/errorTracking.test.ts:63, :68, apps/web/src/api/request.test.ts:109, :130 | ок |
| AC-11 | apps/web/src/errors/errorTracking.ts:17, apps/api/src/error-tracking/envelope.controller.ts:32 | apps/web/src/errors/errorTracking.test.ts:72, apps/api/src/auth/access-matrix.test.ts:141 | ок |
| AC-12 | apps/api/src/error-tracking/envelope.controller.ts:53, apps/api/src/error-tracking/envelope-intake.ts:104 | apps/api/src/error-tracking/envelope.controller.test.ts:78, apps/api/src/error-tracking/envelope-intake.test.ts:41, e2e/error-tracking.spec.ts:23 | ок |
| AC-13 | apps/api/src/error-tracking/envelope.controller.ts:17, apps/api/src/main.ts:13 | apps/api/src/error-tracking/envelope.controller.test.ts:146, :155, :172, e2e/error-tracking.spec.ts:34 | ок |
| AC-14 | apps/api/src/error-tracking/rate-limit.ts:11, apps/api/src/error-tracking/envelope.controller.ts:44 | apps/api/src/error-tracking/rate-limit.test.ts:15–55, apps/api/src/error-tracking/envelope.controller.test.ts:208, :220, :233 | ок |
| AC-15 | apps/api/src/error-tracking/envelope-intake.ts:80 | apps/api/src/error-tracking/envelope.controller.test.ts:180, :189, e2e/error-tracking.spec.ts:40 | ок |
| AC-15a | apps/api/src/error-tracking/envelope.controller.ts:47, :64 | apps/api/src/error-tracking/envelope.controller.test.ts:107, :117, :126 | ок |
| AC-16 | apps/api/src/error-tracking/scrub.ts:7, apps/api/src/error-tracking/prisma-message.ts:8, apps/web/src/utils/scrub.ts:10 | apps/api/src/error-tracking/scrub.test.ts:5–23, apps/api/src/error-tracking/error-reporter.test.ts:107, :119, apps/web/src/utils/scrub.test.ts:5–21, apps/web/src/errors/errorTracking.test.ts:78, :90 | ок |
| AC-17 | apps/api/src/error-tracking/error-reporter.ts:135 (подія будується лише з винятку й контексту) | apps/api/src/error-tracking/error-reporter.test.ts:268 | ок |
| AC-18 | apps/api/src/error-tracking/report-exceptions.filter.ts:22, apps/api/src/error-tracking/error-reporter.ts:72, :163 | apps/api/src/error-tracking/report-exceptions.filter.test.ts:152, :171, :180, apps/api/src/error-tracking/error-reporter.test.ts:226–258 | ок |
| AC-19 | apps/api/src/error-tracking/envelope-intake.ts:62, apps/web/src/errors/errorTracking.ts:37, :53 | apps/api/src/error-tracking/envelope-intake.test.ts:84–167, apps/web/src/errors/errorTracking.test.ts:36, :40, :131, apps/web/src/App.test.tsx:445–464 | ок |
| AC-20 | apps/api/src/error-tracking/alerts.controller.ts:30, apps/api/src/error-tracking/telegram-alerts.ts:12, :37, docker-compose.prod.yml:41 | apps/api/src/error-tracking/alerts.controller.test.ts:67–105, apps/api/src/error-tracking/telegram-alerts.test.ts:16, :81 | ок (доставку GlitchTip → crm-api у мережі `crm-errors` ще не перевірено, tasks.md T-09) |
| AC-21 | apps/api/src/error-tracking/alerts.controller.ts:12, :31 | apps/api/src/error-tracking/alerts.controller.test.ts:118–164, e2e/error-tracking.spec.ts:48 | ок |
| AC-22 | apps/api/src/error-tracking/telegram-alerts.ts:49 | apps/api/src/error-tracking/alerts.controller.test.ts:185, :198, :211, apps/api/src/error-tracking/telegram-alerts.test.ts:105–138 | ок |
| AC-23 | apps/api/src/error-tracking/alerts.controller.ts:34, apps/api/src/error-tracking/alerts-config.ts:26 | apps/api/src/error-tracking/alerts.controller.test.ts:173, apps/api/src/error-tracking/alerts-config.test.ts:33–53 | ок |
| AC-24 | apps/api/src/error-tracking/error-tracking-config.ts:47, apps/api/src/error-tracking/error-reporter.ts:174 | apps/api/src/error-tracking/error-tracking-config.test.ts:14–67, apps/api/src/error-tracking/error-reporter.test.ts:389, apps/api/src/error-tracking/envelope.controller.test.ts:137 | ок |
| AC-25 | apps/api/src/error-tracking/error-reporter.ts:103, :173 | apps/api/src/error-tracking/error-reporter.test.ts:290, :300, :315, :325 | ок |

Правила CLAUDE.md: склад і `StockMovement` не змінювались; фіскалізація лишається після коміту, `warn` не кидає й не чекає (sales.service.ts:138, sale-returns.service.ts:221); AI нічого не пише; нові маршрути `@Public()` перевірені в access-matrix.test.ts:140; `@SkipCsrf()` діє лише там, де стоїть (csrf.guard.test.ts:66–83); веб: стрілкові функції, Mantine, без класів (межі з `react-error-boundary`). Задачі T-01…T-09 позначені `[x]`, кожна має окремий коміт.

## Попередні зауваження
—

## Нові зауваження
1. [minor] apps/api/src/auth/auth.decorators.ts:28: у T-05 (0905872) випадково змінено форматування рядка, не пов'язаного з фічею: `export const SellerForbids =(options` замість `= (options`. Fix: повернути пробіл після `=`.
   - Виправлено: пробіл повернуто, рядок збігається з `main`.
2. [minor] apps/api/src/error-tracking/error-tracking.int.test.ts: Definition of done у T-03 вимагає integration-тест, де `500` від справжнього маршруту дає подію з `route` `POST /api/sales`. Такого тесту немає. AC-1 покриває лише HTTP-тест через Nest із тестовим контролером (report-exceptions.filter.http.test.ts:48), тому сам критерій перевірено, а T-03 позначено виконаним без цього пункту DoD. Fix: додати int-тест із підміненим збоєм Prisma на справжньому `SalesController` або чесно звузити DoD у tasks.md.
   - Won't fix (власник, 2026-12-07): AC-1 перевірено HTTP-тестом через Nest і наживо в T-09 (500 від `GET /api/receipts/:id` дійшла в GlitchTip з тегом `route`).
3. [minor] docker-compose.prod.yml:43, :69: мережа `crm-errors` має `external: true`. Якщо її немає на сервері, деплой падає повністю, навіть із порожнім `ERROR_TRACKING_DSN`, тож відкат через ADR 0006 («Clear `ERROR_TRACKING_DSN`… the CRM works as before») працює, лише поки мережа існує. Крім того, T-09 лишає неперевіреною доставку вебхука GlitchTip → `crm-api`. Fix: перед мержем переконатися, що на проді виконано `docker network create crm-errors`, а після деплою — «Send test notification»; у розділі Rolling back ADR згадати, що мережа потрібна, поки вона є в compose.
   - Мережу `crm-errors` створено на сервері 2026-12-07; GlitchTip у ній з alias `glitchtip`. У розділ Rolling back ADR 0006 додано, що мережа потрібна, поки вона є в compose. «Send test notification» після деплою — у чек-листі PR.

## Перевірки
npm run typecheck: ok · npm test: 1821 passed (92 + 2 + 103 файли; 1151 + 15 + 655 тестів) · npm run test:int -w api: 166 passed (14 файлів) · npm run test:e2e: не запускався в цьому рев'ю

## Вердикт: approve
