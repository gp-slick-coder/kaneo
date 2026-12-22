import {
  type CustomFieldChangeMessage,
  type CustomFieldChangeText,
  describeCustomFieldChange as describeChange,
} from "@kaneo/libs/custom-field-change";

type Values = Record<string, string>;

const COPY: Record<CustomFieldChangeMessage, (values: Values) => string> = {
  yes: () => "Yes",
  no: () => "No",
  hidden: () => "changed a custom field",
  set: ({ field, value }) => `set ${field} to ${value}`,
  changed: ({ field, from, to }) => `changed ${field} from ${from} to ${to}`,
  cleared: ({ field }) => `cleared ${field}`,
};

function formatDate(value: string, now: Date): string | null {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  // Date fields hold a calendar day; read it in UTC so it does not shift.
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
    ...(date.getUTCFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

/** "changed Estimate from 3 to 5", "set Estimate to 3" or "cleared Estimate". */
export function describeCustomFieldChange(
  data: Record<string, unknown>,
  now: Date,
): string {
  const wording: CustomFieldChangeText = {
    t: (message, values = {}) => COPY[message](values),
    formatDate: (value) => formatDate(value, now),
  };
  return describeChange(data, wording);
}
