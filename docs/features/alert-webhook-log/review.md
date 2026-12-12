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

## Ітерація 2 (2026-12-12, 560bb0a)
| Критерій | Код | Тест | Статус |
|---|---|---|---|
| AC-1 | apps/api/src/error-tracking/alerts.controller.ts:35-36 | apps/api/src/error-tracking/alerts.controller.test.ts:127 | ок |
| AC-2 | apps/api/src/error-tracking/telegram-alerts.ts:49-50 | apps/api/src/error-tracking/telegram-alerts.test.ts:99 | ок |
| AC-3 | apps/api/src/error-tracking/alerts.controller.ts:31-33 | apps/api/src/error-tracking/alerts.controller.test.ts:187 | ок |
| Невдачі й «Telegram alerts are off» без змін | apps/api/src/error-tracking/telegram-alerts.ts:52,55; apps/api/src/error-tracking/alerts.controller.ts:40 | apps/api/src/error-tracking/telegram-alerts.test.ts:112,123,135,145; apps/api/src/error-tracking/alerts.controller.test.ts:201 | ок |
| Через `ALERTS_LOG`, англійською | apps/api/src/error-tracking/alerts.controller.ts:23,32,36 | apps/api/src/error-tracking/alerts.controller.test.ts:41,196 | ок |

Чек-ліст T-02: у рядку «not set» немає переданого значення (тест :197), рядка «wrong secret» немає (:198); статус 404 і відсутність виклику Telegram перевірено (:193-194); маршрут, `@Public()` і `@SkipCsrf()` не змінилися (alerts.controller.ts:26-28). Порожній секрет перевіряється до `sameSecret`, тож поведінка відповіді для порожнього секрету та сама, що й раніше (AC-21, тест :178, зелений). T-01 і T-02 позначено `[x]`; окремі коміти коду: 49271f8 (T-01), 560bb0a (T-02).

## Попередні зауваження
- [1.1] fixed: окрема гілка для `config.secret === ''` з рядком «Alert rejected: ERROR_ALERT_SECRET is not set» (apps/api/src/error-tracking/alerts.controller.ts:31-33), тест apps/api/src/error-tracking/alerts.controller.test.ts:187 перевіряє один рядок, відсутність переданого значення й «wrong secret».

## Нові зауваження
—

## Перевірки
npm run typecheck: ok · npm test: 2257 passed (1409 + 15 + 833) · npm run test:int -w api: 220 passed

## Вердикт: approve
