import { describe, expect, it } from "vite-plus/test";
import { nextSortForField } from "./sort-fields";

describe("nextSortForField", () => {
  it("shows the most recently updated tasks first", () => {
    expect(nextSortForField("updatedAt")).toEqual({
      field: "updatedAt",
      direction: "desc",
    });
  });

  it("keeps ascending order for created date", () => {
    expect(nextSortForField("createdAt").direction).toBe("asc");
  });
});
