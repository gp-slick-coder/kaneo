import { type GithubLink, parseGithubUrl } from "./parse-github-url";
import { parseTaskUrl, type TaskLink } from "./parse-task-url";

export type PreviewTarget =
  | { type: "github"; link: GithubLink }
  | { type: "task"; link: TaskLink };

export function parsePreviewUrl(value: string): PreviewTarget | null {
  const github = parseGithubUrl(value);
  if (github) return { type: "github", link: github };
  const task = parseTaskUrl(value);
  return task ? { type: "task", link: task } : null;
}
