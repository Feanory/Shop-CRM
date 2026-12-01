# Branch rulesets

GitHub branch rules for this repository, kept as code. GitHub only enforces rulesets on public repositories (or with GitHub Pro), so apply them after the repository goes public.

| File | Branch | What it enforces |
|---|---|---|
| `main.json` | `main` (default branch) | Changes only through a pull request. Every CI check must be green: typecheck and unit tests, API integration tests, end-to-end tests, Docker image builds, Semgrep. No force pushes or deletion. No approving review is required, because this is a solo project. |
| `production.json` | `production` | Only fast-forwards and cannot be deleted. The `Promote to production` job moves it to the tested commit, and Coolify deploys from it. A stricter "nobody but CI pushes" rule is not possible here: GitHub accepts GitHub Actions as a bypass actor only in organisation repositories, and this one belongs to a personal account. |

Apply (or update) with the GitHub CLI:

```bash
gh api -X POST repos/Feanory/Shop-CRM/rulesets --input .github/rulesets/main.json
gh api -X POST repos/Feanory/Shop-CRM/rulesets --input .github/rulesets/production.json
```

To change a ruleset later, edit the file and run `gh api -X PUT repos/Feanory/Shop-CRM/rulesets/<id> --input <file>`. Get the ids from `gh api repos/Feanory/Shop-CRM/rulesets`.

The required check names must match the job `name:` values in `.github/workflows/ci.yml`. If a job is renamed, update `main.json` too, or every PR will wait forever for a check that never runs.
