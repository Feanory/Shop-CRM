# Рев'ю: Лог вебхука сповіщень про помилки

<!-- reviewer дописує нову ітерацію знизу; попередні не змінюються -->

## Ітерація 1 (2026-12-12, 49271f8)
| Критерій | Код | Тест | Статус |
|---|---|---|---|
| AC-1 | apps/api/src/error-tracking/alerts.controller.ts:32 | apps/api/src/error-tracking/alerts.controller.test.ts:127 | ок |
| AC-2 | apps/api/src/error-tracking/telegram-alerts.ts:49-50 | apps/api/src/error-tracking/telegram-alerts.test.ts:99 | ок |
| Невдачі й «Telegram alerts are off» без змін | apps/api/src/error-tracking/telegram-alerts.ts:52,55; apps/api/src/error-tracking/alerts.controller.ts:36 | apps/api/src/error-tracking/telegram-alerts.test.ts:112,123,135,145 | ок |
| Через `ALERTS_LOG`, англійською | apps/api/src/error-tracking/alerts.controller.ts:23,32 | apps/api/src/error-tracking/alerts.controller.test.ts:41,136 | ок |

Чек-ліст T-01: у рядках немає секрету, токена й тексту (перевіряють тести вище); маршрут, статуси й тіла не змінилися (diff торкається лише виклику `log`); `@Public()` і `@SkipCsrf()` на місці (alerts.controller.ts:26-27). T-01 позначено `[x]`, окремий коміт 49271f8.

## Попередні зауваження
—

## Нові зауваження
1. [minor] apps/api/src/error-tracking/alerts.controller.ts:31-32 Коли `ERROR_ALERT_SECRET` не задано (`config.secret === ''`), кожен запит теж логується як «Alert rejected: wrong secret». Це може спрямувати пошук на адресу вебхука, хоча насправді на сервері не задано змінну оточення; AC-1 описує лише випадок, коли секрет задано, тож це не порушення. Fix: для порожнього секрету писати окремий рядок (наприклад, «Alert rejected: secret is not configured») або свідомо залишити як є.
   - Власник: виправити, задача T-02 (review 1.1).

## Перевірки
npm run typecheck: ok · npm test: 2256 passed (1408 + 15 + 833) · npm run test:int -w api: 220 passed

## Вердикт: approve
