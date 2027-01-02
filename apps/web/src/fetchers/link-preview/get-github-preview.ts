import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function getGithubPreview(workspaceId: string, url: string) {
  const response = await client["link-preview"].github.$get({
    query: { workspaceId, url },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default getGithubPreview;
