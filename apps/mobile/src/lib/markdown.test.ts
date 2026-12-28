import { describe, expect, it, vi } from "vite-plus/test";
import { toPlainText } from "./markdown";

vi.mock("@/lib/i18n", () => ({ i18n: { t: (key: string) => key } }));
vi.mock("./api/client", () => ({ resolveUrl: () => null }));

describe("toPlainText", () => {
  it("shows only the title of a collapsed section", () => {
    expect(
      toPlainText(
        "Before\n\n+++ Server logs\n\n**stack** trace\n\n+++\n\nAfter",
      ),
    ).toBe("Before Server logs After");
    expect(toPlainText("> +++ Quoted\n>\n> hidden\n>\n> +++")).toBe("Quoted");
  });
});
