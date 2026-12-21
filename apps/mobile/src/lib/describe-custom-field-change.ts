import type { Json } from "./api/types";
import { formatDate } from "./format";
import { i18n } from "./i18n";

const MAX_VALUE_LENGTH = 80;

function record(data: Json | undefined): Record<string, Json> {
  return data && typeof data === "object" && !Array.isArray(data)
    ? (data as Record<string, Json>)
    : {};
}

function truncate(value: string) {
  return value.length > MAX_VALUE_LENGTH
    ? `${value.slice(0, MAX_VALUE_LENGTH - 1).trimEnd()}…`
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
  raw: Json | undefined,
): string | null {
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const value = raw.trim();
  if (type === "boolean" && (value === "true" || value === "false"))
    return i18n.t(
      value === "true"
        ? "mobile:notificationText.activity.customFieldYes"
        : "mobile:notificationText.activity.customFieldNo",
    );
  if (type === "multiselect") {
    const options = multiselect(value);
    return options.length > 0 ? truncate(options.join(", ")) : null;
  }
  if (type === "date") return formatDate(value) || value;
  return truncate(value);
}

/** Sentence (without the actor) for a custom field change, e.g. "changed Estimate from 3 to 5". */
export function describeCustomFieldChange(data: Json | undefined): string {
  const eventData = record(data);
  // The API hides the name and values when the change happened in a project
  // the viewer can't see.
  if (typeof eventData.fieldName !== "string")
    return i18n.t("mobile:notificationText.activity.customFieldHidden");
  const field = eventData.fieldName;
  const type = String(eventData.fieldType ?? "");
  const from = formatCustomFieldChangeValue(type, eventData.oldValue);
  const to = formatCustomFieldChangeValue(type, eventData.newValue);
  if (to === null)
    return i18n.t("mobile:notificationText.activity.customFieldCleared", {
      field,
    });
  if (from === null)
    return i18n.t("mobile:notificationText.activity.customFieldSet", {
      field,
      value: to,
    });
  return i18n.t("mobile:notificationText.activity.customFieldChanged", {
    field,
    from,
    to,
  });
}
