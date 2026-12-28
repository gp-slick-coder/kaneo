import type { OptionMenuItem } from "@/components/common/option-menu/option-menu-item";
import { getColumnIcon } from "@/lib/column";
import { getStatusDisplayLabel } from "@/lib/i18n/domain";

export type StatusColumn = {
  slug: string;
  name: string;
  icon?: string | null;
  isFinal: boolean;
};

export function statusMenuOptions(
  columns: StatusColumn[],
  current: string | null | undefined,
): OptionMenuItem[] {
  return columns.map((column) => ({
    value: column.slug,
    label: getStatusDisplayLabel(column.slug, column.name),
    icon: getColumnIcon(column.slug, column.isFinal, column.icon),
    selected: column.slug === current,
  }));
}

export function plannedMenuOption(
  current: string | null | undefined,
  label: string,
): OptionMenuItem {
  return {
    value: "planned",
    label,
    icon: getColumnIcon("planned"),
    selected: current === "planned",
  };
}

export function taskStatusMenuOptions(
  columns: StatusColumn[] | undefined,
  current: string | null | undefined,
  plannedLabel: string,
): OptionMenuItem[] {
  if (!columns) return [];
  const options = statusMenuOptions(columns, current);
  // Older projects can have a real column that uses the reserved slug.
  return columns.some(({ slug }) => slug === "planned")
    ? options
    : [...options, plannedMenuOption(current, plannedLabel)];
}
