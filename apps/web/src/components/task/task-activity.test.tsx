import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { TaskActivity } from "./task-activity";

type TestActivity = { id: string; type: string; content: string | null };

const mocks = vi.hoisted(() => ({
  activities: [] as TestActivity[],
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number }) =>
      options?.count === undefined ? key : `${key}:${options.count}`,
  }),
}));
vi.mock("@/hooks/queries/activity/use-get-activities-by-task-id", () => ({
  default: () => ({ data: mocks.activities }),
}));
vi.mock("@/components/providers/auth-provider/hooks/use-auth", () => ({
  default: () => ({ user: undefined }),
}));
vi.mock("@/components/activity/comment-input", () => ({ default: () => null }));
vi.mock("@/components/activity", () => ({
  default: ({ activity }: { activity: TestActivity }) => (
    <div data-testid="activity">{activity.id}</div>
  ),
}));

// The API returns newest first.
function newestFirst(list: TestActivity[]) {
  return [...list].reverse();
}

function entry(id: string): TestActivity {
  return { id, type: "status_changed", content: null };
}

function rendered() {
  return screen.getAllByTestId("activity").map((node) => node.textContent);
}

afterEach(() => {
  cleanup();
});

describe("TaskActivity", () => {
  it("shows short histories without a toggle", () => {
    mocks.activities = newestFirst(["a1", "a2", "a3"].map(entry));
    render(<TaskActivity taskId="t1" projectId="p1" />);

    expect(rendered()).toEqual(["a1", "a2", "a3"]);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("folds older entries but keeps comments, and toggles back", () => {
    mocks.activities = newestFirst([
      { id: "c1", type: "comment", content: "hello" },
      ...["a1", "a2", "a3", "a4", "a5", "a6", "a7"].map(entry),
    ]);
    render(<TaskActivity taskId="t1" projectId="p1" />);

    expect(rendered()).toEqual(["c1", "a3", "a4", "a5", "a6", "a7"]);
    const toggle = screen.getByRole("button", {
      name: "tasks:detail.showMoreActivity:2",
    });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(toggle);
    expect(rendered()).toHaveLength(8);
    const collapse = screen.getByRole("button", {
      name: "tasks:detail.showLessActivity",
    });
    expect(collapse.getAttribute("aria-expanded")).toBe("true");

    fireEvent.click(collapse);
    expect(rendered()).toHaveLength(6);
  });

  it("starts folded again for another task", () => {
    mocks.activities = newestFirst(
      ["a1", "a2", "a3", "a4", "a5", "a6"].map(entry),
    );
    const { rerender } = render(<TaskActivity taskId="t1" projectId="p1" />);
    fireEvent.click(screen.getByRole("button"));
    expect(rendered()).toHaveLength(6);

    rerender(<TaskActivity taskId="t2" projectId="p1" />);
    expect(rendered()).toHaveLength(5);
  });

  it("keeps the empty state", () => {
    mocks.activities = [];
    render(<TaskActivity taskId="t1" projectId="p1" />);

    expect(screen.getByText("tasks:detail.noActivity")).toBeTruthy();
  });
});
