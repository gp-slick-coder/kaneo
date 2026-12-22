import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { publishEvent } from "../events";
import { initializeEventSubscriptions, registerPlugin } from "./registry";
import { reconcileTaskSync } from "./sync/reconcile";

vi.mock("../database", () => ({
  default: {
    query: {
      integrationTable: {
        findMany: async () => [
          { id: "i1", type: "test", projectId: "p", config: "{}" },
        ],
      },
    },
  },
}));
vi.mock("./active-integration-condition", () => ({
  activeIntegrationCondition: () => undefined,
}));
vi.mock("./fork-registry", () => ({
  initializeForkEventSubscriptions: () => {},
}));
vi.mock("./sync/reconcile", () => ({
  reconcileProjectSync: vi.fn(),
  reconcileTaskSync: vi.fn(),
}));

const plugin = {
  type: "test",
  name: "Test",
  onTaskStatusChanged: vi.fn(async () => {}),
  onTaskUnassigned: vi.fn(async () => {}),
};

const change = {
  projectId: "p",
  taskId: "t",
  title: "Task",
  userId: undefined,
};
const wait = { waitForHandlers: true };

// The integration subscribers hand plugins the typed event payloads; these
// pin how they bridge the payloads' optional fields to the plugin events.
describe("integration event subscriptions", () => {
  beforeAll(() => {
    registerPlugin(plugin as never);
    initializeEventSubscriptions();
  });
  beforeEach(() => vi.clearAllMocks());

  it("passes a missing actor on as null", async () => {
    await publishEvent(
      "task.unassigned",
      {
        ...change,
        oldAssignee: "u",
        newAssignee: undefined,
        newAssigneeId: null,
        type: "unassigned",
      },
      wait,
    );
    expect(plugin.onTaskUnassigned).toHaveBeenCalledWith(
      expect.objectContaining({ taskId: "t", userId: null }),
      expect.anything(),
    );
  });

  it("skips a status change without both statuses", async () => {
    const status = { ...change, type: "status_changed" };
    await publishEvent(
      "task.status_changed",
      { ...status, oldStatus: undefined, newStatus: "done" },
      wait,
    );
    expect(plugin.onTaskStatusChanged).not.toHaveBeenCalled();

    await publishEvent(
      "task.status_changed",
      { ...status, oldStatus: "to-do", newStatus: "done" },
      wait,
    );
    expect(plugin.onTaskStatusChanged).toHaveBeenCalledWith(
      expect.objectContaining({ oldStatus: "to-do", newStatus: "done" }),
      expect.anything(),
    );
  });

  it("syncs label changes only for a task", async () => {
    const label = { projectId: "p", userId: "u", type: "label" };
    await publishEvent("task.label_deleted", { ...label, taskId: null }, wait);
    expect(reconcileTaskSync).not.toHaveBeenCalled();

    await publishEvent("task.label_deleted", { ...label, taskId: "t" }, wait);
    expect(reconcileTaskSync).toHaveBeenCalledWith("p", "t");
  });
});
