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
  getQueryData: vi.fn(),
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
    getQueryData: m.getQueryData,
  }),
}));
vi.mock("@/lib/toast", () => ({ toast: { error: m.toastError } }));

const label = { name: "settings:projectGeneral.timeTrackingLabel" };

function renderSection({
  canEdit = true,
  flushPendingSave = async () => true,
} = {}) {
  return render(
    <ProjectTaskFeaturesSection
      projectId="p1"
      workspaceId="w1"
      canEdit={canEdit}
      flushPendingSave={flushPendingSave}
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
    m.getQueryData.mockReturnValue(undefined);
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

  it("turns time tracking on and keeps the other project fields", async () => {
    const flushPendingSave = vi.fn(async () => true);
    renderSection({ flushPendingSave });
    fireEvent.click(screen.getByRole("switch", label));

    await waitFor(() =>
      expect(m.updateProject).toHaveBeenCalledWith({
        id: "p1",
        name: "Website",
        slug: "WEB",
        description: "",
        icon: "Layout",
        isPublic: true,
        timeTrackingEnabled: true,
      }),
    );
    expect(flushPendingSave).toHaveBeenCalled();
    expect(m.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["projects", "w1", "p1"],
    });
  });

  it("does not save when pending project edits fail to save", async () => {
    renderSection({ flushPendingSave: async () => false });
    fireEvent.click(screen.getByRole("switch", label));

    await waitFor(() => expect(m.toastError).toHaveBeenCalled());
    expect(m.updateProject).not.toHaveBeenCalled();
  });

  it("is read-only without permission to edit the project", () => {
    renderSection({ canEdit: false });
    const toggle = screen.getByRole("switch", label);
    expect(toggle).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(toggle);
    expect(m.updateProject).not.toHaveBeenCalled();
  });
});
