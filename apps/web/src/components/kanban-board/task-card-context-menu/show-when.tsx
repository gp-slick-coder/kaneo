import type { ReactNode } from "react";

/**
 * Asks `test` when it renders. Inside a submenu that is when the submenu opens,
 * so a row can depend on the selection without subscribing to it.
 */
export function ShowWhen({
  test,
  children,
}: {
  test: () => boolean;
  children: ReactNode;
}) {
  return test() ? children : null;
}
