import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { CommentLinkRow } from "@/components/project/code-hosting/comment-link-row";
import { FieldSettingRow } from "@/components/project/custom-fields/field-dialog/field-setting-row";
import { DeliveryActiveRow } from "@/components/project/integrations/delivery-panel/delivery-active-row";
import { EventSwitchRow } from "@/components/settings/notifications/events/event-switch-row";
import { Switch } from "@/components/ui/switch";

afterEach(cleanup);

const rows = {
  event: (onCheckedChange: () => void) => (
    <EventSwitchRow
      title="Title"
      description="Description"
      checked={false}
      onCheckedChange={onCheckedChange}
    />
  ),
  delivery: (onCheckedChange: () => void, disabled?: boolean) => (
    <DeliveryActiveRow
      title="Title"
      description="Description"
      checked={false}
      disabled={disabled}
      onCheckedChange={onCheckedChange}
    />
  ),
  commentLink: (onCheckedChange: () => void, disabled = false) => (
    <CommentLinkRow
      title="Title"
      description="Description"
      checked={false}
      disabled={disabled}
      onCheckedChange={onCheckedChange}
    />
  ),
  customField: (onCheckedChange: () => void) => (
    <FieldSettingRow title="Title" description="Description">
      {({ controlId }) => (
        <Switch id={controlId} onCheckedChange={onCheckedChange} />
      )}
    </FieldSettingRow>
  ),
};

describe("clicking a setting's title", () => {
  it.each(Object.entries(rows))("flips the %s switch", (_, row) => {
    const onCheckedChange = vi.fn();
    render(row(onCheckedChange));

    fireEvent.click(screen.getByText("Title"));

    expect(onCheckedChange).toHaveBeenCalledOnce();
    expect(screen.getByRole("switch", { name: "Title" })).toBeInTheDocument();
  });

  it.each(["delivery", "commentLink"] as const)(
    "leaves a disabled %s switch alone",
    (name) => {
      const onCheckedChange = vi.fn();
      render(rows[name](onCheckedChange, true));

      fireEvent.click(screen.getByText("Title"));

      expect(onCheckedChange).not.toHaveBeenCalled();
    },
  );
});
