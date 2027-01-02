import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { formatDateMedium, formatDateTime } from "@/lib/format";
import { CreatedDateChip } from "./created-date-chip";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values: { date: string }) => `${key} ${values.date}`,
  }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}));

afterEach(cleanup);

describe("CreatedDateChip", () => {
  it("shows the creation date and names it with the time", () => {
    const createdAt = "2026-09-16T12:00:00.000Z";
    render(<CreatedDateChip createdAt={createdAt} />);

    expect(screen.getByText(formatDateMedium(createdAt))).toHaveAttribute(
      "datetime",
      createdAt,
    );
    expect(
      screen.getByTitle(`tasks:created.fullDate ${formatDateTime(createdAt)}`),
    ).toBeInTheDocument();
  });

  it("renders nothing without a valid date", () => {
    const { container } = render(<CreatedDateChip createdAt="" />);

    expect(container).toBeEmptyDOMElement();
  });
});
