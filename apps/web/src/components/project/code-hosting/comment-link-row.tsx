import { useId } from "react";
import { IntegrationPanelRow } from "@/components/project/integrations/panel/integration-panel-row";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";

type CommentLinkRowProps = {
  title: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onCheckedChange: (checked: boolean) => void;
};

export function CommentLinkRow({
  title,
  description,
  checked,
  disabled,
  onCheckedChange,
}: CommentLinkRowProps) {
  const id = useId();

  return (
    <IntegrationPanelRow
      title={
        <Label
          id={`${id}-title`}
          htmlFor={id}
          className={cn(
            "inline font-normal text-sm sm:text-sm",
            !disabled && "cursor-pointer",
          )}
        >
          {title}
        </Label>
      }
      description={<span id={`${id}-description`}>{description}</span>}
    >
      <Switch
        id={id}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-description`}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
      />
    </IntegrationPanelRow>
  );
}
