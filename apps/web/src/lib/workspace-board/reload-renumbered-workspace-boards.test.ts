import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { expect, it } from "vite-plus/test";
import { reloadRenumberedWorkspaceBoards } from "./reload-renumbered-workspace-boards";

const key = ["workspace-board", "w"];
const moved = { id: "moved", projectId: "p", status: "done" };

function watchedBoard() {
  const client = new QueryClient();
  client.setQueryData(key, {
    columns: [
      {
        tasks: [
          { id: "a", projectId: "p", status: "done", position: 5 },
          { id: "b", projectId: "q", status: "done", position: 0 },
        ],
      },
    ],
  });
  const unsubscribe = new QueryObserver(client, {
    queryKey: key,
    enabled: false,
  }).subscribe(() => {});
  return { client, unsubscribe };
}

it.each([
  { position: 4, stale: false },
  { position: 1023, stale: true },
])(
  "reloads the board only for a renumbered column (position $position)",
  ({ position, stale }) => {
    const { client, unsubscribe } = watchedBoard();
    reloadRenumberedWorkspaceBoards(client, { ...moved, position });
    expect(client.getQueryState(key)?.isInvalidated).toBe(stale);
    unsubscribe();
  },
);
