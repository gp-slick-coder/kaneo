import { useId } from "react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

type DeliveryActiveRowProps = {
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
};

export function DeliveryActiveRow({
  title,
  description,
  checked,
  disabled = false,
  onCheckedChange,
}: DeliveryActiveRowProps) {
  const id = useId();
  const titleId = useId();
  const descriptionId = useId();

  return (
    <div className="flex items-center gap-4 rounded-lg border border-border px-3.5 py-3">
      <div className="min-w-0 flex-1 space-y-0.5">
        <Label
          id={titleId}
          htmlFor={id}
          className="flex w-fit text-sm/5 sm:text-sm/5"
        >
          {title}
        </Label>
        <p id={descriptionId} className="text-xs text-muted-foreground">
          {description}
        </p>
      </div>
      <Switch
        id={id}
        aria-describedby={descriptionId}
        aria-labelledby={titleId}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
      />
    </div>
  );
}
