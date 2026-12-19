import type { TimeEntry } from "@/lib/api/types";
import type { Day } from "@/lib/format";

import { entrySeconds } from "../use-task";

export function initialEntry(entry: TimeEntry | null) {
  const secs = entry ? entrySeconds(entry, Date.now()) : 1800;
  const start = entry ? new Date(entry.startTime) : new Date();
  return {
    hours: String(Math.floor(secs / 3600)),
    minutes: String(Math.floor((secs % 3600) / 60)),
    day: {
      y: start.getFullYear(),
      m: start.getMonth(),
      d: start.getDate(),
    } as Day,
  };
}
