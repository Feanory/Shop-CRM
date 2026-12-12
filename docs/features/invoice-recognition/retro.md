# Retro: Invoice recognition

Hard path: a changed external integration (Gemini now gets images and PDFs) and the first time an AI result leads to a write to the database. The owner confirms every line in the UI; nothing is saved until they save the draft.

## Numbers
- Documents: spec (35 AC), contracts, ux-flow, ADR 0007, tasks, test-plan, two review iterations.
- 21 tasks: 17 planned (including the live check T-04 and the manual check T-17), one from the manual check (T-18) and three from the review (T-19…T-21). 32 commits in PR #27, 93 files, +7367 / −107 lines.
- Tests: about 370 new (unit, integration on Postgres, pages, one e2e with a stubbed Gemini).
- Triage was written on 2026-12-03 and postponed. From the triage update to the merge took about 15 hours (2026-12-11 21:32 → 2026-12-12 14:38).

## What worked
- **The live check came early.** T-04 ran right after the request and response code (T-03), as the error-tracking retro asked. The check sent the owner's real invoice screenshots (PNG, PDF, HEIC, 10 JPEG at 11.4 MB) to Gemini and confirmed all seven assumptions G1–G7. It also saw the model fallback work live (`503` → `gemini-3.5-flash-lite`). Nothing built on top had to be redone.
- **Parallel tasks.** T-05, T-06, T-09 and T-10 ran at the same time, and T-13 ran alongside T-14. Each still got its own commit.
- **The AI boundary held without extra code.** Recognized lines go into the unsaved draft that already lived in the page state. The rule "no write without confirmation" came from the existing design instead of new checks.
- **Secrets never passed through the agent.** The live-check script used `GeminiClient` with the key from `.env` and never printed the key or the raw responses.
- **The manual check used real invoices.** The owner went through the whole flow with real Gemini. The two UX problems they found were fixed within the same day (T-18).
- **The review caught three real defects.** These were an empty delivery that gave a `400`, a flaky page test, and removing a pending line not hiding the difference. All three went through `/implement`, and the second iteration approved.
- **CI and the deploy check.** CI caught a failure that never shows locally (item 2 below) before the merge. After the merge the agent checked CI on `main`, the `production` branch, the containers built from the merge commit, the applied migration and the mapped route.

## What got in the way

| # | Problem | Effect | Change |
|---|---|---|---|
| 1 | T-07 imported `ReportQuestionsModule` into `ReceiptsModule` and created a cycle Products → Receipts → ReportQuestions → Products. Unit tests build services directly, so they never boot Nest modules | `AppModule` stopped booting. This surfaced only in T-08, the first task that booted the app; T-08 also had to move the Gemini provider into `GeminiModule` | `/implement`, step 5: also run `npm run test:int -w api` when the task changes a `*.module.ts` |
| 2 | The new integration test boots the whole app. On an empty database the app creates the first owner from `OWNER_LOGIN`/`OWNER_PASSWORD`. Locally `ConfigModule` read them from the root `.env`; CI has no `.env` | "API integration tests" failed only in CI on PR #27, after all local checks were green | `test-writer`: an integration test that boots `AppModule` sets every env var the app needs at start itself |
| 3 | After T-18 one page test failed in a full `npm test` run and passed on the rerun. Work went on | The reviewer found the cause (assertions on the modal state outside `waitFor`), which cost an extra task and review iteration (T-20) | `/implement`, step 5: a test that fails once and passes on a rerun is flaky. Find the cause before the commit instead of rerunning |
| 4 | An empty «Доставка, $» field was sent as `delivery: ""`. The DTO puts in `'0'` only when the key is missing, so `""` gave a `400`. The page test mocks the API and the DTO test never saw what the web sends | Review finding 1.1 (T-19); the owner would have hit it with the first invoice that had no delivery | `/design`: for every optional request field, contracts say what the client sends when the input is empty (leave the key out, not `""`), so a page test checks it |
| 5 | The dev database had no suppliers, and the recognition form needs one. Making one from the form was not allowed, by design | The owner's first walkthrough stopped at an empty list until they added a supplier on «Постачальники» | `/crm-ship`, step 2: the checklist names the data the flow needs (an active supplier, a product to match), and the agent checks the dev database has it before the walkthrough |

## Without changes
- **The UX problems from the manual check.** Row search shared state with the main search, and results were cut at 8. Finding this is exactly what the manual check is for, and both were fixed with TDD within the hour. A design rule for every reused component would cost more than these fixes did.
- **The warning toast covered the save button in e2e.** This was a product decision, not a pipeline one: the owner chose 15 s auto-close for `notifyWarning`.
- **Removing a pending line did not hide the difference (review 1.3).** The criterion was in the spec, and the reviewer caught the gap against it. The pipeline worked as planned.
- **Search with words in any order** (for example «sanitizer A Thousand Wishes»). The agent offered it while fixing T-18, and the owner did not ask for it. If it is ever needed, it is a separate small feature.
