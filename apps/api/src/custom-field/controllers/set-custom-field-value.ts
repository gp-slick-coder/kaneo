import { and, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";

import db from "../../database";
import { publishEvent } from "../../events";
import {
  customFieldDefinitionTable,
  customFieldValueTable,
  projectTable,
  taskTable,
} from "../../database/schema";
import { validateCustomFieldValue } from "../../task/validate-task-fields";
import {
  findNewHiddenPicks,
  isChoiceType,
  readHiddenOptions,
  readOptions,
} from "../choice-options";
import { touchedNow } from "../../task/touch-when-changed";
import { recordTaskActivities } from "../../activity/record-task-activities";
import { customFieldChangeActivity } from "../custom-field-change-activity";

function isMultiselectEmpty(value: string): boolean {
  if (!value || value.trim().length === 0) return true;

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) && parsed.length === 0;
  } catch {
    return false;
  }
}

async function setCustomFieldValue(
  taskId: string,
  fieldId: string,
  value: string,
  userId: string | null,
) {
  const [task] = await db
    .select({
      projectId: taskTable.projectId,
      title: taskTable.title,
      workspaceId: projectTable.workspaceId,
    })
    .from(taskTable)
    .innerJoin(projectTable, eq(taskTable.projectId, projectTable.id))
    .where(eq(taskTable.id, taskId))
    .limit(1);

  if (!task) {
    throw new HTTPException(404, {
      message: "Task not found",
    });
  }

  const [field] = await db
    .select()
    .from(customFieldDefinitionTable)
    .where(eq(customFieldDefinitionTable.id, fieldId))
    .limit(1);

  if (!field || field.projectId !== task.projectId) {
    throw new HTTPException(404, {
      message: "Custom field not found",
    });
  }

  const normalizedValue = value.trim();

  if (field.required) {
    if (field.type === "multiselect") {
      if (isMultiselectEmpty(normalizedValue)) {
        throw new HTTPException(400, {
          message: "This custom field is required",
        });
      }
    } else if (normalizedValue.length === 0) {
      throw new HTTPException(400, {
        message: "This custom field is required",
      });
    }
  }

  const options = readOptions(field.options);
  if (field.type === "dropdown" && normalizedValue.length > 0) {
    if (!options.includes(normalizedValue)) {
      throw new HTTPException(400, {
        message: "Invalid option for this custom field",
      });
    }
  }

  if (
    (field.type === "date" || field.type === "number") &&
    normalizedValue.length > 0
  ) {
    const error = validateCustomFieldValue(
      normalizedValue,
      field.type,
      field.name,
    );
    if (error) throw new HTTPException(400, { message: error });
  }

  if (field.type === "boolean" && normalizedValue.length > 0) {
    if (normalizedValue !== "true" && normalizedValue !== "false") {
      throw new HTTPException(400, {
        message: "Value must be true or false",
      });
    }
  }

  if (field.type === "multiselect" && normalizedValue.length > 0) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(normalizedValue);
    } catch {
      throw new HTTPException(400, {
        message: "Value must be a valid JSON array",
      });
    }

    if (!Array.isArray(parsed)) {
      throw new HTTPException(400, {
        message: "Value must be a JSON array",
      });
    }

    if (parsed.some((v) => typeof v !== "string" || !options.includes(v))) {
      throw new HTTPException(400, {
        message: "Invalid option(s) for this custom field",
      });
    }
  }

  const hidden = readHiddenOptions(field.hiddenOptions, options);

  const { result, changed, oldValue } = await db.transaction(async (tx) => {
    const [current] = await tx
      .select({ value: customFieldValueTable.value })
      .from(customFieldValueTable)
      .where(
        and(
          eq(customFieldValueTable.taskId, taskId),
          eq(customFieldValueTable.fieldId, fieldId),
        ),
      )
      .for("update");
    if (
      isChoiceType(field.type) &&
      hidden.length > 0 &&
      findNewHiddenPicks(
        normalizedValue,
        current?.value ?? null,
        field.type,
        hidden,
      ).length > 0
    ) {
      throw new HTTPException(400, {
        message: "Hidden options can't be selected",
      });
    }
    const [result] = await tx
      .insert(customFieldValueTable)
      .values({
        taskId,
        fieldId,
        value: normalizedValue,
      })
      .onConflictDoUpdate({
        target: [customFieldValueTable.taskId, customFieldValueTable.fieldId],
        set: {
          value: sql`excluded.value`,
        },
      })
      .returning();

    // Custom field edits count as task updates for "Last updated".
    const changed = (current?.value ?? "") !== normalizedValue;
    if (changed)
      await tx
        .update(taskTable)
        .set(touchedNow)
        .where(eq(taskTable.id, taskId));

    // The task update above holds the row lock merging relies on.
    const activity = changed
      ? customFieldChangeActivity({
          taskId,
          userId,
          field,
          oldValue: current?.value,
          newValue: normalizedValue,
        })
      : null;
    if (activity) await recordTaskActivities(tx, [activity]);

    return { result, changed, oldValue: current?.value || null };
  });

  // The WebSocket broadcast drops the values; project viewers refetch them.
  // Integrations of this project and workspace plugins receive them.
  if (changed)
    await publishEvent("task.custom_field_changed", {
      taskId,
      projectId: task.projectId,
      workspaceId: task.workspaceId,
      userId,
      title: task.title,
      fieldId,
      fieldName: field.name,
      fieldType: field.type,
      oldValue,
      newValue: normalizedValue || null,
    });

  return result;
}

export default setCustomFieldValue;
