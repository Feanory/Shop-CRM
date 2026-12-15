# Owner / seller authorization

## Problem and audience
The CRM is available from the internet through Tailscale Funnel. Only one shared basic auth login in nginx protects it from strangers, and the API itself checks nothing. Anyone who knows this password or reaches the API past nginx sees purchase prices and profit and can post a receipt or a stocktake. The system also does not know which seller made a sale.

Who: the owner (sees and does everything, manages people) and the sellers (work at the till). One more "user" is the MCP server, through which Claude reads the store data.

## Goals / Out of scope
- Goal: everyone signs in with their own login and password; the API rejects requests without a login; a seller does not see cost and profit and does not make receipts and stocktakes; a sale and a return remember who made them; MCP reads data with a separate token.
- Out of scope:
  - login through Google or other services, two-factor authentication, password recovery by e-mail (the owner resets a password);
  - locking after failed login attempts (basic auth in nginx stays as the first layer);
  - fine-grained rights per action and custom roles: there are exactly two roles;
  - a log of user actions, except the author of a sale and a return;
  - the author in receipts, stocktakes, write-offs and in the movement log;
  - removing basic auth from nginx: it stays as a second layer;
  - changes in MCP tools, except authentication;
  - a discount limit for a seller (up to 100%, as now);
  - a separate Checkbox PRRO cashier for every seller (fiscalization is still a stub);
  - a mark for products without a purchase price (0.00 UAH).

## Terms
- **Owner** (the role `OWNER`) and **seller** (the role `SELLER`).
- **Cost** — the product's purchase price (`purchasePrice`), the cost of a sale, return, receipt or stocktake line (`unitCost`, `shortageCost`, `surplusCost`), the stock value at cost, and everything derived from it: profit and markup.
- **Author** — the user who made a sale or a return.
- **MCP token** — a long secret string from an API environment variable; the MCP server sends it in every request.

## User stories
- As the owner, I sign in with my password and see everything, as now.
- As the owner, I add a seller with a login and a password, disable them when they leave, and reset the password if they forgot it.
- As a seller, I sign in once on the till computer and work for a month without signing in again.
- As a seller, I sell, make returns, add and edit products, write off defects, but do not see purchase prices and profit.
- As the owner, I see in the sale card which seller made the sale.
- As the owner, I ask Claude about sales, and the MCP server still has access to the data.

## Acceptance criteria

### Login, logout, session
- AC-1. Given a user "olena" with the password "kasa2026!" and the role "seller", enabled. When I type "olena" and "kasa2026!" on the login page. Then I get to "Till", and I see the name "Olena" and the "Log out" button in the header.
- AC-2. Given the same user. When I type "olena" and a wrong password, or the login "nobody", which does not exist, or the login of a disabled user with the right password. Then every time I see the same message "Wrong login or password" and stay on the login page.
- AC-3. Given the login "Olena" with a capital letter and a space at the end. When I sign in with the right password. Then the login succeeds, because the login is compared ignoring case and without spaces at the ends. The password is compared exactly.
- AC-4. A session ends after 30 days without any request to the API; every request starts the 30 days again. Given I signed in 60 days ago and use the CRM every day. When I open the CRM. Then I work without signing in again. Given my last request was 31 days ago. Then I see the login page. Given the last request was 29 days ago. Then I work without signing in.
- AC-5. Given I am signed in. When I press "Log out". Then I see the login page, and any API request from the previous session gets 401.
- AC-6. Given I work in the CRM, and my session ended or I was disabled. When I do any action. Then I see the login page with the message "Session expired, please sign in again"; an unsaved till cart may be lost.

### API protection
- AC-7. Given a request without a login (without a session and without the MCP token). When I request any `/api/*`. Then I get 401 "Please sign in", and no data is returned. Exceptions: `GET /api/health` and the login request itself.
- AC-8. Given I am a seller. When I request an action forbidden for a seller (the rights table below), even directly in the API past the interface. Then I get 403 "Not enough rights", and nothing changes.
- AC-9. Given I am a seller. When I get any API response allowed for a seller (products, the movement log, sales, returns, the sales report). Then the JSON has no cost field at all (the fields are absent, not equal to zero or `null`).
- AC-9a. Given I am a seller. When I request the product list sorted by purchase price (`sort=purchasePrice`). Then 403 "Not enough rights".

### Seller rights
The rights table (✓ — allowed, ✗ — 403 in the API and absent in the interface):

