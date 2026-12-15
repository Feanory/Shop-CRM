# Live check: Gemini answers in the UI language (T-12)

Date: 2026-12-15. Dev stand with the owner's key, branch `feature/i18n` at 09725a3, Reports → Questions tab. The conversation was reset before each question. Run by Claude in the owner's signed-in session.

| UI language | Question | Answer language | Note |
|---|---|---|---|
| English | How much did we sell yesterday? | English | Second attempt; the first hit the 60 s timeout |
| English | What to order? (ready question, explain mode) | English | The explain prompt is Ukrainian |
| English | What is our profit this month? | English | Second attempt. Extra question: the rule about unavailable cost data is a Ukrainian line that light models tend to repeat word for word |
| Ukrainian | Скільки ми продали вчора? | Ukrainian | |

Result: the assumption in `contracts.md` (External services) holds; the instruction does not need a fix.

Also seen:
- Gemini returned 503 and timeouts during the check. The UI showed the coded error in English ("AI is not answering now. Try again") and kept the typed question.
- The profit answer said the data is "not available in the system" and did not mention the Sales and Stock tabs. The language is right, the hint is missing; one sample, not compared with the Ukrainian mode.
