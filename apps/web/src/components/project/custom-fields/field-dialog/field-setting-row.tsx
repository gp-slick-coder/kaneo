import { type ReactNode, useId } from "react";
import { Label } from "@/components/ui/label";

type FieldSettingRowProps = {
  title: ReactNode;
  description: ReactNode;
  children: (ids: {
    controlId: string;
    labelId: string;
    descriptionId: string;
  }) => ReactNode;
};

export function FieldSettingRow({
  title,
  description,
  children,
}: FieldSettingRowProps) {
  const controlId = useId();
  const labelId = useId();
  const descriptionId = useId();

  return (
    <div className="flex flex-col gap-2.5 px-3.5 py-3 sm:flex-row sm:items-center sm:gap-3">
      <div className="min-w-0 flex-1 space-y-0.5">
        <Label
          id={labelId}
          htmlFor={controlId}
          className="flex w-fit font-normal text-sm/5 sm:text-sm/5"
        >
          {title}
        </Label>
        <p id={descriptionId} className="text-xs text-muted-foreground">
          {description}
        </p>
      </div>
      {children({ controlId, labelId, descriptionId })}
    </div>
  );
}
