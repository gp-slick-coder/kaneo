import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

const m = vi.hoisted(() => ({
  request: {} as Record<string, unknown>,
  mutate: vi.fn(),
  session: { data: null as unknown, isPending: false },
  workspaces: [] as Array<{ id: string; name: string }>,
}));
vi.mock("@/hooks/queries/oauth-app/use-authorization-request", () => ({
  useOAuthAppAuthorizationRequest: () => m.request,
}));
vi.mock("@/hooks/mutations/oauth-app/use-authorization-decision", () => ({
  useOAuthAppAuthorizationDecision: () => ({
    mutate: m.mutate,
    isPending: false,
    variables: undefined,
  }),
}));
vi.mock("@/hooks/queries/workspace/use-get-workspaces", () => ({
  default: () => ({ data: m.workspaces, isLoading: false }),
}));
vi.mock("@/lib/auth-client", () => ({
  authClient: { useSession: () => m.session },
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options }),
  useSearch: () => ({ request_id: "request-1" }),
  useNavigate: () => vi.fn(),
}));
vi.mock("@/hooks/queries/config/use-get-config", () => ({
  default: () => ({ data: undefined }),
}));
vi.mock("@/components/page-title", () => ({ default: () => null }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const { Route } = await import("./oauth.authorize");
const Page = Route.options.component as ComponentType;

beforeEach(() => {
  vi.clearAllMocks();
  m.session = {
    data: { user: { email: "agent@example.com" } },
    isPending: false,
  };
  m.workspaces = [{ id: "ws-1", name: "Acme" }];
  m.request = {
    isError: false,
    isLoading: false,
    data: {
      clientName: "Light Factory",
      redirectUri: "https://portal.example.com/callback",
      scopes: ["tasks:read", "comments:write"],
    },
  };
});
afterEach(cleanup);

it("shows the app, its permissions and the only workspace", () => {
  render(<Page />);
  expect(screen.getByText("Light Factory")).toBeInTheDocument();
  expect(
    screen.getByText("auth:oauthApp.scopes.tasksRead"),
  ).toBeInTheDocument();
  expect(
    screen.getByText("auth:oauthApp.scopes.commentsWrite"),
  ).toBeInTheDocument();
  expect(screen.queryByText("auth:oauthApp.scopes.tasksWrite")).toBeNull();
  expect(screen.getByText("Acme")).toBeInTheDocument();
});

it("approves for the chosen workspace", () => {
  render(<Page />);
  fireEvent.click(
    screen.getByRole("button", { name: "auth:mcp.authorize.allow" }),
  );
  expect(m.mutate).toHaveBeenCalledWith(
    { requestId: "request-1", approved: true, workspaceId: "ws-1" },
    expect.any(Object),
  );
});

it("denies without a workspace", () => {
  render(<Page />);
  fireEvent.click(
    screen.getByRole("button", { name: "auth:mcp.authorize.deny" }),
  );
  expect(m.mutate).toHaveBeenCalledWith(
    { requestId: "request-1", approved: false, workspaceId: undefined },
    expect.any(Object),
  );
});

it("cannot approve before a workspace is chosen", () => {
  m.workspaces = [
    { id: "ws-1", name: "Acme" },
    { id: "ws-2", name: "Globex" },
  ];
  render(<Page />);
  expect(
    screen.getByRole("button", { name: "auth:mcp.authorize.allow" }),
  ).toBeDisabled();
});
