# Задачі: Лог вебхука сповіщень про помилки

### [x] T-01 Log rejected alert requests and delivered alerts
Залежить від: — · Закриває: AC-1, AC-2
Файли: apps/api/src/error-tracking/alerts.controller.ts, apps/api/src/error-tracking/telegram-alerts.ts і їхні тести
Контекст (скопійовано, з джерелом):
- AC-1. Дано: `ERROR_ALERT_SECRET` задано. Коли: на `POST /api/errors/alerts/<інший секрет>` приходить запит. Тоді: відповідь як зараз — 404, у Telegram нічого не йде; у лог API пишеться один рядок «Alert rejected: wrong secret»; у рядку немає ні переданого, ні справжнього секрету.
- AC-2. Дано: секрет правильний, Telegram налаштований, Telegram відповідає 200. Коли: приходить сповіщення. Тоді: у лог пишеться один рядок «Telegram alert delivered»; у рядку немає токена бота й тексту сповіщення.
- Невдачі (HTTP не OK, запит не вдався) і «Telegram alerts are off» логуються як зараз.
- [triage.md] Рядки логу — англійською, як решта логу API; через той самий `ALERTS_LOG`.
Чек-ліст: без секретів, токена й даних сповіщення в лозі · контракт маршруту не змінюється · `@Public()` лишається
Definition of done: `alerts.controller.test.ts` перевіряє рядок для неправильного секрету (і що в ньому немає секрету); `telegram-alerts.test.ts` перевіряє рядок про доставку замість «does not log on success».

### [ ] T-02 (review 1.1) Separate log line when the alert secret is not set
Залежить від: T-01 · Закриває: AC-3
Файли: apps/api/src/error-tracking/alerts.controller.ts і його тест
Контекст (скопійовано, з джерелом):
- [review.md, ітерація 1, зауваження 1] Порожній `ERROR_ALERT_SECRET` теж дає «Alert rejected: wrong secret» і веде пошук не туди.
- AC-3. Дано: `ERROR_ALERT_SECRET` не задано (порожній). Коли: на `POST /api/errors/alerts/<будь-що>` приходить запит. Тоді: відповідь як зараз — 404, у Telegram нічого не йде; у лог пишеться один рядок «Alert rejected: ERROR_ALERT_SECRET is not set», без переданого значення; рядка «wrong secret» немає.
Чек-ліст: без секретів у лозі · контракт маршруту не змінюється
Definition of done: `alerts.controller.test.ts` перевіряє рядок для порожнього секрету; тест AC-1 лишається зеленим.

## Handoff
