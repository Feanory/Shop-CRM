# UX-flow: Авторизація «власник / продавець»

## Екрани
| Екран | Де | Компоненти |
|---|---|---|
| Вхід | `src/pages/LoginPage.tsx`; `App.tsx` показує її замість `AppShell`, поки немає `CurrentUser` | новий `LoginForm`: `TextInput` «Логін» (`autoComplete="username"`), `PasswordInput` «Пароль» (`autoComplete="current-password"`), `Button type="submit"` «Увійти» з `loading`; над формою `Alert` з причиною, якщо сесія закінчилась (AC-6). По центру екрана (`Center`, `Paper`, `Title` «Магазин косметики») |
| Шапка | `App.tsx`, `AppShell.Header` | праворуч новий `UserMenu`: `Menu` з кнопкою-ім'ям (`IconUser`) і пунктами «Змінити пароль» (`IconKey`) і «Вийти» (`IconLogout`) (AC-1, AC-5) |
| Меню | `App.tsx` | `navItems` фільтрується за роллю: у продавця немає «Прихід», «Ревізія», «Користувачі». Новий пункт «Користувачі» (`IconUsers`) останнім, лише власнику (AC-10) |
| Зміна свого пароля | `Modal` з `UserMenu` | новий `ChangePasswordForm`: `PasswordInput` «Поточний пароль», «Новий пароль» (опис «щонайменше 8 символів»), «Повторіть новий пароль» (перевірка на клієнті, що збігаються); «Зберегти» (AC-29) |
| Користувачі | `src/pages/UsersPage.tsx` | `Button` «Додати користувача»; новий `UsersTable` (ім'я, логін, роль `Badge`: «Власник» `grape` / «Продавець» `gray`, статус `Badge`: «Вимкнений» `red`, дія `Menu` по рядку: «Редагувати», «Новий пароль», «Вимкнути»/«Увімкнути», «Видалити»). Для власного рядка «Вимкнути», «Видалити», «Новий пароль» неактивні (AC-21, AC-28) |
| Додати / редагувати користувача | `Modal` з `UsersPage` | новий `UserForm`: `TextInput` «Ім'я», `TextInput` «Логін» (лише при створенні; опис «латиниця, цифри, . _ -»), `PasswordInput` «Пароль» (лише при створенні), `SegmentedControl` роль «Продавець» / «Власник» (для себе вимкнений). Перевірки полів дублюють сервер (`utils/userForm.ts`) (AC-22…AC-24a) |
| Новий пароль користувача | `Modal` з `UsersPage` | `UserPasswordForm`: `PasswordInput` «Новий пароль», «Зберегти» (AC-26) |
| Видалення | `modals.openConfirmModal` або власний `Modal` | «Видалити користувача Іван? Це не можна скасувати.» — «Видалити» (`color="red"`) / «Скасувати» (AC-27) |
| Товари для продавця | `ProductsTable`, `ProductCard`, `ProductForm`, `ProductPicker`, `StockOperationForm`, `MovementsTable` | новий проп `showCost` (за замовчуванням `true`); продавцю `false`: немає колонки/поля закупівельної ціни і націнки, форма не надсилає `purchasePrice`, у `ProductCard` немає операцій «Прихід» і «Виправити залишок», лише «Списати» (AC-11, AC-12, AC-14) |
| Звіти для продавця | `ReportsPage`, `SalesReport`, `SalesSummary`, `SalesByDayChart` | продавцю лише вкладка «Продажі»; `showCost=false` прибирає колонки собівартості/прибутку/націнки, картку «Середня націнка» і серію прибутку на графіку (AC-15) |
| Постачальники для продавця | `SuppliersPage`, `SuppliersTable` | продавцю (`canEdit=false`) немає кнопки «Додати постачальника», рядок не відкриває форму редагування, немає архівування / відновлення; лише перегляд списку |
| Продажі | `SalesTable`, `SaleCard` | колонка «Продавець» у списку; у шапці картки «Продавець: Олена» або «—»; у кожному поверненні «Провів: Іван» або «—» (AC-17…AC-20) |

Роль береться з нового контексту `CurrentUserContext` (`src/auth/CurrentUserContext.tsx`, хук `useCurrentUser()`); сторінки передають `showCost={user.role === 'OWNER'}` у компоненти, компоненти лишаються презентаційними. API-модулі: новий `src/api/auth.ts` (`login`, `logout`, `getMe`, `changeOwnPassword`), `src/api/users.ts` (`getUsers`, `createUser`, `updateUser`, `setUserPassword`, `deleteUser`).

`request.ts`: завжди шле `X-Requested-With: crm`; на відповідь `401` з будь-якого запиту, окрім `/auth/login`, `/auth/me` і `/auth/logout`, викликає зареєстрований обробник `onUnauthorized` (його ставить `App`: показати вхід з `Alert` «Сесія закінчилась»), а потім повертає проміс, який ніколи не завершується (ні resolve, ні reject). Так жоден `catch` у сторінках чи `useLoad` не спрацьовує і не показує «Потрібен вхід» поверх сторінки входу, а `AppShell` з цими сторінками вже знято, тож очікування нікому не заважає. Для `/auth/login`, `/auth/me` і `/auth/logout` `401` кидає помилку як зараз. Дії без даних отримують `{ ok: true }`, тож `request.ts` читає JSON як і раніше.

«Вийти»: `logout()` викликається, і незалежно від результату (`200` чи `401` для вже простроченої сесії) `App` скидає `CurrentUser` і показує звичайну сторінку входу без `Alert` і без сповіщень (AC-5).

## Потік
```mermaid
flowchart TD
  open[Відкрити CRM] --> me[GET /auth/me]
  me -->|200| shell[AppShell, Каса]
  me -->|401| login[LoginPage]
  login -->|«Увійти»| post[POST /auth/login]
  post -->|200| shell
  post -->|401| loginErr[notifyError «Невірний логін або пароль», поле пароля очищається]
  shell -->|будь-який запит → 401| expired[LoginPage + Alert «Сесія закінчилась, увійдіть знову»]
  expired --> login
  shell -->|«Вийти»| logout[POST /auth/logout] --> login
  shell -->|«Змінити пароль»| pwd[ChangePasswordForm] -->|200 ok| pwdOk[notifySuccess «Пароль змінено»]
  pwd -->|400| pwdErr[notifyError з текстом сервера]
  shell -->|власник: «Користувачі»| users[UsersPage]
  users -->|«Додати»| uform[UserForm] -->|201| uok[notifySuccess «Користувача додано», список оновлюється]
  users -->|«Редагувати»| uedit[UserForm] -->|200| eok[notifySuccess «Зміни збережено»]
  users -->|«Новий пароль»| upwd[UserPasswordForm] -->|200 ok| pok[notifySuccess «Пароль змінено»]
  users -->|«Вимкнути» / «Увімкнути»| toggle[PATCH isActive] -->|200| tok[notifySuccess «Користувача вимкнено» / «Користувача увімкнено»]
  users -->|«Видалити» + підтвердження| del[DELETE] -->|200 ok| dok[notifySuccess «Користувача видалено»]
  uform & uedit & upwd & toggle & del -->|400 / 409| uerr[notifyError з текстом сервера, форма лишається відкритою]
```

## Стани
- Завантаження: поки йде `GET /auth/me` при старті — `LoadingOverlay` на весь екран (без мигання сторінки входу); список користувачів — `LoadingOverlay` над таблицею; кнопки форм — `loading`.
- Порожньо: список користувачів ніколи не порожній (є щонайменше поточний власник).
- Помилка: `notifyError(<message сервера>)` — «Невірний логін або пароль», «Поточний пароль невірний», «Логін уже зайнятий», «Ім'я вже зайняте», «Не можна вимкнути, видалити чи понизити себе», «Користувач має продажі або повернення, вимкніть його замість видалення». Закінчена сесія — не сповіщення, а `Alert` на сторінці входу. `403 «Недостатньо прав»` в інтерфейсі не очікується (усе заборонене приховане); якщо станеться — звичайний `notifyError`.
- Успіх: `notifySuccess` — «Пароль змінено», «Користувача додано», «Зміни збережено», «Користувача вимкнено», «Користувача увімкнено», «Користувача видалено». Після входу і виходу сповіщень немає.
- Незбережений кошик каси при закінченні сесії не зберігається (spec, AC-6).

## Handoff
6 нових компонентів (`LoginForm`, `UserMenu`, `ChangePasswordForm`, `UsersTable`, `UserForm`, `UserPasswordForm`), 2 нові сторінки (`LoginPage`, `UsersPage`), проп `showCost` у 9 наявних компонентах, `canEdit` у `SuppliersTable`. Далі: /tasks owner-seller-auth.
