# Contributing to this fork

This is a fork of [usekaneo/kaneo](https://github.com/usekaneo/kaneo). The upstream contribution rules (approved issues, vouchers, AI policy) do not apply here.

## Rules

- Anyone can open a pull request. No issue, approval or voucher needed.
- AI tools may be used for anything: code, issues, PR descriptions, comments. See [AI_POLICY.md](AI_POLICY.md).
- You are responsible for what you submit: it should build, pass lint and tests, and do what the PR says.

## Process

1. Set up the project: [ENVIRONMENT_SETUP.md](ENVIRONMENT_SETUP.md).
2. Branch from `dev`:
   ```bash
   git switch -c feat/your-change origin/dev
   ```
3. Check your change:
   ```bash
   pnpm run lint
   pnpm run typecheck
   pnpm test
   ```
   For UI checks see [TESTING.md](TESTING.md).
4. Commit with [conventional commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, …). A ticket prefix such as `GH-7: ` is allowed. PR titles are checked in CI, local commits are not.
5. Open a PR against `dev`.

## Branches

- `dev`: integration branch, target for all PRs.
- `main`: what gets deployed. A push builds the fork image (`.github/workflows/fork-image.yml`).
- Upstream `main` is merged into `dev` daily by `.github/workflows/upstream-sync.yml`.
- This file, `README.md`, `CHANGELOG.md`, `AI_POLICY.md` and the PR template keep the fork's version on upstream merges (`.gitattributes`). For a manual merge, run `git config merge.ours.driver true` once.

## Development guidelines

Code style, localization (i18n) and project structure follow upstream: [Development Guidelines](https://github.com/usekaneo/kaneo/blob/main/CONTRIBUTING.md#development-guidelines).
