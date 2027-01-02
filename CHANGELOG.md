# Changelog

Notable changes in this fork, including important ones merged from upstream. Versions are `<upstream version>-gp.<build>`. For the full upstream history, see the [Kaneo releases](https://github.com/usekaneo/kaneo/releases).

## 2.53.0-gp.11 (2027-01-02)

Before you update:

- Outgoing requests to reserved address ranges are now refused. If your server sits behind a proxy that answers DNS with `198.18.x.x` addresses, webhooks, notifications and imports stop working until it gets real DNS answers or you set `KANEO_ALLOW_PRIVATE_WEBHOOK_DESTINATIONS=true`.
- Tasks created through the API, MCP or the CLI now go to the top of their column by default. Ask for the bottom with `placement: "bottom"` or `kaneo task create --bottom`.

### Features

- A task whose status changes goes to the top of its new column, also when Git automation, the API or an agent changes it. Dragged tasks stay where you drop them. ([#160](https://github.com/gp-slick-coder/kaneo/pull/160), [#171](https://github.com/gp-slick-coder/kaneo/pull/171))
- The right-click menu changes all selected tasks at once: status, priority, assignee, due date, labels, archive and delete. ([#133](https://github.com/gp-slick-coder/kaneo/pull/133), [#135](https://github.com/gp-slick-coder/kaneo/pull/135))
- Hover over a GitHub issue, pull request or Kaneo task link in a description or comment to see a preview. ([#162](https://github.com/gp-slick-coder/kaneo/pull/162))
- Archive a project in its settings and restore it from the projects page. ([upstream #2162](https://github.com/usekaneo/kaneo/pull/2162))
- Labels can have any color, not just the presets. ([upstream #2573](https://github.com/usekaneo/kaneo/pull/2573))
- MP4 and WebM attachments play right in the task. ([upstream #2572](https://github.com/usekaneo/kaneo/pull/2572))
- Board cards and list rows can show the created date. Turn on "Created dates" in the display menu. ([#149](https://github.com/gp-slick-coder/kaneo/pull/149))
- Light and dark mode follow your browser or system. The manual theme switch is gone. ([#140](https://github.com/gp-slick-coder/kaneo/pull/140))
- Admins can set up and test the mail server under Administration, Settings. `SMTP_*` variables still take precedence. ([upstream #2554](https://github.com/usekaneo/kaneo/pull/2554))
- Connected apps can subscribe to label changes on tasks with the new `task.labels_changed` webhook event. ([#156](https://github.com/gp-slick-coder/kaneo/pull/156))
- MCP can create, change, reorder and delete a project's custom fields. ([upstream #2571](https://github.com/usekaneo/kaneo/pull/2571))
- Telegram notifications can hide the link preview. ([upstream #2569](https://github.com/usekaneo/kaneo/pull/2569))
- Single sign-on with Microsoft Entra ID can link existing accounts with the new `CUSTOM_OAUTH_EMAIL_VERIFIED_CLAIM` setting. Read the [security note](https://github.com/gp-slick-coder/kaneo/blob/main/apps/docs/core/social-providers/custom-oauth.mdx) first. ([upstream #2582](https://github.com/usekaneo/kaneo/pull/2582))

### Bug Fixes

- Tasks stay selected after a change, so you can make several in a row. Tasks that leave the view or are hidden by a filter are deselected, so bulk actions no longer reach them. ([#137](https://github.com/gp-slick-coder/kaneo/pull/137), [#143](https://github.com/gp-slick-coder/kaneo/pull/143), [#144](https://github.com/gp-slick-coder/kaneo/pull/144))
- Dropped tasks glide straight to their new place in the list and backlog, and moves that have to wait show up at once. ([#150](https://github.com/gp-slick-coder/kaneo/pull/150), [#164](https://github.com/gp-slick-coder/kaneo/pull/164))
- Tasks can be dropped onto the heading of an open section. ([#142](https://github.com/gp-slick-coder/kaneo/pull/142))
- Planned tasks can be linked as relations, and the search there finds tasks by their ID. ([#159](https://github.com/gp-slick-coder/kaneo/pull/159), [#164](https://github.com/gp-slick-coder/kaneo/pull/164))
- Public boards no longer send visitors to the sign-in page. ([#164](https://github.com/gp-slick-coder/kaneo/pull/164), [#174](https://github.com/gp-slick-coder/kaneo/pull/174))
- The server keeps running when the database connection drops. ([upstream #2564](https://github.com/usekaneo/kaneo/pull/2564))
- One busy connected app no longer delays webhooks for the others. ([#164](https://github.com/gp-slick-coder/kaneo/pull/164))
- The mobile app opens private attachments instead of showing a 401 error. ([upstream #2556](https://github.com/usekaneo/kaneo/pull/2556))
- Webhooks and notification channels can be paused even if their address no longer works. ([upstream #2555](https://github.com/usekaneo/kaneo/pull/2555))
- Integration and notification settings can only be saved when something changed. ([#142](https://github.com/gp-slick-coder/kaneo/pull/142), [#145](https://github.com/gp-slick-coder/kaneo/pull/145))
- Labels that are being deleted are no longer offered in the bulk bar and the new-task window. ([#142](https://github.com/gp-slick-coder/kaneo/pull/142), [#145](https://github.com/gp-slick-coder/kaneo/pull/145))
- Search finds text in long descriptions of backlog and archived tasks. ([#145](https://github.com/gp-slick-coder/kaneo/pull/145))
- The stripes behind the board are gone. ([#172](https://github.com/gp-slick-coder/kaneo/pull/172))
- Autofilled text on the sign-in page stays readable in dark mode. ([upstream #2567](https://github.com/usekaneo/kaneo/pull/2567))

### Performance

- Changes by other people load much less data on large boards and during bulk edits, on web and mobile. ([upstream #2509](https://github.com/usekaneo/kaneo/pull/2509), [upstream #2530](https://github.com/usekaneo/kaneo/pull/2530), [upstream #2516](https://github.com/usekaneo/kaneo/pull/2516))
- The background sync of labels uses a new database index. ([upstream #2517](https://github.com/usekaneo/kaneo/pull/2517))

### Maintenance

- Merged upstream `main` twice, including an update of `better-auth` and security updates for `minimatch`, `glob`, `node-forge` and `vite-plus`. ([#166](https://github.com/gp-slick-coder/kaneo/pull/166), [#168](https://github.com/gp-slick-coder/kaneo/pull/168))
- The daily upstream sync opens an issue when it can't push workflow changes, and closes it once nothing is left to merge. ([#173](https://github.com/gp-slick-coder/kaneo/pull/173), [#174](https://github.com/gp-slick-coder/kaneo/pull/174))

## 2.53.0-gp.10 (2026-12-29)

### Features

- Pop-ups that only confirm what you just did, such as "Comment added", are gone. Errors still show, and so does anything the screen doesn't tell you, such as copied links, sent emails and import results. ([#129](https://github.com/gp-slick-coder/kaneo/pull/129))

### Bug Fixes

- Tasks can be dropped onto collapsed sections in the list and backlog. They go to the end of the section, which stays collapsed. ([#126](https://github.com/gp-slick-coder/kaneo/pull/126))
- Workspace labels refresh after a lost connection and when an import finishes. ([upstream #2521](https://github.com/usekaneo/kaneo/pull/2521))

### Performance

- Long task lists only render the rows in view. In lists with more than 60 tasks, the browser's own page search (Ctrl+F) therefore only finds those rows. ([upstream #2547](https://github.com/usekaneo/kaneo/pull/2547))
- The mobile app opens boards faster because it no longer loads every task description up front, and it stops loading when you leave a board. ([upstream #2526](https://github.com/usekaneo/kaneo/pull/2526), [upstream #2518](https://github.com/usekaneo/kaneo/pull/2518))
- The calendar is much faster with many tasks. ([upstream #2502](https://github.com/usekaneo/kaneo/pull/2502), [upstream #2513](https://github.com/usekaneo/kaneo/pull/2513))
- Large boards react faster to moved tasks, label filters and refreshes. ([upstream #2531](https://github.com/usekaneo/kaneo/pull/2531), [upstream #2501](https://github.com/usekaneo/kaneo/pull/2501), [upstream #2525](https://github.com/usekaneo/kaneo/pull/2525), [upstream #2532](https://github.com/usekaneo/kaneo/pull/2532))
- Public boards load faster, and tasks on them open more quickly. ([upstream #2528](https://github.com/usekaneo/kaneo/pull/2528), [upstream #2522](https://github.com/usekaneo/kaneo/pull/2522))
- The inbox loads faster, and so does reordering projects, columns and custom fields. ([upstream #2533](https://github.com/usekaneo/kaneo/pull/2533), [upstream #2504](https://github.com/usekaneo/kaneo/pull/2504))

### Maintenance

- Merged upstream `main` twice, including many changes that speed up tests, CI and image builds. ([#124](https://github.com/gp-slick-coder/kaneo/pull/124), [#130](https://github.com/gp-slick-coder/kaneo/pull/130))

## 2.53.0-gp.9 (2026-12-28)

### Bug Fixes

- Connected apps that can read tasks can also download their images and attachments. This includes apps that are already connected. ([85ec4c0](https://github.com/gp-slick-coder/kaneo/commit/85ec4c085))
- Views you reopen load the latest data if something changed while they were closed. ([#121](https://github.com/gp-slick-coder/kaneo/pull/121))
- Notifications and labels catch up after a server outage. ([#121](https://github.com/gp-slick-coder/kaneo/pull/121))
- Signing out stops when a task title can't be saved, so the change isn't lost. ([#121](https://github.com/gp-slick-coder/kaneo/pull/121))
- Comment previews keep the names of mentioned people and drop formatting characters. ([#121](https://github.com/gp-slick-coder/kaneo/pull/121))

## 2.53.0-gp.8 (2026-12-28)

### Features

- New "Tasks" page: a board and list with the tasks of all projects in a workspace, or of all your workspaces. ([upstream #2482](https://github.com/usekaneo/kaneo/pull/2482))
- Collapsible sections in descriptions and comments: type `+++` or pick "Collapsible section" from the `/` menu. ([#111](https://github.com/gp-slick-coder/kaneo/pull/111))
- Long task descriptions can be collapsed and expanded. ([upstream #2479](https://github.com/usekaneo/kaneo/pull/2479))
- Hold Shift while clicking "Create Task" to add the task at the top of its column. Without Shift it goes to the bottom, as before. ([#79](https://github.com/gp-slick-coder/kaneo/pull/79), [#104](https://github.com/gp-slick-coder/kaneo/pull/104))
- Existing tasks can be set back to "Planned" in the status menu. ([#109](https://github.com/gp-slick-coder/kaneo/pull/109))
- Switch to another account while connecting an app. ([#105](https://github.com/gp-slick-coder/kaneo/pull/105))
- Uploads can go through a proxy on your own domain with the new `S3_PRESIGNED_URL_ORIGIN` setting. ([upstream #2268](https://github.com/usekaneo/kaneo/pull/2268))

### Bug Fixes

- Changes by other people or agents show up in open and reopened tasks without a page reload, also after a lost connection. ([#99](https://github.com/gp-slick-coder/kaneo/pull/99), [#117](https://github.com/gp-slick-coder/kaneo/pull/117), [#118](https://github.com/gp-slick-coder/kaneo/pull/118))
- Newly set due dates stay on the chosen day in every time zone, and the task is overdue only once that day is over. Existing due dates keep their current behavior. ([upstream #2489](https://github.com/usekaneo/kaneo/pull/2489))
- Issues synced from GitHub, GitLab and Gitea are added at the bottom of their column. ([#81](https://github.com/gp-slick-coder/kaneo/pull/81))
- Gitea imports load all issues and no longer hang on issues with many comments. ([#84](https://github.com/gp-slick-coder/kaneo/pull/84))
- Imported tasks are linked to their board column. Existing tasks without a valid link are repaired once at startup. ([#83](https://github.com/gp-slick-coder/kaneo/pull/83), [#84](https://github.com/gp-slick-coder/kaneo/pull/84))
- Several files can be pasted or dropped into a description or comment at once. ([upstream #2487](https://github.com/usekaneo/kaneo/pull/2487))
- Slack, Discord, Mattermost, Telegram and webhooks report a description change once after editing, not after every autosave. ([upstream #2488](https://github.com/usekaneo/kaneo/pull/2488))
- Leaving the page warns about unsaved titles and descriptions, even after the task is closed. ([#117](https://github.com/gp-slick-coder/kaneo/pull/117), [#118](https://github.com/gp-slick-coder/kaneo/pull/118))
- Signing up or a failed company sign-in no longer loses a pending invitation or app connection. ([#117](https://github.com/gp-slick-coder/kaneo/pull/117), [#118](https://github.com/gp-slick-coder/kaneo/pull/118))
- Search results describe moves and custom field changes, and show descriptions as plain text. ([#83](https://github.com/gp-slick-coder/kaneo/pull/83), [#118](https://github.com/gp-slick-coder/kaneo/pull/118))
- One Tab takes you from the title to the description. ([#107](https://github.com/gp-slick-coder/kaneo/pull/107))
- Everything clickable shows the hand cursor. ([#113](https://github.com/gp-slick-coder/kaneo/pull/113))
- The "Saving..." note above the description is gone. Failed saves are still shown. ([#115](https://github.com/gp-slick-coder/kaneo/pull/115))
- Sign-in tokens and email addresses no longer end up in the web server's request logs. ([upstream #2476](https://github.com/usekaneo/kaneo/pull/2476))

### Maintenance

- Merged upstream `main` several times, including a security update for `hono` and better Turkish, Ukrainian and Korean translations. ([#76](https://github.com/gp-slick-coder/kaneo/pull/76), [#85](https://github.com/gp-slick-coder/kaneo/pull/85), [#88](https://github.com/gp-slick-coder/kaneo/pull/88), [#91](https://github.com/gp-slick-coder/kaneo/pull/91), [#102](https://github.com/gp-slick-coder/kaneo/pull/102))
- A test checks that database migrations are in the right order. ([#93](https://github.com/gp-slick-coder/kaneo/pull/93))
- The mobile task screen is back in upstream's file layout, so upstream merges cause fewer conflicts. ([#114](https://github.com/gp-slick-coder/kaneo/pull/114))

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
