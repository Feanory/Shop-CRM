# Triage: Збір помилок у GlitchTip

Дата: 2026-12-07 · Гілка: `feature/error-tracking`

## Задача
Зараз про помилку власник дізнається, лише коли поскаржиться продавець або коли сам прочитає лог по SSH. Лог зникає при кожному деплої, а помилки в браузері продавця не видно взагалі. Необроблені помилки API (NestJS) і вебу (React) мають потрапляти у власний GlitchTip (сумісний із Sentry) на тому ж сервері в Coolify. Браузер надсилає їх в API CRM, а не напряму. Лише помилки, без трасування й запису сесій, без персональних даних. Сповіщення приходять через вебхук.

## Що зачіпає (від scout)
- **API зараз:** немає власного фільтра винятків і обробників `process.on` (`apps/api/src/main.ts:6-15`). Необроблені помилки логує лише стандартний фільтр Nest.
- **Помилки, які вже обробляються навмисно** і не мають рахуватися збоями (рішення в /spec):
  - фіскалізація після коміту: `sales/sales.service.ts:134-141`, `sales/sale-returns.service.ts:207-225`;
  - заглушка PRRO: `sales/fiscal.service.ts:25-40`;
  - Gemini: `report-questions/gemini-client.ts:64-118`;
  - інструменти AI: `report-questions/ai-tools.ts:64-70`.
- **Персональні й секретні дані:**
  - телефон клієнта: `sales/sales.dto.ts:31`, `sales/sale-view.ts:58`;
  - телефон постачальника;
  - тексти питань до AI: `report-questions/report-questions.dto.ts:4-15`;
  - логін і пароль: `auth/auth.controller.ts:35-42`, `:61-63`;
  - cookie `crm_session`, `X-Api-Token`, ключі в env.
- **Веб:**
  - немає error boundary і глобальних обробників (`apps/web/src/main.tsx:12-21`);
  - збірка не має змінних оточення під час виконання;
  - source maps вимкнені (`apps/web/vite.config.ts`);
  - nginx не задає CSP (`apps/web/nginx/default.conf`).
- **Новий маршрут прийому помилок:**
  - глобальні guards: `auth/auth.module.ts:25-27`;
  - CSRF вимагає `X-Requested-With: crm` навіть для `@Public` (`auth/csrf.guard.ts:11-23`);
  - Nest розбирає лише JSON і форми, до 100 КБ, а SDK шле `application/x-sentry-envelope`;
  - браузер іде через nginx з basic auth.
- **Конфігурація:** нові змінні оточення — за зразком `report-questions/gemini-config.ts` і `.env.example`, `docker-compose.prod.yml:24-34`. CI секретів не має (`.github/workflows/ci.yml`).
- **Поза кодом:** GlitchTip встановлює власник у Coolify. Його база має потрапити в бекапи, а вебхук сповіщень налаштовується в самому GlitchTip.

## Шлях: hard
Причина: додає зовнішню інтеграцію (GlitchTip через Sentry SDK) і новий маршрут поза звичайним входом, тобто змінює авторизацію.

## Handoff
Далі: /spec error-tracking. Питання для інтерв'ю:
- які помилки рахувати збоями (5xx, помилки браузера, невдала фіскалізація, збої Gemini);
- чи приймати помилки з екрана входу, де ще немає сесії;
- куди слати сповіщення (Telegram, Discord) і як часто;
- як довго зберігати події;
- чи вантажити source maps.

`docs/architecture-map.md` відстає: після `4ecfb0d` було 22 коміти в `apps/`, а модулів `report-questions/` і `reports/order-list` у мапі немає.
