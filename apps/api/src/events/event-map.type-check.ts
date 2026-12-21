// Compile-time checks for EventMap, verified by `pnpm typecheck`. Never
// imported at runtime; an unused @ts-expect-error fails the type check.
import { publishEvent } from ".";

export function eventMapTypeChecks(name: string) {
  // @ts-expect-error a misspelled hint is rejected
  void publishEvent("project.updated", { projectId: "p", linkChanged: true });
  // @ts-expect-error projectId is required
  void publishEvent("project.updated", { linksChanged: true });
  // @ts-expect-error projectId must be a string
  void publishEvent("project.updated", { projectId: 1 });
  void publishEvent("project.updated", {
    projectId: "p",
    linksChanged: true,
    customFieldsChanged: true,
  });
  // Events not in EventMap yet still accept any payload.
  void publishEvent("task.updated", { anything: 1 });
  void publishEvent(name, 42);
}
