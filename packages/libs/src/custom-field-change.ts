/**
 * How a custom field change reads in the CLI's task history. The web and
 * mobile apps use upstream's `i18n/format-custom-field-change.ts`. Callers map
 * these message keys onto their own copy and format dates their own way.
 */
export type CustomFieldChangeMessage =
  | "yes"
  | "no"
  | "hidden"
  | "set"
  | "changed"
  | "cleared";

export type CustomFieldChangeText = {
  /** Copy for a message; `field`, `value`, `from` and `to` fill its placeholders. */
  t: (
    message: CustomFieldChangeMessage,
    values?: Record<string, string>,
  ) => string;
  /** A stored calendar day ("2026-12-24") as people read it, or null if it isn't one. */
  formatDate: (value: string) => string | null;
};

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

/** A stored custom field value as people read it, or null when empty. */
export function formatCustomFieldChangeValue(
  type: string,
  raw: unknown,
  text: CustomFieldChangeText,
): string | null {
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const value = raw.trim();
  if (type === "boolean" && value === "true") return text.t("yes");
  if (type === "boolean" && value === "false") return text.t("no");
  if (type === "multiselect") {
    const options = multiselect(value);
    return options.length > 0 ? truncate(options.join(", ")) : null;
  }
  if (type === "date") return text.formatDate(value) ?? truncate(value);
  return truncate(value);
}

/**
 * What a custom field change did, phrased to follow the actor's name:
 * "Mira <changed Estimate from 3 to 5>".
 */
export function describeCustomFieldChange(
  data: Record<string, unknown>,
  text: CustomFieldChangeText,
): string {
  // The API hides the name and values when the change happened in a project
  // the viewer can't see.
  if (typeof data.fieldName !== "string") return text.t("hidden");
  const field = data.fieldName;
  const type = typeof data.fieldType === "string" ? data.fieldType : "";
  const from = formatCustomFieldChangeValue(type, data.oldValue, text);
  const to = formatCustomFieldChangeValue(type, data.newValue, text);
  if (to === null) return text.t("cleared", { field });
  if (from === null) return text.t("set", { field, value: to });
  return text.t("changed", { field, from, to });
}
