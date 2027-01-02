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
- Upstream `main` is merged into `dev` daily by `.github/workflows/upstream-sync.yml`. It opens a PR, or an issue if the merge has conflicts or changes workflow files, which the job may not push. Pushing such a merge by hand needs the `Workflows: write` permission.
- This file, `README.md`, `CHANGELOG.md`, `AI_POLICY.md`, `AGENTS.md` and the PR template keep the fork's version on upstream merges (`.gitattributes`). For a manual merge, run `git config merge.ours.driver true` once.

## Changing upstream files

Files that also exist upstream (`git cat-file -e upstream/main:<file>`) are merged daily, so keep `git diff upstream/main -- <file>` as small as possible:

- Do not split, move, rename or reformat upstream code, even when the file is large. Git can only merge upstream changes into code that stays where upstream has it.
- Put fork code in fork-only files and hook it in with as few lines as possible.
- In the web app, `toast.success` and `toast.message` show nothing unless passed `important: true`. After an upstream merge, check newly added calls and mark those that report something the screen does not show.

Example: live board updates stay in upstream's layout in `apps/api/src/ws/index.ts`. The fork only adds the `customFieldsChanged` lines for changed field definitions and lists `task.custom_field_changed` among the task updates there, so an edit also refreshes "Last updated". When resolving a conflict in that file, keep those lines; `tests/api/ws/broadcast.test.ts` fails if the custom field event stops reaching boards.

Database migrations: when upstream and the fork both added migrations, keep the fork's numbers and append upstream's after them (rename the SQL file, journal entry and snapshot). Every journal entry's `when` must be later than the one before it, or installations that already ran the fork's migrations skip it. `tests/api/database/migration-journal.test.ts` checks the order, the numbering and the snapshot chain. `pnpm --filter @kaneo/api db:generate` must then report no changes.

## Releases

1. Look up the number of the last [Fork image run](https://github.com/gp-slick-coder/kaneo/actions/workflows/fork-image.yml). The next build is that number plus one.
2. On `dev`, add an entry to `CHANGELOG.md` with the heading `## <upstream version>-gp.<next build> (YYYY-MM-DD)`. The upstream version is the one in `package.json`.
3. Merge `dev` into `main`. The workflow builds the image, then creates the tag and GitHub release from that entry.

Every push to `main` uses up a build number. If no entry matches the build's version, the image is published without a GitHub release.

## Development guidelines

Code style, localization (i18n) and project structure follow upstream: [Development Guidelines](https://github.com/usekaneo/kaneo/blob/main/CONTRIBUTING.md#development-guidelines).
