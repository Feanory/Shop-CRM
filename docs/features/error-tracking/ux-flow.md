# UX flow: Error tracking in GlitchTip

## Screens
| What | Where | Components |
|---|---|---|
| A section crashed | a boundary around `<main>` in `App.tsx`, the key is the current section | new `components/ErrorFallback.tsx`: `Stack`, `Title`, `Text`, `Button` "Reopen" |
| Everything crashed (shell, login, loading) | the root boundary in `App.tsx` around all app content, under `MantineProvider` | the same `ErrorFallback` with a "Reload page" button |

Text in both cases: the title "Something went wrong", below it "We already know about it.".

## Flow
```mermaid
flowchart TD
  err[Error while rendering] --> where{Where?}
  where -->|in a section| sect[Section boundary: ErrorFallback, the menu works]
  sect -->|Reopen| reset[resetErrorBoundary: the section renders again]
  where -->|shell, login, loading| root[Root boundary: ErrorFallback]
  root -->|Reload page| reload[window.location.reload]
  sect --> send[captureException with the section tag]
  root --> send
```

## States
- **Switching the section in the menu** resets the boundary, because its key changes: a crashed section does not get stuck.
- **No notifications**: `notifyError` is not called for these errors.
- **API errors** (`ApiError`) are still shown as now, through `notifyError`, and do not go from the browser to GlitchTip.

## Handoff
New components: 1. Next: /tasks error-tracking.
