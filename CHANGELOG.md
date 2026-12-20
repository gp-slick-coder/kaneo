# Changelog

Notable changes in this fork, including important ones merged from upstream. Versions are `<upstream version>-gp.<build>`. For the full upstream history, see the [Kaneo releases](https://github.com/usekaneo/kaneo/releases).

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
