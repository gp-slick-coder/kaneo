import { useQuery } from "@tanstack/react-query";
import getGithubPreview from "@/fetchers/link-preview/get-github-preview";
import type { GithubLink } from "./parse-github-url";
import {
  hoverCardQueryOptions,
  nullIfUnavailable,
} from "./preview-query-options";

export function useGithubPreview(workspaceId: string, link: GithubLink) {
  const query = useQuery({
    queryKey: ["github-preview", workspaceId, link.key],
    queryFn: () => nullIfUnavailable(getGithubPreview(workspaceId, link.url)),
    ...hoverCardQueryOptions,
  });

  return query.data ?? null;
}
