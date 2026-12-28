# Design system

> Written against commit **`2940f85`**. Check `apps/web/src/theme.ts` and
> `apps/web/src/components/` for changes since then.

The web app has no design system of its own: it is **Mantine 9** with a small theme and a set of
presentational components. Layer rules are in [architecture-map.md](architecture-map.md) and
code style in [CLAUDE.md](../CLAUDE.md).

## Rules

1. **Build from Mantine components and style props** (`p`, `c`, `fw`, `w={{ base, sm }}`,
   `hiddenFrom`, `Group` / `Stack` / `SimpleGrid`). No custom CSS files and no CSS modules.
   Inline `style` only for the few things no prop covers (e.g. `cursor: 'pointer'` on
   clickable rows, `whiteSpace: 'nowrap'`).
2. **Feedback goes through `utils/notify.ts`**: `notifySuccess(message)` (green "Done") and
   `notifyError(error)` (red "Error", text from `errorMessage` in the current language), `notifyWarning(message)`
   (yellow "Warning", 15 s, for things worth checking that are not errors). No inline success/error
   banners. Confirmation dialogs use `confirmAction` from `utils/confirm.tsx`
   (`danger: true` for destructive actions).
3. **Reuse before you add.** Check the inventory below first. Add a new component only when no
   existing one fits; extend an existing one with an optional prop when the change is small.
4. Change look-and-feel app-wide in `theme.ts` (component `defaultProps`), not per call site.
5. Components are presentational: data in via props, events out via callbacks, no API calls.
   Code and comments are English.
   UI text comes from the dictionaries in `src/i18n/` (English by default, Ukrainian by choice):
   `useTranslation()` for texts, `useFormat()` for money, dates, percents and plurals. State keeps
   codes and keys, not translated strings, so a shown text follows a language switch. Product,
   supplier and user names are data: pass them as interpolation values, never through `<Trans>`.
6. Icons come from `@tabler/icons-react` (nav icons at `size={20}`, tab icons at `size={18}`).
   Charts use `@mantine/charts`.

## Theme tokens (`apps/web/src/theme.ts`)

Everything not listed here is Mantine's default (fonts, spacing scale, radius scale, breakpoints,
color palettes).

| Token | Value | Why |
|---|---|---|
| `primaryColor` | `berry` (shade 7, `#86356a`) | Brand color for buttons, active nav, links |
| `sage` | `#3e7055` | Cash payment button |
| `fontFamily` | Onest | All text; good Cyrillic, bundled via `@fontsource-variable` |
| `DISPLAY_FONT` | Unbounded | Store name and the till total only |
| `PAGE_BACKGROUND` | `#f4f5f7` | Page behind white panels; panels have a border, no shadow |
| `COMPACT_TABS` | - | `styles` for `Tabs` on small screens: no icons, tighter padding |
| `Table` defaults | `fz: 'md'`, `verticalSpacing: 'sm'` | Tables are the main working area; slightly larger text than Mantine's `sm` |
| `Badge` defaults | `size: 'lg'` | Status badges readable at the till |
| `Modal` defaults | `centered: true`, `radius: 'md'` | Consistent dialogs |
| `InputWrapper` defaults | `inputWrapperOrder: ['label', 'input', 'description', 'error']` | Hints sit under the input, so inputs in one form row stay aligned |

### Small screens

Below `md` (992px) `useIsCompact()` is true: the menu hides behind a burger and tables render as
`CompactList` (title, details, value on the right). A new table needs both layouts; nothing important
may sit behind sideways scrolling. Buttons used by thumb are 44px, input text is 16px (iPhones zoom
into smaller text).

Status colors are not tokens; they come from the helpers in `utils/` (`receiptStatus.ts`,
`stocktakeStatus.ts`, `movementType.ts`; `fiscalStatus.ts` gives labels only). The label helpers take the
`language`. Reuse those instead of picking colors or labels inline. Providers (`MantineProvider`,
`LocalizedModalsProvider`, `Notifications`) are set up once in `main.tsx`.

## Component inventory (`apps/web/src/components/`)

