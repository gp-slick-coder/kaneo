import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { detachedSaveQueues } from "@/lib/detached-save-queues";
import AuthProvider from ".";

const m = vi.hoisted(() => ({
  session: {
    data: null as { user: { id: string } } | null,
    isPending: false,
  },
  clearQueue: vi.fn(),
  hasUnsaved: vi.fn(),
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
  descriptionSaveQueue: { clear: m.clearQueue, hasUnsaved: m.hasUnsaved },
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

describe("AuthProvider unsaved descriptions", () => {
  function leave() {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  }

  it("warns before closing the page only while something is unsaved", () => {
    const view = render(renderAs("user-1"));
    m.hasUnsaved.mockReturnValue(false);
    expect(leave()).toBe(false);
    m.hasUnsaved.mockReturnValue(true);
    expect(leave()).toBe(true);
    view.unmount();
    expect(leave()).toBe(false);
  });

  it("also guards editor queues and clears them when the user changes", () => {
    const queue = {
      hasUnsaved: vi.fn(() => true),
      clear: vi.fn(),
      pause: vi.fn(),
      drain: vi.fn(),
    };
    detachedSaveQueues.add(queue);
    m.hasUnsaved.mockReturnValue(false);
    const view = render(renderAs("user-1"));
    expect(leave()).toBe(true);
    queue.clear.mockClear();
    view.rerender(renderAs("user-2"));
    expect(queue.clear).toHaveBeenCalledOnce();
    queue.hasUnsaved.mockReturnValue(false);
    expect(leave()).toBe(false);
  });
});
