# Changelog

Notable changes in this fork, including important ones merged from upstream. Versions are `<upstream version>-gp.<build>`. For the full upstream history, see the [Kaneo releases](https://github.com/usekaneo/kaneo/releases).

## 2.53.0-gp.7 (2026-12-22)

Now based on upstream 2.53.0. Most of upstream's 2.51 to 2.53 fixes were already in gp.6, so only what is new is listed here.

### Features

- Third-party apps can connect to a workspace through OAuth, with limited permissions, refresh tokens and workspace-wide webhooks. No pasted API keys needed. See the [OAuth apps guide](https://github.com/gp-slick-coder/kaneo/blob/main/apps/docs/api-reference/oauth-apps.mdx). ([#63](https://github.com/gp-slick-coder/kaneo/pull/63))
- Connected apps are listed in the settings and can be disconnected there, by each user for their own and by workspace admins for all. ([#70](https://github.com/gp-slick-coder/kaneo/pull/70))
- Custom field changes appear in the task history and the home feed, on web, mobile and in the CLI. ([#51](https://github.com/gp-slick-coder/kaneo/pull/51))
- The new-task dialog keeps unsaved input for 24 hours, even after a reload or crash, and restores it when you open it again. ([#57](https://github.com/gp-slick-coder/kaneo/pull/57))
- Subtasks are easier to manage: create or link them from the task, unlink them again, and see a task's parent on its board card. ([upstream #2429](https://github.com/usekaneo/kaneo/pull/2429))
- Right-click menus on the board: set labels on a task, or create a task from a column. ([upstream #2430](https://github.com/usekaneo/kaneo/pull/2430))
- The API returns a task with its comments and activity in one request: `GET /task/{id}?include=comments,activity`. ([#63](https://github.com/gp-slick-coder/kaneo/pull/63))
- MCP can turn a project's time tracking on or off. ([#35](https://github.com/gp-slick-coder/kaneo/pull/35))

### Bug Fixes

- Search no longer finds history details from projects you can't see, such as the old project name of a moved task. ([#60](https://github.com/gp-slick-coder/kaneo/pull/60), [#65](https://github.com/gp-slick-coder/kaneo/pull/65))
- Changing one project setting no longer undoes someone else's edit to another, on web, mobile and through MCP. ([#47](https://github.com/gp-slick-coder/kaneo/pull/47), [#48](https://github.com/gp-slick-coder/kaneo/pull/48), [#68](https://github.com/gp-slick-coder/kaneo/pull/68))
- Deleting a comment asks for confirmation first. ([upstream #2431](https://github.com/usekaneo/kaneo/pull/2431))
- MCP clients see right away when a task list has more pages. ([upstream #2425](https://github.com/usekaneo/kaneo/pull/2425))

### Maintenance

- Merged upstream `main`, including security updates for `minimatch` and `semver`. ([#40](https://github.com/gp-slick-coder/kaneo/pull/40))
- Custom field edits refresh less data for other viewers. ([#35](https://github.com/gp-slick-coder/kaneo/pull/35))
- Event payloads are type-checked where they are sent and where they are handled. ([#43](https://github.com/gp-slick-coder/kaneo/pull/43), [#68](https://github.com/gp-slick-coder/kaneo/pull/68), [#72](https://github.com/gp-slick-coder/kaneo/pull/72))
- Fork code moved out of upstream files, so upstream merges cause fewer conflicts. ([#42](https://github.com/gp-slick-coder/kaneo/pull/42), [#44](https://github.com/gp-slick-coder/kaneo/pull/44), [#53](https://github.com/gp-slick-coder/kaneo/pull/53))

## 2.50.0-gp.6 (2026-12-20)

### Features

- Time tracking is now optional per project and off by default, also for existing projects. Turn it on under project settings, General, Task features. Logged time is kept. ([#31](https://github.com/gp-slick-coder/kaneo/pull/31))
- Slack, Discord, Mattermost, Telegram and webhook integrations can report custom field changes (opt-in). ([#26](https://github.com/gp-slick-coder/kaneo/pull/26))
- Long task histories are folded behind a "Show more" toggle on web and mobile. Comments always stay visible. ([#22](https://github.com/gp-slick-coder/kaneo/pull/22))
- Changes to custom field definitions reach other viewers live. ([#21](https://github.com/gp-slick-coder/kaneo/pull/21))

### Bug Fixes

- The version number in the sidebar links to this changelog. ([#33](https://github.com/gp-slick-coder/kaneo/pull/33))

### Maintenance

- Custom field edits only refresh the edited project's data. ([#29](https://github.com/gp-slick-coder/kaneo/pull/29))

## 2.50.0-gp.5 (2026-12-18)

### Features

- Custom field values update live for other viewers. ([#12](https://github.com/gp-slick-coder/kaneo/pull/12))
- The CLI can sort tasks by last update: `kaneo task list --sort updated`. ([#9](https://github.com/gp-slick-coder/kaneo/pull/9))

### Bug Fixes

- Tasks only move up in "Last updated" when a visible field really changes. ([#10](https://github.com/gp-slick-coder/kaneo/pull/10))

### Performance

- Task history loads faster thanks to a new database index. ([#9](https://github.com/gp-slick-coder/kaneo/pull/9))

### Documentation

- README rewritten for the self-hosted Docker fork. ([#19](https://github.com/gp-slick-coder/kaneo/pull/19))
- Own contribution and AI rules for this fork. ([#18](https://github.com/gp-slick-coder/kaneo/pull/18))

### Maintenance

- Merged upstream `main`. ([#16](https://github.com/gp-slick-coder/kaneo/pull/16))

## 2.50.0-gp.4 (2026-12-18)

### Maintenance

- Upstream merges keep this fork's own docs. ([#17](https://github.com/gp-slick-coder/kaneo/pull/17))

## 2.50.0-gp.3 (2026-12-18)

### Maintenance

- Upstream `main` is merged into `dev` daily through a pull request. ([#14](https://github.com/gp-slick-coder/kaneo/pull/14))

## 2.50.0-gp.1 (2026-12-18)

### Features

- Tasks can be sorted by "Last updated" on the board and in the backlog. ([#6](https://github.com/gp-slick-coder/kaneo/pull/6))
- Quick repeated edits are merged into one task history entry. ([#2](https://github.com/gp-slick-coder/kaneo/pull/2))

### Bug Fixes

- The task title keeps its text, selection and caret while you edit it. ([#2](https://github.com/gp-slick-coder/kaneo/pull/2))
