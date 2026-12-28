import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ComponentType, ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

const m = vi.hoisted(() => ({
  anonymous: vi.fn(),
  social: vi.fn(),
  navigate: vi.fn(),
  search: {} as Record<string, string>,
}));
vi.mock("@/lib/auth-client", () => ({
  authClient: { signIn: m, getLastUsedLoginMethod: () => null },
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options }),
  useSearch: () => m.search,
  useNavigate: () => m.navigate,
  useRouter: () => ({ history: { push: vi.fn() } }),
  Link: ({
    children,
    to,
    search,
  }: {
    children: ReactNode;
    to: string;
    search: Record<string, string | undefined>;
  }) => (
    <a href={to} data-redirect={search.redirect}>
      {children}
    </a>
  ),
}));
vi.mock("@/hooks/queries/config/use-get-config", () => ({
  default: () => ({
    data: { hasGuestAccess: true, hasGithubSignIn: true },
    isLoading: false,
  }),
}));
vi.mock("@/hooks/queries/instance/use-instance-status", () => ({
  default: () => ({ data: { hasUsers: true }, isLoading: false }),
}));
vi.mock("@/components/page-title", () => ({ default: () => null }));
vi.mock("@/hooks/queries/invitation/use-get-invitation-details", () => ({
  useGetInvitationDetails: () => ({ data: undefined }),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/lib/toast", () => ({ toast: { error: vi.fn() } }));

const { Route: signin } = await import("./sign-in");
const { Route: signup } = await import("./sign-up");
const redirect = "/mcp/authorize?request_id=abc&x=1";
const query = `?redirect=${encodeURIComponent(redirect)}`;

function show(route: typeof signin | typeof signup) {
  const Component = route.options.component as ComponentType;
  render(<Component />);
}

beforeEach(() => {
  vi.clearAllMocks();
  m.search = { redirect };
  m.social.mockResolvedValue({ error: null });
  m.anonymous.mockResolvedValue({ error: null });
});
afterEach(cleanup);

it.each([
  ["sign-in", signin, "auth:signIn.footer.createAccount"],
  ["sign-up", signup, "auth:signUp.toggleLink"],
])("keeps the connection request on the %s page", async (page, route, link) => {
  show(route);

  expect(screen.getByRole("link", { name: link }).dataset.redirect).toBe(
    redirect,
  );
  const github = document.querySelector('[data-provider="github"]');
  fireEvent.click(github as Element);
  await waitFor(() => expect(m.social).toHaveBeenCalledOnce());
  expect(m.social.mock.calls[0][0].callbackURL).toContain(redirect);
  expect(m.social.mock.calls[0][0].errorCallbackURL).toContain(
    `/auth/${page}${query}`,
  );
});

it("returns a new guest to the connection request", async () => {
  show(signup);

  fireEvent.click(
    screen.getByRole("button", { name: "auth:signUp.continueAsGuest" }),
  );

  await waitFor(() =>
    expect(m.navigate).toHaveBeenCalledWith({ to: redirect }),
  );
});

it("ignores a redirect that leaves the site", async () => {
  m.search = { redirect: "https://example.com" };
  show(signup);

  fireEvent.click(
    screen.getByRole("button", { name: "auth:signUp.continueAsGuest" }),
  );

  await waitFor(() =>
    expect(m.navigate).toHaveBeenCalledWith({ to: "/dashboard" }),
  );
});

it.each([
  ["sign-in", signin, "auth:signIn.invitation.description"],
  ["sign-up", signup, "auth:signUp.invitation.description"],
])(
  "keeps the invitation and shows the error after a failed company sign-in on %s",
  async (page, route, notice) => {
    m.search = { invitationId: "invite-1", email: "new+a@example.com" };
    show(route);
    fireEvent.click(
      document.querySelector('[data-provider="github"]') as Element,
    );
    await waitFor(() => expect(m.social).toHaveBeenCalledOnce());
    const returned = new URL(
      m.social.mock.calls[0][0].errorCallbackURL,
      "http://localhost",
    );
    expect(returned.pathname).toMatch(new RegExp(`/auth/${page}$`));
    expect(Object.fromEntries(returned.searchParams)).toEqual(m.search);

    cleanup();
    m.search = {
      ...Object.fromEntries(returned.searchParams),
      error: "access_denied",
    };
    show(route);

    expect(screen.getByRole("alert").textContent).toContain(
      "auth:signIn.errors.access_denied",
    );
    expect(screen.getByText(notice)).toBeTruthy();
  },
);
