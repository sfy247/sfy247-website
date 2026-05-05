# Skill: github-workflow

GitHub workflow best practices for the SFY project — covering branching strategy, commit messages, pull requests, issues, labels, and GitHub Actions. Based on GitHub's official documentation and conventional commits specification (conventionalcommits.org).

## Trigger

User asks about creating branches, writing commit messages, opening pull requests, managing issues, setting up GitHub Actions, code review process, or organizing work on GitHub.

---

## 1. Branching Strategy — GitHub Flow (Simple & Effective)

For a small startup team, use **GitHub Flow** — simpler than Git Flow, works great for continuous deployment.

```
main          ← always deployable, protected
  └── feature/add-email-confirmation
  └── fix/signup-form-validation-error
  └── chore/update-dependencies
  └── docs/update-readme
```

**Rules:**
- `main` is always production-ready — never commit directly
- Create a new branch for every issue, feature, or fix
- Branch name format: `type/short-description` (kebab-case)
- Merge via Pull Request — never `git merge` locally into main
- Delete branches after merging

```bash
# Start new work
git checkout main
git pull origin main
git checkout -b feature/add-email-confirmation

# Work, commit, push
git add backend/services/email.js
git commit -m "feat(signup): send confirmation email after successful signup"
git push -u origin feature/add-email-confirmation

# Open PR on GitHub, get reviewed, merge, delete branch
```

---

## 2. Commit Messages — Conventional Commits

Format: `type(scope): short description`

| Type | When to use |
|---|---|
| `feat` | New feature |
| `fix` | Bug fix |
| `chore` | Maintenance, dependency updates, config |
| `docs` | Documentation only |
| `style` | Formatting, no logic change |
| `refactor` | Code restructure, no behavior change |
| `test` | Adding or fixing tests |
| `perf` | Performance improvement |
| `security` | Security fix |
| `ci` | CI/CD changes |

```bash
# Good commit messages
git commit -m "feat(signup): add email confirmation via Nodemailer"
git commit -m "fix(api): handle duplicate email with 409 instead of 500"
git commit -m "chore(deps): update express to 4.19.2"
git commit -m "security(auth): add rate limiting to signup endpoint"
git commit -m "feat(analytics): add summary dashboard endpoint"

# Closes an issue automatically when PR merges to main
git commit -m "feat(payments): integrate Stripe checkout

Adds Stripe Checkout for plan payments. Test mode only.

Closes #3"

# Bad — no context
git commit -m "fix stuff"
git commit -m "update"
git commit -m "WIP"
```

---

## 3. Pull Request Process

```bash
# Create a PR from the CLI
gh pr create \
  --title "feat(signup): add email confirmation" \
  --body "$(cat <<'EOF'
## What this does
Sends an automated confirmation email when a user submits the signup form.

## Changes
- Added `backend/services/email.js` using Nodemailer
- Updated `backend/routes/signup.js` to call email service post-insert
- Added `EMAIL_USER` and `EMAIL_PASS` to `.env.example`

## How to test
1. Run `docker compose up --build`
2. Submit the signup form
3. Check the email inbox for the confirmation

## Related
Closes #1
EOF
)" \
  --label "✨ feature" \
  --assignee "@me"
```

**PR Rules:**
- Title follows conventional commit format
- Body explains WHAT and WHY, not just what you changed
- Link to the issue it closes with `Closes #N`
- Keep PRs small — one feature or fix per PR
- Review your own diff before requesting review

---

## 4. Issues as Tickets

```bash
# Create an issue (ticket)
gh issue create \
  --title "fix(form): phone validation too strict for international numbers" \
  --body "Reported by a user with a Caribbean phone number. Current regex rejects valid numbers." \
  --label "🐛 bug,⚡ priority:high" \
  --assignee "@me"

# List open issues
gh issue list

# View a specific issue
gh issue view 4

# Close an issue with a comment
gh issue close 5 --comment "Fixed in commit abc1234"

# Assign an issue to yourself
gh issue edit 3 --add-assignee "@me"

# Add a label to an existing issue
gh issue edit 3 --add-label "💰 billing"
```

---

## 5. Label System for SFY

```
Type labels (what kind of work):
  🐛 bug           — something broken
  ✨ feature        — new capability
  🔧 enhancement   — improve existing feature
  🔒 security      — security issue
  🚀 devops        — infrastructure / Docker / CI
  💰 billing       — payments
  📊 analytics     — data / reporting
  📋 content       — copy, images, text
  🎨 design        — UI/UX
  📝 docs          — documentation

Priority labels (when to work on it):
  ⚡ priority:high  — blocking or critical
  🟡 priority:med   — important, not urgent
  🟢 priority:low   — nice to have
```

---

## 6. Protecting the Main Branch

Set these in GitHub → Settings → Branches → Add rule for `main`:

- [x] Require a pull request before merging
- [x] Require at least 1 approval (when team grows)
- [x] Require status checks to pass (CI must be green)
- [x] Do not allow bypassing the above settings
- [x] Restrict deletions

---

## 7. GitHub Actions — Basic CI Workflow

```yaml
# .github/workflows/ci.yml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  lint-and-test:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: postgres:15-alpine
        env:
          POSTGRES_DB:       sfy247_test
          POSTGRES_USER:     testuser
          POSTGRES_PASSWORD: testpass
        options: >-
          --health-cmd pg_isready
          --health-interval 5s
          --health-timeout 5s
          --health-retries 10

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: backend/package-lock.json

      - name: Install dependencies
        run: npm install
        working-directory: backend

      - name: Run linter
        run: npm run lint
        working-directory: backend

      - name: Run health check
        run: |
          node backend/server.js &
          sleep 3
          curl -f http://localhost:3000/health
        env:
          DATABASE_URL: postgresql://testuser:testpass@localhost:5432/sfy247_test
          NODE_ENV: test
          PORT: 3000
```

---

## 8. Daily Git Workflow for SFY

```bash
# Morning — sync with latest main
git checkout main
git pull origin main

# Create branch for today's work (link to issue number)
git checkout -b fix/5-gitignore-protection

# Work in small commits
git add .gitignore
git commit -m "chore: add .gitignore for secrets and build artifacts

Closes #5"

# Push branch
git push -u origin fix/5-gitignore-protection

# Open PR
gh pr create --fill   # Uses branch name and last commit as defaults

# After PR is merged — clean up
git checkout main
git pull origin main
git branch -d fix/5-gitignore-protection
```

---

## 9. Useful gh CLI Commands

```bash
# View repo status
gh repo view --web

# View all open issues
gh issue list

# View open PRs
gh pr list

# Check PR status / CI checks
gh pr checks

# Merge a PR (squash)
gh pr merge 3 --squash --delete-branch

# Clone a repo
gh repo clone sfy247/sfy247-website

# Create a new release
gh release create v1.0.0 --title "v1.0.0 — Initial Launch" --notes "First production release"
```

---

## Output Format

When triggered, produce one of:
- **Branch name** — suggest a proper branch name for a given task
- **Commit message** — write a conventional commit message
- **PR description** — write a complete PR body for a given change
- **Issue ticket** — write a detailed GitHub issue for a bug or feature
- **CI workflow** — GitHub Actions YAML for a given need
- **Git commands** — step-by-step git commands for a workflow task
