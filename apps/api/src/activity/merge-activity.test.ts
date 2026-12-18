import { describe, expect, it } from "vite-plus/test";
import { activityKind, mergeActivity } from "./merge-activity";

describe("mergeActivity", () => {
  it("keeps the first old value and the latest new value", () => {
    expect(
      mergeActivity(
        {
          type: "title_changed",
          eventData: { oldTitle: "DNS Setup", newTitle: "DNS ChallSetup" },
        },
        {
          type: "title_changed",
          eventData: {
            oldTitle: "DNS ChallSetup",
            newTitle: "DNS Challenge Setup",
          },
        },
      ),
    ).toEqual({
      type: "title_changed",
      eventData: { oldTitle: "DNS Setup", newTitle: "DNS Challenge Setup" },
    });
  });

  it("drops the entry when a change is undone", () => {
    expect(
      mergeActivity(
        {
          type: "status_changed",
          eventData: { oldStatus: "to-do", newStatus: "done" },
        },
        {
          type: "status_changed",
          eventData: { oldStatus: "done", newStatus: "to-do" },
        },
      ),
    ).toBeNull();
    expect(
      mergeActivity(
        {
          type: "due_date_changed",
          eventData: { oldDueDate: null, newDueDate: "2026-12-24T00:00:00Z" },
        },
        {
          type: "due_date_changed",
          eventData: { oldDueDate: "2026-12-24T00:00:00Z", newDueDate: null },
        },
      ),
    ).toBeNull();
  });

  it("treats assigning and unassigning as one kind of change", () => {
    expect(activityKind("unassigned")).toBe(activityKind("assignee_changed"));
    const assigned = {
      type: "assignee_changed",
      eventData: {
        newAssigneeId: "ana",
        newAssignee: "Ana",
        isSelfAssigned: false,
        oldAssigneeId: "ben",
      },
    };

    expect(
      mergeActivity(assigned, {
        type: "unassigned",
        eventData: { oldAssigneeId: "ana" },
      }),
    ).toEqual({ type: "unassigned", eventData: { oldAssigneeId: "ben" } });
    expect(
      mergeActivity(assigned, {
        type: "assignee_changed",
        eventData: {
          newAssigneeId: "ben",
          newAssignee: "Ben",
          isSelfAssigned: false,
          oldAssigneeId: "ana",
        },
      }),
    ).toBeNull();
  });

  it("keeps an older assignee entry that never recorded the previous assignee", () => {
    expect(
      mergeActivity(
        { type: "unassigned", eventData: {} },
        {
          type: "assignee_changed",
          eventData: { newAssigneeId: "ana", oldAssigneeId: null },
        },
      ),
    ).toEqual({
      type: "assignee_changed",
      eventData: { newAssigneeId: "ana", oldAssigneeId: null },
    });
  });
});
