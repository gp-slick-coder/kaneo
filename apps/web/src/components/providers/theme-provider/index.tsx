import { useEffect, type ReactNode } from "react";
import { useMediaQuery } from "@/hooks/use-media-query";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const dark = useMediaQuery("(prefers-color-scheme: dark)");

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(dark ? "dark" : "light");
  }, [dark]);

  return children;
}
