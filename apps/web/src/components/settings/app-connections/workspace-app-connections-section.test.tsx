import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { WorkspaceAppConnectionsSection } from "./workspace-app-connections-section";

const m = vi.hoisted(() => ({
  status: "success" as "pending" | "error" | "success",
  data: [] as unknown[],
  disconnect: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { name?: string }) =>
      options?.name ? `${key}:${options.name}` : key,
  }),
}));
vi.mock("@/lib/format", () => ({ formatDateMedium: () => "Dec 1, 2026" }));
vi.mock("@/hooks/queries/oauth-app/use-workspace-app-connections", () => ({
  useWorkspaceAppConnections: () => ({ data: m.data, status: m.status }),
}));
vi.mock("@/hooks/mutations/oauth-app/use-disconnect-app", () => ({
  useDisconnectApp: () => ({ mutateAsync: m.disconnect, isPending: false }),
}));
vi.mock("@/lib/toast", () => ({
  toast: { success: m.success, error: m.error },
}));

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  m.status = "success";
  m.data = [
    {
      id: "grant-1",
      client: { id: "client-1", name: "Light Factory" },
      scopes: ["tasks:read", "webhooks:write"],
      createdAt: "2026-12-01T00:00:00Z",
      user: { id: "user-1", name: "Ada", email: "ada@example.com" },
    },
  ];
  Object.defineProperty(Element.prototype, "getAnimations", {
    configurable: true,
    value: () => [],
  });
});

describe("WorkspaceAppConnectionsSection", () => {
  it("names the app, the member it acts as and its permissions", () => {
    render(<WorkspaceAppConnectionsSection workspaceId="ws-1" />);
    expect(screen.getByText("Light Factory")).toBeInTheDocument();
    expect(
      screen.getByText(/settings:appConnections\.actsAs:Ada/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "auth:oauthApp.scopes.tasksRead, auth:oauthApp.scopes.webhooksWrite",
      ),
    ).toBeInTheDocument();
  });

  it("disconnects through the workspace only after confirmation", async () => {
    m.disconnect.mockResolvedValue(undefined);
    render(<WorkspaceAppConnectionsSection workspaceId="ws-1" />);
    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:appConnections.disconnectApp:Light Factory",
      }),
    );
    expect(m.disconnect).not.toHaveBeenCalled();
    fireEvent.click(
      await screen.findByRole("button", {
        name: "settings:appConnections.disconnect",
      }),
    );
    await waitFor(() =>
      expect(m.disconnect).toHaveBeenCalledWith({
        connectionId: "grant-1",
        workspaceId: "ws-1",
      }),
    );
    expect(m.success).toHaveBeenCalled();
  });

  it("shows the empty and error states", () => {
    m.data = [];
    const { unmount } = render(
      <WorkspaceAppConnectionsSection workspaceId="ws-1" />,
    );
    expect(
      screen.getByText("settings:appConnections.workspaceEmptyTitle"),
    ).toBeInTheDocument();
    unmount();

    m.status = "error";
    render(<WorkspaceAppConnectionsSection workspaceId="ws-1" />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "settings:appConnections.loadError",
    );
  });
});
