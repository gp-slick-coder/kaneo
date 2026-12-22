import {
  CREATE_TASK_DRAFT_FIELDS,
  type CreateTaskDraft,
  emptyCreateTaskDraft,
} from "@/lib/create-task-draft";

/**
 * The create-task dialog's field values that live in React state. The
 * description and staged images are kept in refs instead, so typing in the
 * editor does not re-render the dialog; they only join the values in a draft.
 *
 * A new field needs the draft type, its empty value and its parser (the
 * compiler asks for the parser); drafts, "create more" and the unsaved-changes
 * check then cover it without further wiring.
 */
export type CreateTaskFormValues = Omit<
  CreateTaskDraft,
  "description" | "stagedAssetIds" | "startDate" | "dueDate"
> & {
  startDate?: Date;
  dueDate?: Date;
};

type DetachedValues = Pick<CreateTaskDraft, "description" | "stagedAssetIds">;

export function createTaskFormFromDraft(
  draft: CreateTaskDraft | null,
): CreateTaskFormValues {
  const {
    description: _description,
    stagedAssetIds: _stagedAssetIds,
    startDate,
    dueDate,
    ...values
  } = draft ?? emptyCreateTaskDraft();
  return {
    ...values,
    startDate: startDate ? new Date(startDate) : undefined,
    dueDate: dueDate ? new Date(dueDate) : undefined,
  };
}

/**
 * Custom fields still at their default are left out, so a draft of an
 * untouched dialog stays empty.
 */
export function createTaskDraftFromForm(
  values: CreateTaskFormValues,
  { description, stagedAssetIds }: DetachedValues,
  customFields: { id: string; defaultValue?: string | null }[],
): CreateTaskDraft {
  return {
    ...values,
    description,
    stagedAssetIds: [...stagedAssetIds],
    startDate: values.startDate?.toISOString(),
    dueDate: values.dueDate?.toISOString(),
    labels: values.labels.map(({ id, name, color }) => ({ id, name, color })),
    customFieldValues: Object.fromEntries(
      Object.entries(values.customFieldValues).filter(
        ([fieldId, value]) =>
          value !==
          (customFields.find((field) => field.id === fieldId)?.defaultValue ??
            ""),
      ),
    ),
  };
}

const DETACHED_FIELDS: readonly string[] = ["description", "stagedAssetIds"];

export const CREATE_TASK_FORM_FIELDS = CREATE_TASK_DRAFT_FIELDS.filter(
  (field): field is keyof CreateTaskFormValues =>
    !DETACHED_FIELDS.includes(field),
);
