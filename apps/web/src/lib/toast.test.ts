import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { toastManager } from "@/components/ui/toast";
import { toast } from "./toast";

vi.mock("@/components/ui/toast", () => ({
  toastManager: { add: vi.fn(() => "id"), close: vi.fn() },
}));

describe("toast", () => {
  beforeEach(() => vi.clearAllMocks());

  it("drops plain confirmations", () => {
    toast.success("Comment added");
    toast.message("Task deleted");
    toast("Task moved");

    expect(toastManager.add).not.toHaveBeenCalled();
  });

  it("shows confirmations marked important", () => {
    toast.success("Email sent", { important: true });
    toast.message("Link copied", { important: true });

    expect(toastManager.add).toHaveBeenCalledTimes(2);
  });

  it("always shows errors, warnings, notices and progress", () => {
    toast.error("Failed");
    toast.warning("Partly done");
    toast.info("Nothing to move");
    toast.loading("Uploading");

    expect(toastManager.add).toHaveBeenCalledTimes(4);
  });
});
