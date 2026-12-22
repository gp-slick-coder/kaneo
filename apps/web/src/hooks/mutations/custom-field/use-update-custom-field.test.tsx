import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, it, vi } from "vite-plus/test";
import useUpdateCustomField from "./use-update-custom-field";
import {
  customFieldsKey,
  projectFieldFilterValuesKey,
  projectFieldValuesKey,
  taskFieldValuesKey,
} from "@/lib/custom-field-query-keys";

vi.mock("@/fetchers/custom-field/update-custom-field", () => ({
  default: vi.fn(async (id: string) => ({ id, name: "Size" })),
}));

it("refreshes the edited project's definitions, values and open task values, not other projects", async () => {
  const client = new QueryClient();
  for (const key of [
    customFieldsKey("p"),
    projectFieldValuesKey("p"),
    projectFieldValuesKey("other"),
    projectFieldFilterValuesKey("p"),
    projectFieldFilterValuesKey("other"),
    taskFieldValuesKey("t"),
  ])
    client.setQueryData(key, []);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useUpdateCustomField("p"), { wrapper });

  await act(() => result.current.mutateAsync({ id: "f", data: {} }));

  const invalidated = (key: readonly unknown[]) =>
    client.getQueryState(key)?.isInvalidated;
  expect(invalidated(customFieldsKey("p"))).toBe(true);
  expect(invalidated(projectFieldValuesKey("p"))).toBe(true);
  expect(invalidated(projectFieldFilterValuesKey("p"))).toBe(true);
  expect(invalidated(taskFieldValuesKey("t"))).toBe(true);
  expect(invalidated(projectFieldValuesKey("other"))).toBe(false);
  expect(invalidated(projectFieldFilterValuesKey("other"))).toBe(false);
});
