# UX flow: Interface languages

## Screens
| Screen | Where | Components (from design-system.md) |
|---|---|---|
| Login | `src/pages/LoginPage.tsx` | `LanguageSwitch` (new, `SegmentedControl` size `xs`, data from `LANGUAGES`) in the top-right corner of the page, above the card; `LoginForm` texts via `t` |
| Shell header | `src/App.tsx` `Shell` (AppShell header) | `LanguageSwitch` in the header `Group`, left of `UserMenu`; visible on every width, also 375 px with the navbar collapsed (AC-4); the store name is hidden below `sm` to make room, the store icon stays |
| Every page | `src/pages/**`, `src/components/**` | unchanged layout; texts via `useTranslation()`, numbers/dates via `useFormat()` |

`LanguageSwitch` is presentational: props `value: Language`, `onChange(language)`. The state lives in `App` through a `useLanguage()` hook (`src/hooks/useLanguage.ts`): current language from i18next, `changeLanguage` calls `i18n.changeLanguage` and `storeLanguage`.

## Flow
```mermaid
flowchart LR
  open[Open CRM] --> read{Saved language?}
  read -->|"uk"| uk[Ukrainian UI]
  read -->|none / unknown / storage blocked| en[English UI]
  en -->|click УКР| switch[changeLanguage + store]
  uk -->|click EN| switch
  switch --> rerender[Re-render in place: html lang, title, texts, formats]
  rerender -->|reload| read
```

## States
- Loading: none. Dictionaries are in the bundle; the switch acts at once.
- Empty: not applicable.
- Error: storing the language fails (AC-7) → the switch still changes the language for the page; no notification.
- Success: no notification on switching; the change itself is the feedback.
- Existing `notifySuccess` / `notifyError` calls keep their places; their titles ("Done", "Error", "Warning" / "Готово", "Помилка", "Увага") and texts come from the dictionary at the moment they fire.

## e2e (AC-28)
- Existing specs switch to English selectors (default language, fresh browser context).
- New `e2e/language.spec.ts`: login page → click «УКР» → sign in → heading "Каса" → reload → "Каса".

## Handoff
Two places with the switch (login, header), one new presentational component, one hook; no new pages.
