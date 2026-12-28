import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { createTitleSaveQueue } from "./title-save-queue";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const offline = () => vi.fn().mockRejectedValue(new Error("offline"));

it("saves what is waiting before sign-out goes on", async () => {
  const queue = createTitleSaveQueue();
  const save = vi.fn().mockResolvedValue(undefined);
  queue.schedule("task", "New title", save, "user");

  expect(await queue.drain("user")).toBe(true);
  expect(save).toHaveBeenCalledExactlyOnceWith("New title");
});

it("reports a closed title once, then drops it if it still fails", async () => {
  const queue = createTitleSaveQueue();
  const save = offline();
  queue.schedule("task", "New title", save, "user");

  expect(await queue.drain("user")).toBe(false);
  expect(queue.hasUnsaved()).toBe(true);
  expect(await queue.drain("user")).toBe(true);
  expect(save).toHaveBeenCalledTimes(2);
  expect(queue.hasUnsaved()).toBe(false);
});

it("saves a reported title when a later attempt succeeds", async () => {
  const queue = createTitleSaveQueue();
  const save = offline();
  queue.schedule("task", "New title", save, "user");
  expect(await queue.drain("user")).toBe(false);

  save.mockResolvedValue(undefined);
  expect(await queue.drain("user")).toBe(true);
  expect(save).toHaveBeenCalledTimes(2);
});

it("keeps blocking while an editor shows the failed title", async () => {
  const queue = createTitleSaveQueue();
  const close = queue.show("task");
  queue.schedule("task", "New title", offline(), "user");

  expect(await queue.drain("user")).toBe(false);
  expect(await queue.drain("user")).toBe(false);
  close();
  expect(await queue.drain("user")).toBe(true);
});
