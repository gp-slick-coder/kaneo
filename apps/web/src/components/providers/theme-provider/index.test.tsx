import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { ThemeProvider } from ".";

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark", "light");
  vi.unstubAllGlobals();
});

it("follows the system color scheme", () => {
  const media = Object.assign(new EventTarget(), { matches: true });
  vi.stubGlobal("matchMedia", () => media);
  render(<ThemeProvider>content</ThemeProvider>);
  expect(document.documentElement).toHaveClass("dark");

  act(() => {
    media.matches = false;
    media.dispatchEvent(new Event("change"));
  });
  expect(document.documentElement).toHaveClass("light");
  expect(document.documentElement).not.toHaveClass("dark");
});
