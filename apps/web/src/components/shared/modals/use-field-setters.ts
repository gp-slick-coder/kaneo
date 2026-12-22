import { type Dispatch, type SetStateAction, useMemo } from "react";

export type FieldSetters<Values> = {
  [Field in keyof Values & string as `set${Capitalize<Field>}`]: Dispatch<
    SetStateAction<Values[Field]>
  >;
};

/**
 * One `setTitle`-style setter per field of a state object, so code written
 * against separate `useState` calls keeps working on a single form state.
 * Pass a stable field list, e.g. a module constant.
 */
export function useFieldSetters<Values extends object>(
  fields: readonly (keyof Values & string)[],
  setValues: Dispatch<SetStateAction<Values>>,
): FieldSetters<Values> {
  return useMemo(
    () =>
      Object.fromEntries(
        fields.map((field) => [
          `set${field[0].toUpperCase()}${field.slice(1)}`,
          (action: SetStateAction<Values[typeof field]>) =>
            setValues((values) => ({
              ...values,
              [field]:
                typeof action === "function"
                  ? (action as (previous: unknown) => unknown)(values[field])
                  : action,
            })),
        ]),
      ) as FieldSetters<Values>,
    [fields, setValues],
  );
}
