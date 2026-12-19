import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, it, vi } from "vite-plus/test";
import useUpdateCustomField from "./use-update-custom-field";

vi.mock("@/fetchers/custom-field/update-custom-field", () => ({
  default: vi.fn(async (id: string) => ({ id, name: "Size" })),
}));

it("refreshes the edited project's definitions, values and open task values, not other projects", async () => {
  const client = new QueryClient();
  for (const key of [
    ["custom-fields", "p"],
    ["custom-field-values", "p"],
    ["custom-field-values", "other"],
    ["custom-field-filter-values", "p"],
    ["custom-field-filter-values", "other"],
    ["custom-field-values", "task", "t"],
  ])
    client.setQueryData(key, []);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useUpdateCustomField("p"), { wrapper });

  await act(() => result.current.mutateAsync({ id: "f", data: {} }));

  const invalidated = (key: unknown[]) =>
    client.getQueryState(key)?.isInvalidated;
  expect(invalidated(["custom-fields", "p"])).toBe(true);
  expect(invalidated(["custom-field-values", "p"])).toBe(true);
  expect(invalidated(["custom-field-filter-values", "p"])).toBe(true);
  expect(invalidated(["custom-field-values", "task", "t"])).toBe(true);
  expect(invalidated(["custom-field-values", "other"])).toBe(false);
  expect(invalidated(["custom-field-filter-values", "other"])).toBe(false);
});
