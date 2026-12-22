import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import AuthProvider from ".";

const m = vi.hoisted(() => ({
  session: {
    data: null as { user: { id: string } } | null,
    isPending: false,
  },
  clearQueue: vi.fn(),
  clearDrafts: vi.fn(),
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    useSession: () => ({
      ...m.session,
      error: null,
      refetch: vi.fn(),
    }),
  },
}));
vi.mock("@/lib/description-save-queue", () => ({
  descriptionSaveQueue: { clear: m.clearQueue },
}));
vi.mock("@/lib/create-task-draft", () => ({
  clearAllCreateTaskDrafts: m.clearDrafts,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderAs(userId: string | null) {
  m.session.data = userId ? { user: { id: userId } } : null;
  return <AuthProvider>child</AuthProvider>;
}

describe("AuthProvider task drafts", () => {
  it("keeps drafts on the first session load and drops them when the user changes", () => {
    const view = render(renderAs("user-1"));
    expect(m.clearDrafts).not.toHaveBeenCalled();

    view.rerender(renderAs(null));
    expect(m.clearDrafts).toHaveBeenCalledTimes(1);

    view.rerender(renderAs("user-2"));
    expect(m.clearDrafts).toHaveBeenCalledTimes(2);

    view.rerender(renderAs("user-2"));
    expect(m.clearDrafts).toHaveBeenCalledTimes(2);
  });
});
