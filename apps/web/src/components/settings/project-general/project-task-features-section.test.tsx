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
import { ProjectTaskFeaturesSection } from "./project-task-features-section";

const m = vi.hoisted(() => ({
  project: undefined as
    | {
        id: string;
        name: string;
        slug: string;
        description: string | null;
        icon: string | null;
        isPublic: boolean;
        timeTrackingEnabled: boolean;
      }
    | undefined,
  updateProject: vi.fn(),
  invalidateQueries: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/queries/project/use-get-project", () => ({
  default: () => ({ data: m.project }),
}));
vi.mock("@/hooks/mutations/project/use-update-project", () => ({
  default: () => ({ mutateAsync: m.updateProject }),
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({
    invalidateQueries: m.invalidateQueries,
  }),
}));
vi.mock("@/lib/toast", () => ({ toast: { error: m.toastError } }));

const label = { name: "settings:projectGeneral.timeTrackingLabel" };

function renderSection({ canEdit = true } = {}) {
  return render(
    <ProjectTaskFeaturesSection
      projectId="p1"
      workspaceId="w1"
      canEdit={canEdit}
    />,
  );
}

describe("ProjectTaskFeaturesSection", () => {
  beforeEach(() => {
    m.project = {
      id: "p1",
      name: "Website",
      slug: "WEB",
      description: null,
      icon: null,
      isPublic: true,
      timeTrackingEnabled: false,
    };
    m.updateProject.mockResolvedValue({});
    m.invalidateQueries.mockResolvedValue(undefined);
  });

  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it("shows time tracking as off by default", () => {
    renderSection();
    expect(screen.getByRole("switch", label)).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });

  it("turns time tracking on and sends only that setting", async () => {
    renderSection();
    fireEvent.click(screen.getByRole("switch", label));

    await waitFor(() =>
      expect(m.updateProject).toHaveBeenCalledWith({
        id: "p1",
        timeTrackingEnabled: true,
      }),
    );
    expect(m.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["projects", "w1", "p1"],
    });
  });

  it("shows an error when the setting fails to save", async () => {
    m.updateProject.mockRejectedValue(new Error("Nope"));
    renderSection();
    fireEvent.click(screen.getByRole("switch", label));

    await waitFor(() => expect(m.toastError).toHaveBeenCalledWith("Nope"));
  });

  it("is read-only without permission to edit the project", () => {
    renderSection({ canEdit: false });
    const toggle = screen.getByRole("switch", label);
    expect(toggle).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(toggle);
    expect(m.updateProject).not.toHaveBeenCalled();
  });
});
