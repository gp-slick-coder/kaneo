import {
  type CustomFieldChangeMessage,
  type CustomFieldChangeText,
  describeCustomFieldChange as describeChange,
} from "@kaneo/libs/custom-field-change";
import { isValid, parseISO } from "date-fns";
import { formatDateMedium } from "@/lib/format";

type Translate = (key: string, options?: Record<string, unknown>) => string;

const KEYS: Record<CustomFieldChangeMessage, string> = {
  yes: "activity:customFieldYes",
  no: "activity:customFieldNo",
  hidden: "activity:changedHiddenCustomField",
  set: "activity:setCustomField",
  changed: "activity:changedCustomField",
  cleared: "activity:clearedCustomField",
};

function wording(t: Translate): CustomFieldChangeText {
  return {
    t: (message, values) => t(KEYS[message], values),
    formatDate: (value) => {
      const date = parseISO(value);
      return isValid(date) ? formatDateMedium(date) : null;
    },
  };
}

/**
 * What a custom field change did, phrased to follow the actor's name:
 * "Mira <changed Estimate from 3 to 5>".
 */
export function describeCustomFieldChange(
  eventData: Record<string, unknown>,
  t: Translate,
): string {
  return describeChange(eventData, wording(t));
}
