# UX-flow: Збір помилок у GlitchTip

## Екрани
| Що | Де | Компоненти |
|---|---|---|
| Розділ упав | межа навколо `<main>` у `App.tsx`, ключ — поточний розділ | новий `components/ErrorFallback.tsx`: `Stack`, `Title`, `Text`, `Button` «Відкрити знову» |
| Упало все (оболонка, вхід, завантаження) | коренева межа в `App.tsx` навколо всього вмісту застосунку, під `MantineProvider` | той самий `ErrorFallback` з кнопкою «Оновити сторінку» |

Текст в обох випадках: заголовок «Щось пішло не так», під ним «Ми вже знаємо про це.».

## Потік
```mermaid
flowchart TD
  err[Помилка під час показу] --> where{Де?}
  where -->|у розділі| sect[Межа розділу: ErrorFallback, меню працює]
  sect -->|Відкрити знову| reset[resetErrorBoundary: розділ малюється знову]
  where -->|оболонка, вхід, завантаження| root[Коренева межа: ErrorFallback]
  root -->|Оновити сторінку| reload[window.location.reload]
  sect --> send[captureException з тегом section]
  root --> send
```

## Стани
- **Перемикання розділу в меню** скидає межу, бо змінюється її ключ: розділ, що впав, не «застрягає».
- **Сповіщень немає**: `notifyError` для цих помилок не викликається.
- **Помилки API** (`ApiError`) і далі показуються як зараз, через `notifyError`, і в GlitchTip з браузера не йдуть.

## Handoff
Нових компонентів: 1. Далі: /tasks error-tracking.
