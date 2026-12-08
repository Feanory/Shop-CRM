# План тестів: Збір помилок у GlitchTip

| Критерій | Рівень | Файл тесту | Крайні випадки |
|---|---|---|---|
| AC-1 | unit + integration | `report-exceptions.filter.test.ts`, `error-tracking.int.test.ts` | маршрут з `:id` дає шаблон; помилка Prisma скорочена |
| AC-2 | unit | `report-exceptions.filter.test.ts` | 400, 401, 403, 404, 413, 429; `HttpException` 503 надсилається |
| AC-3 | unit + integration | `sales.service.test.ts`, `sale-returns.service.test.ts`, `error-tracking.int.test.ts` | продаж збережено, статус «помилка» |
| AC-3a | unit | `sales.service.test.ts` | однаковий `fingerprint` у продажу й поверненні |
| AC-4 | unit | `sales.service.test.ts` | SKIPPED |
| AC-5 | unit | `report-questions.service.test.ts` | будь-яка `GeminiError` |
| AC-6 | unit | `ai-tools.test.ts` | аргументів моделі в події немає |
| AC-7 | unit | `process-handlers.test.ts` (у T-03) | лог, `flush`, `exit(1)`; вимкнений збір |
| AC-7a | unit | `report-exceptions.filter.test.ts` | `/api/errors/envelope`, `/api/errors/alerts/x` |
| AC-8 | page | `App.test.tsx`, `ErrorFallback.test.tsx` | «Відкрити знову»; зміна розділу |
| AC-8a | page | `main.test.tsx` або `App.test.tsx` | екран входу; завантаження |
| AC-9 | unit | `errorTracking.test.ts` | відхилений проміс |
| AC-10 | unit | `errorTracking.test.ts`, `request.test.ts` | `ApiError` 500; мережа (`status` 0) |
| AC-11 | unit | `errorTracking.test.ts` | без `setUser` подія йде |
| AC-12 | unit + e2e | `envelope-intake.test.ts`, `e2e/error-tracking.spec.ts` | справжній DSN і адреса підставлені |
| AC-13 | unit + e2e | `envelope.controller.test.ts`, `e2e/error-tracking.spec.ts` | 200 КБ і 200 КБ + 1 байт |
| AC-14 | unit | `rate-limit.test.ts` | 60 / 61; нова хвилина; відхилені не рахуються |
| AC-15 | unit + e2e | `envelope-intake.test.ts`, `e2e/error-tracking.spec.ts` | інший хост; інший проєкт; не envelope |
| AC-15a | unit + e2e | `envelope.controller.test.ts` | GlitchTip вимкнений; не відповідає |
| AC-16 | unit | `scrub.test.ts` (api і web), `error-reporter.test.ts` | три формати телефону; email; штрихкод не чіпається |
| AC-17 | unit | `error-reporter.test.ts` | тіло, рядок запиту, cookie, токени, IP відсутні |
| AC-18 | unit | `error-reporter.test.ts` | користувач; mcp; без входу |
| AC-19 | unit | `errorTracking.test.ts`, `envelope-intake.test.ts` | лише `event`; поля очищено |
| AC-20 | unit | `telegram-alerts.test.ts`, `alerts.controller.test.ts` | одна проблема; 7 проблем → «…і ще 2»; тестове сповіщення |
| AC-21 | unit + e2e | `alerts.controller.test.ts`, `e2e/error-tracking.spec.ts` | інший секрет; секрет не заданий |
| AC-22 | unit | `alerts.controller.test.ts` | Telegram 401, мережа; токена в лозі немає |
| AC-23 | unit | `alerts.controller.test.ts`, `alerts-config.test.ts` | бот не налаштований |
| AC-24 | unit + e2e | `error-tracking-config.test.ts`, `e2e/error-tracking.spec.ts` | один рядок у лог; нічого не надсилається |
| AC-25 | unit | `error-reporter.test.ts` | `report` повертається одразу; GlitchTip не відповідає 5 с |

Рівні: unit (Vitest, підмінені Prisma і `fetch`) · integration (Testcontainers, справжній Postgres) · component/page (Testing Library) · e2e (Playwright, без GlitchTip).
Справжні GlitchTip і Telegram перевіряються лише вручну в T-09.

## Handoff
Усі 29 критеріїв мають тест. Далі: /implement error-tracking T-01..T-08.
