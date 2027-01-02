import type { ReactNode } from "react";
import { HoverCard, HoverCardContent } from "@/components/ui/preview-card";
import { cn } from "@/lib/cn";

export type PreviewPopupProps = {
  anchor: Element;
  onClose: () => void;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
};

/** A hover card next to a link that the editor, not React, renders. */
export function PreviewPopup({
  anchor,
  onClose,
  onPointerEnter,
  onPointerLeave,
  className,
  children,
}: PreviewPopupProps & { className?: string; children: ReactNode }) {
  return (
    <HoverCard
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <HoverCardContent
        anchor={anchor}
        side="top"
        align="start"
        sideOffset={8}
        className={cn(
          "w-[min(22rem,calc(100vw-1.5rem))] flex-col gap-1.5 p-3",
          className,
        )}
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
      >
        {children}
      </HoverCardContent>
    </HoverCard>
  );
}
