# UX flow: <feature name>

## Screens
| Screen | Where (`src/pages/...`) | Components (from design-system.md) |
|---|---|---|

## Flow
```mermaid
flowchart LR
  start[Screen] -->|action| next[Screen]
```

## States
- Loading: ...
- Empty: ...
- Error: `notifyError("...")`
- Success: `notifySuccess("...")`

## Handoff
