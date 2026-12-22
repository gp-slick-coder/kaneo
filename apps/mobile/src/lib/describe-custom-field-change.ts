import {
  type CustomFieldChangeText,
  describeCustomFieldChange as describeChange,
} from "@kaneo/libs/custom-field-change";
import type { Json } from "./api/types";
import { formatDate } from "./format";
import { i18n } from "./i18n";

const KEYS = {
  yes: "mobile:notificationText.activity.customFieldYes",
  no: "mobile:notificationText.activity.customFieldNo",
  hidden: "mobile:notificationText.activity.customFieldHidden",
  set: "mobile:notificationText.activity.customFieldSet",
  changed: "mobile:notificationText.activity.customFieldChanged",
  cleared: "mobile:notificationText.activity.customFieldCleared",
} as const;

const wording: CustomFieldChangeText = {
  t: (message, values) => i18n.t(KEYS[message], values),
  formatDate: (value) => formatDate(value) || null,
};

/** Sentence (without the actor) for a custom field change, e.g. "changed Estimate from 3 to 5". */
export function describeCustomFieldChange(data: Json | undefined): string {
  const eventData =
    data && typeof data === "object" && !Array.isArray(data) ? data : {};
  return describeChange(eventData, wording);
}