| Action | Owner | Seller |
|---|---|---|
| Till: a sale | ✓ | ✓ |
| Sales: the list and the card of any sale, a return of any till sale | ✓ | ✓ |
| Products: view, search | ✓ (with cost) | ✓ (without cost) |
| Products: create and edit, including the retail price and archiving | ✓ | ✓ (without the purchase price) |
| Products: changing the purchase price | ✓ | ✗ |
| Products: write-off | ✓ | ✓ |
| Products: "Stock count" (a quick inventory) | ✓ | ✗ |
| Products: a quick receipt | ✓ | ✗ |
| Products: the movement log | ✓ (with cost) | ✓ (without cost) |
| Receipts (documents), Stocktakes | ✓ | ✗ |
| Suppliers: view | ✓ | ✓ |
| Suppliers: create and edit | ✓ | ✗ |
| Reports: the "Sales" tab | ✓ | ✓ (without cost, profit and markup) |
| Reports: "Discounts", "Stock", "Dead stock", "Stock movements" | ✓ | ✗ |
| Users | ✓ | ✗ |

- AC-10. Given I am a seller. Then in the menu I see "Till", "Sales", "Products", "Suppliers", "Reports" and do not see "Receipts", "Stocktakes", "Users". The owner has all items, including "Users".
- AC-11. Given I am a seller; a cream has the purchase price 120.00 UAH and the retail price 200.00 UAH. When I open the product list and the cream's card. Then I see the retail price 200.00 UAH and see neither the column nor the field of the purchase price, nor the markup.
- AC-12. Given I am a seller. Then the product form has no purchase price field, and the form does not send it to the API. When I create a product "Маска" with the retail price 150.00 UAH. Then the product is created with the purchase price 0.00 UAH; the owner sees it and can set the purchase price. When I change the cream's retail price from 200.00 UAH to 210.00 UAH. Then the retail price is 210.00 UAH, the purchase price stays 120.00 UAH.
- AC-13. Given I am a seller. When I send the API a product create or update with the purchase price field (any value). Then 403 "Not enough rights", the product is neither created nor changed.
- AC-14. Given I am a seller; a cream has stock 5. When I write off 1 pc with the reason "tester". Then the stock is 4, the movement log has a write-off entry; the response has no cost.
- AC-15. Given I am a seller. When I open "Reports". Then I see only the "Sales" tab with all its blocks, as the owner does (revenue, number of receipts, average receipt, returns, the chart by day, the table by day with discounts, the breakdown by brand / category, top products), but without the columns, totals and figures of cost, profit and markup (including "Average markup"). The chart shows only revenue.
- AC-16. Given I am a seller. When I open a sale card or make a sale or a return. Then I see prices, discounts and sums, but not the cost of the lines.

### Author of a sale and a return
- AC-17. Given the seller "Olena" is signed in. When they make sale #201. Then "Seller: Olena" is visible in the card of sale #201 and in the row of the sales list.
- AC-18. Given Olena made sale #201; the seller "Ivan" is signed in. When Ivan returns 1 pc from sale #201. Then "Processed by: Ivan" is visible in the return block of the sale card, and Olena stays the seller of the sale.
- AC-19. Given sales and returns made before this feature, and sales imported from Torgsoft. When I open their cards or the list. Then I see "—" instead of the author; these sales and returns work as before.
- AC-20. Given Olena, who made sale #201, is disabled. When I open the card of sale #201. Then I see "Seller: Olena".

### Users (owner only)
- AC-21. Given I am the owner. When I open "Users". Then I see a list with the name, login, role and status (enabled / disabled).
- AC-22. Given I am the owner. When I add a user "Ivan", login "ivan", password "sklad2026", role "seller". Then I see the message "User added", and Ivan can sign in.
- AC-23. Given I am the owner; the user "ivan" already exists. When I add one more with the login "IVAN". Then the error "This login is already taken", nothing is created.
- AC-23a. Given a user with the name "Olena" already exists. When the owner adds another one with the name "olena" or renames someone to "Olena". Then the error "This name is already taken", nothing is changed. (The name is compared ignoring case and spaces at the ends.)
- AC-24. Field rules: a login is 3–32 characters, only Latin letters, digits, ".", "_" and "-"; a name is 1–50 characters after trimming spaces; a password is at least 8 characters. Given the owner adds a user or someone sets a password. When the password is "kasa123" (7 characters). Then the error "Password must be at least 8 characters". When the login is "оля" (Cyrillic) or "ab". Then the error "Login: 3–32 characters, Latin letters, digits, . _ -". When the name is empty. Then the error "Enter a name". In all cases nothing is changed.
- AC-24a. Given I am the owner; Ivan is a seller. When I change Ivan's name to "Ivan K." and the role to "owner". Then I see "Changes saved"; "Ivan K." is visible in the user list and in the cards of Ivan's sales. The login cannot be changed.
- AC-24b. Given Ivan is an owner and is working in the CRM now. When another owner changes their role to "seller". Then Ivan's very next request runs with a seller's rights (403 for what is forbidden, no cost in responses), without signing in again; the menu updates after a page reload or the next login.
- AC-25. Given Ivan is signed in at the till. When the owner disables Ivan. Then Ivan's next request gets 401, and Ivan cannot sign in again (AC-2). When the owner enables Ivan again. Then Ivan signs in with their old password.
- AC-26. Given Ivan forgot the password. When the owner sets a new password "nova2026!" for Ivan. Then Ivan signs in with the new password, the old one does not work, and the sessions opened with the old password get 401. The reset is available only for other users: the owner changes their own password by AC-29 (with the current password).
- AC-27. Given a user "test" without any sale or return. When the owner deletes them and confirms. Then the user is not in the list, and it is not possible to sign in as them. Given Olena has sales. When the owner tries to delete Olena. Then the error "The user has sales or returns; deactivate them instead of deleting", Olena stays.
- AC-28. Given I am an owner (no matter how many other owners there are). When I try to disable myself, delete myself or change my role to "seller". Then the error "You cannot deactivate, delete or demote yourself", nothing is changed. (So at least one enabled owner always stays in the system: the one who does the action.) Given there is a second owner "Maria". When I disable, delete (by the AC-27 rules) or demote Maria. Then the action is done.
- AC-29. Given I am any user, signed in on two devices. When on the first one I change my password, having typed the current "kasa2026!" and the new "kasa2027!". Then "Password changed"; the session on the first device stays, and the next request on the second one gets 401; from then on I sign in with the new password. When the current password is typed wrong. Then the error "Current password is wrong", the password is not changed. The new password is checked by AC-24.

