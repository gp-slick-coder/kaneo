import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

const m = vi.hoisted(() => ({
  request: {} as Record<string, unknown>,
  mutate: vi.fn(),
  decisionPending: false,
  signOut: vi.fn(),
  signingOut: false,
  useSignOut: vi.fn(),
  session: { data: null as unknown, isPending: false },
  search: { request_id: "request-1" } as { request_id?: string },
}));
vi.mock("@/hooks/queries/mcp/use-authorization-request", () => ({
  useMcpAuthorizationRequest: () => m.request,
}));
vi.mock("@/hooks/mutations/mcp/use-authorization-decision", () => ({
  useMcpAuthorizationDecision: () => ({
    mutate: m.mutate,
    isPending: m.decisionPending,
    variables: undefined,
  }),
}));
vi.mock("@/lib/auth-client", () => ({
  authClient: { useSession: () => m.session },
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options }),
  useSearch: () => m.search,
  useNavigate: () => vi.fn(),
}));
vi.mock("@/hooks/queries/config/use-get-config", () => ({
  default: () => ({
    data: { customOAuthLogoutUrl: "https://idp.example.test/logout" },
  }),
}));
vi.mock("@/hooks/mutations/use-sign-out", () => ({ default: m.useSignOut }));
vi.mock("@/lib/toast", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/components/page-title", () => ({ default: () => null }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const { Route } = await import("./mcp.authorize");
const Page = Route.options.component as ComponentType;

beforeEach(() => {
  vi.clearAllMocks();
  m.decisionPending = false;
  m.signingOut = false;
  m.signOut.mockResolvedValue({});
  m.useSignOut.mockImplementation(() => ({
    mutateAsync: m.signOut,
    isPending: m.signingOut,
  }));
  m.search = { request_id: "request-1" };
  m.session = {
    data: { user: { email: "person@example.com" } },
    isPending: false,
  };
  m.request = {
    isError: false,
    isLoading: false,
    data: {
      clientName: "Claude Desktop",
      redirectUri: "http://127.0.0.1:53682/callback",
    },
  };
});
afterEach(cleanup);

it("identifies the requesting client, redirect and account before granting access", () => {
  render(<Page />);
  expect(screen.getByText("Claude Desktop")).toBeInTheDocument();
  expect(
    screen.getByText("auth:mcp.authorize.selfReported"),
  ).toBeInTheDocument();
  expect(
    screen.getByText("http://127.0.0.1:53682/callback"),
  ).toBeInTheDocument();
  expect(screen.getByText("person@example.com")).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "auth:mcp.authorize.allow" }),
  );
  expect(m.mutate).toHaveBeenCalledExactlyOnceWith(
    { requestId: "request-1", approved: true },
    expect.any(Object),
  );
});

it("denies access", () => {
  render(<Page />);
  fireEvent.click(
    screen.getByRole("button", { name: "auth:mcp.authorize.deny" }),
  );
  expect(m.mutate).toHaveBeenCalledExactlyOnceWith(
    { requestId: "request-1", approved: false },
    expect.any(Object),
  );
});

it.each([
  [{ request_id: undefined }, {}],
  [{ request_id: "request-1" }, { isError: true }],
])("explains an unusable request %j %j", (search, request) => {
  m.search = search;
  m.request = { ...m.request, ...request };
  render(<Page />);
  expect(screen.getByText("auth:mcp.expired.title")).toBeInTheDocument();
  expect(screen.queryByRole("button")).toBeNull();
});

it("switches the account without deciding on the request", () => {
  render(<Page />);
  fireEvent.click(
    screen.getByRole("button", { name: "auth:invitation.switchAccount" }),
  );
  expect(m.useSignOut).toHaveBeenCalledWith(
    "https://idp.example.test/logout",
    "/mcp/authorize?request_id=request-1",
  );
  expect(m.signOut).toHaveBeenCalledOnce();
  expect(m.mutate).not.toHaveBeenCalled();
});

it.each(["signingOut", "decisionPending"] as const)(
  "blocks all actions while %s",
  (state) => {
    m[state] = true;
    render(<Page />);
    for (const button of screen.getAllByRole("button", {
      name: /switchAccount|allow|deny/,
    }))
      expect(button).toBeDisabled();
  },
);
