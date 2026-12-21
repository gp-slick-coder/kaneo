const MAX_VALUE_LENGTH = 80;

function truncate(value: string): string {
  const characters = [...value];
  return characters.length > MAX_VALUE_LENGTH
    ? `${characters
        .slice(0, MAX_VALUE_LENGTH - 1)
        .join("")
        .trimEnd()}…`
    : value;
}

function multiselect(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed))
      return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    // Not JSON; show it as stored.
  }
  return [value];
}

function formatDate(value: string, now: Date): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  // Date fields hold a calendar day; read it in UTC so it does not shift.
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
    ...(date.getUTCFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

/** A stored custom field value as people read it, or null when empty. */
export function formatCustomFieldChangeValue(
  type: string,
  raw: unknown,
  now: Date,
): string | null {
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const value = raw.trim();
  if (type === "boolean" && value === "true") return "Yes";
  if (type === "boolean" && value === "false") return "No";
  if (type === "multiselect") {
    const options = multiselect(value);
    return options.length > 0 ? truncate(options.join(", ")) : null;
  }
  if (type === "date") return formatDate(value, now);
  return truncate(value);
}

/** "changed Estimate from 3 to 5", "set Estimate to 3" or "cleared Estimate". */
export function describeCustomFieldChange(
  data: Record<string, unknown>,
  now: Date,
): string {
  // The API hides the name and values when the change happened in a project
  // the viewer can't see.
  if (typeof data.fieldName !== "string") return "changed a custom field";
  const field = data.fieldName;
  const type = typeof data.fieldType === "string" ? data.fieldType : "";
  const from = formatCustomFieldChangeValue(type, data.oldValue, now);
  const to = formatCustomFieldChangeValue(type, data.newValue, now);
  if (to === null) return `cleared ${field}`;
  if (from === null) return `set ${field} to ${to}`;
  return `changed ${field} from ${from} to ${to}`;
}
