# UX flow: Owner / seller authorization

## Screens
| Screen | Where | Components |
|---|---|---|
| Login | `src/pages/LoginPage.tsx`; `App.tsx` shows it instead of `AppShell` while there is no `CurrentUser` | new `LoginForm`: `TextInput` "Login" (`autoComplete="username"`), `PasswordInput` "Password" (`autoComplete="current-password"`), `Button type="submit"` "Sign in" with `loading`; above the form an `Alert` with the reason if the session ended (AC-6). In the centre of the screen (`Center`, `Paper`, a `Title` with the store name) |
| Header | `App.tsx`, `AppShell.Header` | on the right a new `UserMenu`: a `Menu` with a name button (`IconUser`) and the items "Change password" (`IconKey`) and "Log out" (`IconLogout`) (AC-1, AC-5) |
| Menu | `App.tsx` | `navItems` is filtered by role: a seller has no "Receipts", "Stocktakes", "Users". A new item "Users" (`IconUsers`) is the last one, owner only (AC-10) |
| Changing your own password | a `Modal` from `UserMenu` | new `ChangePasswordForm`: `PasswordInput` "Current password", "New password" (the description "at least 8 characters"), "Repeat new password" (the client checks that they match); "Save" (AC-29) |
| Users | `src/pages/UsersPage.tsx` | `Button` "Add user"; new `UsersTable` (name, login, a role `Badge`: "Owner" `grape` / "Seller" `gray`, a status `Badge`: "Disabled" `red`, an actions `Menu` per row: "Edit", "New password", "Disable"/"Enable", "Delete"). For your own row "Disable", "Delete", "New password" are disabled (AC-21, AC-28) |
| Add / edit a user | a `Modal` from `UsersPage` | new `UserForm`: `TextInput` "Name", `TextInput` "Login" (only when creating; the description "Latin letters, digits, . _ -"), `PasswordInput` "Password" (only when creating), a role `SegmentedControl` "Seller" / "Owner" (disabled for yourself). The field checks repeat the server's (`utils/userForm.ts`) (AC-22…AC-24a) |
| A user's new password | a `Modal` from `UsersPage` | `UserPasswordForm`: `PasswordInput` "New password", "Save" (AC-26) |
| Deletion | `modals.openConfirmModal` or our own `Modal` | "Delete the user Ivan? This cannot be undone." — "Delete" (`color="red"`) / "Cancel" (AC-27) |
| Products for a seller | `ProductsTable`, `ProductCard`, `ProductForm`, `ProductPicker`, `StockOperationForm`, `MovementsTable` | a new prop `showCost` (`true` by default); for a seller `false`: there is no purchase price column/field and no markup, the form does not send `purchasePrice`, `ProductCard` has no operations "Receive" and "Stock count", only "Write off" (AC-11, AC-12, AC-14) |
| Reports for a seller | `ReportsPage`, `SalesReport`, `SalesSummary`, `SalesByDayChart` | a seller has only the "Sales" tab; `showCost=false` removes the cost/profit/markup columns, the "Average markup" card and the profit series on the chart (AC-15) |
| Suppliers for a seller | `SuppliersPage`, `SuppliersTable` | a seller (`canEdit=false`) has no "Add supplier" button, a row does not open the edit form, there is no archiving / restoring; only viewing the list |
| Sales | `SalesTable`, `SaleCard` | a "Seller" column in the list; in the card header "Seller: Olena" or "—"; in every return "Processed by: Ivan" or "—" (AC-17…AC-20) |

The role comes from the new context `CurrentUserContext` (`src/auth/CurrentUserContext.tsx`, the hook `useCurrentUser()`); pages pass `showCost={user.role === 'OWNER'}` to components, components stay presentational. API modules: new `src/api/auth.ts` (`login`, `logout`, `getMe`, `changeOwnPassword`), `src/api/users.ts` (`getUsers`, `createUser`, `updateUser`, `setUserPassword`, `deleteUser`).

`request.ts`: always sends `X-Requested-With: crm`; on a `401` response to any request except `/auth/login`, `/auth/me` and `/auth/logout` it calls the registered handler `onUnauthorized` (`App` sets it: show the login with the `Alert` "Session expired…"), and then returns a promise that never settles (neither resolve nor reject). So no `catch` in the pages or in `useLoad` fires and shows "Please sign in" on top of the login page, and the `AppShell` with these pages is already unmounted, so the waiting disturbs nobody. For `/auth/login`, `/auth/me` and `/auth/logout` a `401` throws an error as now. Actions without data get `{ ok: true }`, so `request.ts` reads JSON as before.

"Log out": `logout()` is called, and whatever the result is (`200`, or `401` for an already expired session) `App` resets `CurrentUser` and shows the normal login page without an `Alert` and without notifications (AC-5).

## Flow
```mermaid
flowchart TD
  open[Open the CRM] --> me[GET /auth/me]
  me -->|200| shell[AppShell, Till]
  me -->|401| login[LoginPage]
  login -->|'Sign in'| post[POST /auth/login]
  post -->|200| shell
  post -->|401| loginErr[notifyError 'Wrong login or password', the password field is cleared]
  shell -->|any request → 401| expired[LoginPage + Alert 'Session expired, please sign in again']
  expired --> login
  shell -->|'Log out'| logout[POST /auth/logout] --> login
  shell -->|'Change password'| pwd[ChangePasswordForm] -->|200 ok| pwdOk[notifySuccess 'Password changed']
  pwd -->|400| pwdErr[notifyError with the server text]
  shell -->|owner: 'Users'| users[UsersPage]
  users -->|'Add'| uform[UserForm] -->|201| uok[notifySuccess 'User added', the list reloads]
  users -->|'Edit'| uedit[UserForm] -->|200| eok[notifySuccess 'Changes saved']
  users -->|'New password'| upwd[UserPasswordForm] -->|200 ok| pok[notifySuccess 'Password changed']
  users -->|'Disable' / 'Enable'| toggle[PATCH isActive] -->|200| tok[notifySuccess 'User disabled' / 'User enabled']
  users -->|'Delete' + confirmation| del[DELETE] -->|200 ok| dok[notifySuccess 'User deleted']
  uform & uedit & upwd & toggle & del -->|400 / 409| uerr[notifyError with the server text, the form stays open]
```

## States
- Loading: while `GET /auth/me` runs at startup — a full-screen `LoadingOverlay` (the login page does not flash); the user list — a `LoadingOverlay` over the table; form buttons — `loading`.
- Empty: the user list is never empty (there is at least the current owner).
- Error: `notifyError(<server message>)` — "Wrong login or password", "Current password is wrong", "This login is already taken", "This name is already taken", "You cannot deactivate, delete or demote yourself", "The user has sales or returns; deactivate them instead of deleting". An ended session is not a notification but an `Alert` on the login page. `403 "Not enough rights"` is not expected in the interface (everything forbidden is hidden); if it happens — a normal `notifyError`.
- Success: `notifySuccess` — "Password changed", "User added", "Changes saved", "User disabled", "User enabled", "User deleted". There are no notifications after login and logout.
- An unsaved till cart is not kept when the session ends (spec, AC-6).

## Handoff
6 new components (`LoginForm`, `UserMenu`, `ChangePasswordForm`, `UsersTable`, `UserForm`, `UserPasswordForm`), 2 new pages (`LoginPage`, `UsersPage`), the prop `showCost` in 9 existing components, `canEdit` in `SuppliersTable`. Next: /tasks owner-seller-auth.
