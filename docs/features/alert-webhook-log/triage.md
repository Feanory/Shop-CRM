# Triage: Лог вебхука сповіщень про помилки

Дата: 2026-12-12 · Гілка: `feature/alert-webhook-log`

## Задача
Вебхук `POST /api/errors/alerts/:secret` (GlitchTip → API → Telegram) нічого не пише в лог, коли секрет неправильний або коли сповіщення доставлено. Через це в error-tracking проблеми з адресою вебхука шукали через базу GlitchTip, а не через лог API (ретро error-tracking, «Без змін»). Треба два рядки в лозі: про відхилений запит (без самого секрету) і про доставлене сповіщення.

## Що зачіпає (від scout)
- `apps/api/src/error-tracking/alerts.controller.ts:30-33` — неправильний або порожній секрет: `NotFoundException` без запису в лог.
- `apps/api/src/error-tracking/alerts.controller.ts:38` — виклик `sendTelegramAlert(...)`.
- `apps/api/src/error-tracking/telegram-alerts.ts:2-20` — `sendTelegramAlert` пише в лог лише про невдачу (`:15` HTTP не OK, `:18` запит не вдався).
- `apps/api/src/error-tracking/error-tracking.module.ts:37` — `ALERTS_LOG` обгортає `logger.log`.
- Тести: `alerts.controller.test.ts:118-125` (неправильний секрет → 404, без перевірки логу), `:67-82` (успіх, без перевірки логу); `telegram-alerts.test.ts:99-103` «does not log on success» — зміниться.

## Шлях: fast
Причина: дрібна зміна в 2 файлах коду без зміни контракту: маршрут, статуси й тіла відповідей ті самі, додаються лише рядки логу.

## Handoff
Далі: /implement alert-webhook-log T-01
