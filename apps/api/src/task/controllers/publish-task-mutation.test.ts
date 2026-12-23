import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { publishEvent } from "../../events";
import { publishTaskMutation } from "./task-mutation-effects";

vi.mock("../../events", () => ({ publishEvent: vi.fn() }));

const after = { id: "t", projectId: "p", title: "New", status: "done" };
const options = { workspaceId: "w", skipRelationRefresh: true };

describe("publishTaskMutation", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sends the old and new status and title", async () => {
    await publishTaskMutation(
      { title: "Old", status: "to-do" },
      after,
      "u",
      options,
    );
    expect(publishEvent).toHaveBeenCalledTimes(2);
    expect(publishEvent).toHaveBeenCalledWith(
      "task.status_changed",
      expect.objectContaining({ oldStatus: "to-do", newStatus: "done" }),
    );
    expect(publishEvent).toHaveBeenCalledWith(
      "task.title_changed",
      expect.objectContaining({ oldTitle: "Old", newTitle: "New" }),
    );
  });

  it("sends no status or title change when a value is unknown", async () => {
    await publishTaskMutation({}, after, "u", options);
    await publishTaskMutation(
      { title: "New", status: "to-do" },
      { id: "t", projectId: "p", title: "New" },
      "u",
      options,
    );
    expect(publishEvent).not.toHaveBeenCalled();
  });
});
