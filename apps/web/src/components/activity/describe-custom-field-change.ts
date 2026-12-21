import { isValid, parseISO } from "date-fns";
import { parseMultiselect } from "@/components/custom-fields/parse-multiselect";
import { formatDateMedium } from "@/lib/format";

type Translate = (key: string, options?: Record<string, unknown>) => string;

const MAX_VALUE_LENGTH = 80;

function truncate(value: string) {
  return value.length > MAX_VALUE_LENGTH
    ? `${value.slice(0, MAX_VALUE_LENGTH - 1).trimEnd()}…`
    : value;
}

/** A stored custom field value as people read it, or null when empty. */
export function formatCustomFieldChangeValue(
  type: string,
  raw: unknown,
  t: Translate,
): string | null {
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const value = raw.trim();

  if (type === "boolean") {
    if (value === "true") return t("activity:customFieldYes");
    if (value === "false") return t("activity:customFieldNo");
  }
  if (type === "multiselect") {
    const options = parseMultiselect(value);
    return options.length > 0 ? truncate(options.join(", ")) : null;
  }
  if (type === "date") {
    const date = parseISO(value);
    if (isValid(date)) return formatDateMedium(date);
  }
  return truncate(value);
}

/**
 * What a custom field change did, phrased to follow the actor's name:
 * "Mira <changed Estimate from 3 to 5>".
 */
export function describeCustomFieldChange(
  eventData: Record<string, unknown>,
  t: Translate,
): string {
  // The API hides the name and values when the change happened in a project
  // the viewer can't see.
  if (typeof eventData.fieldName !== "string")
    return t("activity:changedHiddenCustomField");
  const field = eventData.fieldName;
  const type = String(eventData.fieldType ?? "");
  const from = formatCustomFieldChangeValue(type, eventData.oldValue, t);
  const to = formatCustomFieldChangeValue(type, eventData.newValue, t);

  if (to === null) return t("activity:clearedCustomField", { field });
  if (from === null) return t("activity:setCustomField", { field, value: to });
  return t("activity:changedCustomField", { field, from, to });
}
