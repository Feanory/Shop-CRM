# UX-flow: <назва фічі>

## Екрани
| Екран | Де (`src/pages/...`) | Компоненти (з design-system.md) |
|---|---|---|

## Потік
```mermaid
flowchart LR
  start[Екран] -->|дія| next[Екран]
```

## Стани
- Завантаження: ...
- Порожньо: ...
- Помилка: `notifyError("...")`
- Успіх: `notifySuccess("...")`

## Handoff