### First owner
- AC-30. Given there are no users in the database, and the API environment has `OWNER_LOGIN=owner` and an `OWNER_PASSWORD` of 8 characters or more. When the API starts. Then an enabled owner is created with this login, this password and the name «Власник», and they can sign in.
- AC-31. Given there are already users in the database. When the API starts with any `OWNER_LOGIN` / `OWNER_PASSWORD` (including changed ones). Then users do not change, and no new ones are created.
- AC-32. Given there are no users in the database, and `OWNER_LOGIN` or `OWNER_PASSWORD` is not set, the login breaks the AC-24 rules (for example "admin@shop" or "ab"), or the password is shorter than 8 characters. When the API starts. Then the API does not start and writes to the log which variables are needed.
- AC-32a. Given the only owner "owner" forgot the password (or is disabled). When the command that sets a password is run on the server in the API container for the login "owner" with the new password "vidnova2026". Then the password is changed, the user is enabled, all their previous sessions get 401, and they sign in with the new password. When the login does not exist or the password is shorter than 8 characters. Then the command ends with an error and changes nothing.

### MCP
- AC-33. Given the API environment has `MCP_API_TOKEN` (32 characters or more), and the MCP server is started with the same token. When Claude calls `search_products`, `low_stock` or `sales_summary`. Then the tools return data as before, including the cost (MCP reads with the owner's rights).
- AC-34. Given a request with the right MCP token. When it is any request except reading (`GET`), or reading the users section. Then 403 "Not enough rights", nothing is changed or returned.
- AC-35. Given a request with a wrong MCP token, or `MCP_API_TOKEN` is not set in the API. Then 401 "Please sign in", and the MCP tool returns an error with the status 401.
- AC-36. Given `MCP_API_TOKEN` is set, but is shorter than 32 characters. When the API starts. Then the API does not start and writes to the log that the token is too short.

## Non-functional requirements
- Passwords are stored only as a slow salted hash, never as plain text; the hash is never returned by the API and never gets into the logs.
- A session cannot be read from the page's JavaScript (protection from theft through XSS); requests that change data are protected from CSRF. The ADR in `/design` chooses the exact scheme (a cookie session or a token).
- The API checks the rights; hiding things in the interface is only a convenience.
- Basic auth in nginx stays; the new login works inside it.
- The till does not become slower: the session check makes at most one DB call per request, the slow password hashing happens only at login and at a password change.
- The new variables (`OWNER_LOGIN`, `OWNER_PASSWORD`, `MCP_API_TOKEN` and a session secret, if the scheme needs one) are described in `.env.example`, README and `docker-compose.prod.yml`; e2e and integration tests work with test values.

## Open questions
- (no blocking ones)

Decisions made in the interview that differ from the original task:
- A seller can change the **retail price** (and create products); only the purchase price is forbidden.
- A session lives 30 days from the last activity, without locking after failed attempts; a forgotten password of the only owner is reset with a command on the server.
- A seller sees and returns the sales of all users.
- "Stock count" and the quick receipt are owner only (like a stocktake and a receipt); a write-off is allowed.

## Handoff
AC: 42 (AC-1…AC-36 with the sub-items 9a, 23a, 24a, 24b, 32a). Open questions: 0. Next: /design owner-seller-auth (hard).
