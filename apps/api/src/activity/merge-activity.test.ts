import { describe, expect, it } from "vite-plus/test";
import { activityKind, canMerge, mergeActivity } from "./merge-activity";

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

  it("keeps the first and last time zone when due dates merge", () => {
    const first = {
      type: "due_date_changed",
      eventData: {
        oldDueDate: "2026-12-23T00:00:00Z",
        newDueDate: "2026-12-24T00:00:00Z",
        newDueDateTimeZone: "Europe/Vienna",
      },
    };
    const cleared = {
      type: "due_date_changed",
      eventData: {
        oldDueDate: "2026-12-24T00:00:00Z",
        newDueDate: null,
        oldDueDateTimeZone: "Europe/Vienna",
      },
    };
    expect(mergeActivity(first, cleared)?.eventData).toEqual({
      oldDueDate: "2026-12-23T00:00:00Z",
      newDueDate: null,
    });
    // Same timestamp, but the date gained a zone.
    expect(
      mergeActivity(first, {
        type: "due_date_changed",
        eventData: {
          oldDueDate: "2026-12-24T00:00:00Z",
          newDueDate: "2026-12-23T00:00:00Z",
          oldDueDateTimeZone: "Europe/Vienna",
          newDueDateTimeZone: "Asia/Tokyo",
        },
      })?.eventData,
    ).toEqual({
      oldDueDate: "2026-12-23T00:00:00Z",
      newDueDate: "2026-12-23T00:00:00Z",
      newDueDateTimeZone: "Asia/Tokyo",
    });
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

  it("never merges into entries without the full change details", () => {
    const assigned = {
      type: "assignee_changed",
      eventData: { newAssigneeId: "ana", oldAssigneeId: null },
    };
    // Unassignments the system writes on access changes carry no details.
    expect(canMerge({ type: "unassigned", eventData: {} }, assigned)).toBe(
      false,
    );
    expect(
      canMerge(
        { type: "title_changed", eventData: { newTitle: "x" } },
        {
          type: "title_changed",
          eventData: { oldTitle: "x", newTitle: "y" },
        },
      ),
    ).toBe(false);
    expect(
      canMerge(
        {
          type: "status_changed",
          eventData: { oldStatus: "a", newStatus: "b" },
        },
        { type: "title_changed", eventData: { oldTitle: "a", newTitle: "b" } },
      ),
    ).toBe(false);
    expect(
      canMerge(
        { type: "unassigned", eventData: { oldAssigneeId: "ben" } },
        assigned,
      ),
    ).toBe(true);
  });
});

describe("custom field changes", () => {
  const change = (
    fieldId: string,
    oldValue: string | null,
    newValue: string | null,
  ) => ({
    type: "custom_field_changed",
    eventData: {
      fieldId,
      fieldName: "Estimate",
      fieldType: "number",
      oldValue,
      newValue,
    },
  });

  it("merges only edits of the same field", () => {
    expect(canMerge(change("f1", null, "3"), change("f1", "3", "5"))).toBe(
      true,
    );
    expect(canMerge(change("f1", null, "3"), change("f2", "3", "5"))).toBe(
      false,
    );
    expect(
      canMerge(change("f1", null, "3"), {
        type: "title_changed",
        eventData: { oldTitle: "a", newTitle: "b" },
      }),
    ).toBe(false);
  });

  it("keeps the first old value and drops the entry when undone", () => {
    expect(
      mergeActivity(change("f1", null, "3"), change("f1", "3", "5")),
    ).toEqual(change("f1", null, "5"));
    expect(
      mergeActivity(change("f1", "3", "5"), change("f1", "5", "3")),
    ).toBeNull();
  });
});