| Component | Purpose | Key props |
|---|---|---|
| `AppNav` | Side menu, one link per page | `items`, `activeId`, `onChange` |
| `BarcodeForm` | Barcode input; a USB scanner types the code and presses Enter | `onScan`, `ref` (refocus after payment) |
| `CartTable` | POS cart lines with quantity buttons, unit prices and line discounts | `cart`, `surchargePercent`, `onChangeQuantity`, `onChangePrice`, `onChangeDiscount` |
| `ChannelBar` | Instagram / Horoshop switch of the receipt with the Horoshop surcharge; explains why Horoshop is blocked | `channel`, `onChannelChange`, `surchargeStatus`, `surchargePercent`, `onSaveSurcharge`, `onRetry`, `disabled` |
| `CompactList` | Table rows as a list for small screens | `items` |
| `CheckoutBar` | Customer phone, receipt discount, total and payment buttons | `phone`, `onPhoneChange`, `subtotal`, `discount`, `onDiscountChange`, `disabled`, `paying`, `onPay` |
| `ChangePasswordForm` | Change own password: current, new (8+ chars) and repeat | `onSubmit` |
| `DiscountInput` | Discount value with a percent / hryvnias switch | `discount`, `onChange`, `error?`, `label?` |
| `ErrorFallback` | Shown instead of a screen that crashed while rendering | `actionLabel`, `onAction` |
| `LanguageSwitch` | EN / Ukrainian toggle in the header and on the login page; the choice is stored in `localStorage` by `useLanguage()` | `value`, `onChange` |
| `LineDiscountButton` | Per-line discount button opening a popover with `DiscountInput` | `line`, `surchargePercent`, `onChange` |
| `LinePriceButton` | Unit price of a line; opens a popover where another price is typed | `line`, `surchargePercent`, `onChange` |
| `LocalizedModalsProvider` | Mantine `ModalsProvider` whose default button labels follow the language | `children` |
| `LoginForm` | Login and password fields; clears the password when `onSubmit` resolves `false` | `onSubmit` |
| `LowStockList` | List of products running out | `items` |
| `MovementsTable` | Stock ledger: date, operation, signed quantity, cost, comment | `movements`, `withProduct?`, `maxHeight?` |
| `OrderListTable` | Order list for the supplier with a copy button; the total comes from the API | `list`, `onCopy` |
| `PeriodPicker` | Report period switch (today, 7/30/90 days, this month) | `value`, `onChange` |
| `ProductCard` | One product: key numbers, edit form, stock operations, history | `product`, `movements`, `movementsLoading`, `brands`, `categories`, `onSave`, `onStockOperation`, `onArchiveToggle` |
| `PendingInvoiceLines` | Recognized invoice lines waiting for a product: badge "Check" / "Not found", confirm, one search Select per row (candidates, then search results), create, remove | `lines`, `searchKey`, `search`, `onSearchChange(key, text)`, `searchResults`, `searchLoading?`, `onConfirm`, `onCreateProduct`, `onRemove` |
| `ProductFilters` | Search, brand/category dropdowns, stock/status switches | `values`, `options`, `onChange` |
| `ProductForm` | Create/edit product form | `onSubmit`, `initialValues?`, `submitLabel?`, `resetOnSuccess?`, `brands?`, `categories?` |
| `ProductPicker` | Find a product by name or article when there is no barcode | `search`, `onSearchChange`, `results`, `loading?`, `onPick`, `hideStock?` |
| `ProductsTable` | Product list with sortable columns; row opens the card | `products`, `sort`, `onSortChange`, `onOpen` |
| `QuestionForm` | Question box with ready-made questions; Enter asks, Shift+Enter adds a line | `text`, `busy`, `onTextChange`, `onAsk`, `onReady`, `onReset` |
| `QuestionTurns` | The conversation with the AI, oldest first; text is shown as plain characters | `items`, `onCopy` |
| `ReceiptEditor` | One goods receipt: supplier, invoice number, adding products, lines, recognized lines and the rounding difference | `draft`, `onChange`, `suppliers`, `readOnly?`, `onScan`, `search`, `onSearchChange`, `searchResults`, `searchLoading?`, `onNewProduct`, `onRecognize?`, `onConfirmPending?`, `onCreatePendingProduct?`, `onRemovePending?`, `pendingSearchKey?`, `pendingSearch?`, `onPendingSearchChange?`, `pendingSearchResults?`, `pendingSearchLoading?` |
| `ReceiptLinesTable` | Receipt lines: quantity, cost, optional new retail price; badge for lines matched from memory | `lines`, `readOnly?`, `onChangeLine`, `onRemoveLine` |
| `RecognizeInvoiceModal` | Invoice recognition form: supplier, rate, delivery in $, up to 10 images or one PDF | `opened`, `suppliers`, `defaultSupplierId`, `busy`, `onSubmit`, `onClose` |
| `ReceiptsTable` | Receipts list, newest first | `receipts`, `onOpen` |
| `ReportTable` | Generic report table with optional totals row | `rows`, `columns`, `rowKey`, `emptyText`, `maxHeight?` |
| `ReturnForm` | Return of some or all items of a sale | `sale`, `onSubmit` |
| `SaleCard` | One sale with its items and the returns made against it | `sale`, `onReturn`, `onChannelChange`, `savingChannel` |
| `SalesByChannelTable` | Sales channels compared: receipts, average receipt, discounts, surcharge, returns, revenue, profit for the owner | `rows`, `showCost` |
| `SalesByDayChart` | Revenue and gross profit per day (bar chart) | `days` |
| `SalesSummary` | Key sales numbers of a period as stat cards | `summary`, `averageMarkup` |
| `SalesTable` | Sales of one day; row opens the sale | `sales`, `onOpen` |
| `SurchargeButton` | Shows the Horoshop surcharge; opens a form that changes it for everyone | `percent`, `onSave`, `disabled` |
| `StockOperationForm` | One form for receipt, write-off and stock count of a product | `operation`, `product`, `onSubmit` |
| `StocktakeCountPanel` | Stocktake step 1: scan or type counted amounts | `items`, `lastCounted`, `onScan`, `search`, `onSearchChange`, `searchResults`, `searchLoading?`, `onPick`, `onSetCount`, `onRemoveLine` |
| `StocktakeCountTable` | Blind count lines (expected stock hidden), paged with "Show more" | `items`, `onSetCount`, `onRemoveLine`, `emptyText` |
| `StocktakePostDialog` | Confirms posting; asks what to do with uncounted lines | `opened`, `uncountedLines`, `busy?`, `onClose`, `onPost` |
| `StocktakeReviewTable` | Stocktake step 2: expected vs. counted for lines that need attention | `items` |
| `StocktakeStartForm` | Choose a scope and start a stocktake | `brands`, `categories`, `onSubmit`, `busy?` |
| `StocktakeSummary` | Stocktake totals: missing, extra, uncounted | `items` |
| `StocktakesTable` | Stocktakes list, newest first | `stocktakes`, `onOpen` |
| `SupplierForm` | Create/edit supplier form | `onSubmit`, `initialValues?`, `submitLabel?` |
| `SuppliersTable` | Supplier list; row opens edit | `suppliers`, `onOpen` |
| `TablePager` | "Showing 51–100 of 1050", page buttons, rows-per-page | `page`, `pageSize`, `total`, `onPageChange`, `onPageSizeChange` |
| `TopProductsList` | Best-selling products of a period | `products` |
| `UserForm` | Create/edit user form (name, login and password only when creating, role switch) | `mode`, `initialValues?`, `isSelf?`, `onSubmit` |
| `UserPasswordForm` | Set a new password for a user | `onSubmit` |
| `UsersTable` | User list with a per-row actions menu; own row cannot be disabled, deleted or get a new password | `users`, `currentUserId`, `onEdit`, `onSetPassword`, `onToggleActive`, `onDelete` |
| `UserMenu` | Header menu with the current user's name: change own password, log out | `name`, `onChangePassword`, `onLogout` |

### Reusable patterns

- **Lists:** a `*Table` component + `TablePager` for server-paged data; `ReportTable` for any
  read-only report with columns and totals.
- **Forms:** `@mantine/form` inside a `*Form` component; `onSubmit` returns `Promise<boolean>`
  so the form can reset or stay open; parsing lives in `utils/*Form.ts`.
- **Product lookup:** `BarcodeForm` (scanner) at the POS; `BarcodeForm` plus `ProductPicker`
  (by name) in receipts and stocktakes.
- **Money and dates:** format through `useFormat()` (it binds `utils/money.ts`, `date.ts`, `markup.ts`,
  `discount.ts` and `orderList.ts` to the current language); never format inline.
