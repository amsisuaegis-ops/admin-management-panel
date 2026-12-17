"use client";

import * as Popover from "@radix-ui/react-popover";
import type { ReactElement, ReactNode } from "react";

type AnchoredPopoverProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactElement;
  children: ReactNode;
  className: string;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  sideOffset?: number;
  contentLabel?: string;
};

/**
 * A non-modal, trigger-anchored panel.
 * It deliberately renders no backdrop, so the page remains visible and usable.
 */
export default function AnchoredPopover({
  open,
  onOpenChange,
  trigger,
  children,
  className,
  side = "bottom",
  align = "start",
  sideOffset = 8,
  contentLabel
}: AnchoredPopoverProps) {
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange} modal={false}>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className={className}
          side={side}
          align={align}
          sideOffset={sideOffset}
          collisionPadding={12}
          avoidCollisions
          sticky="partial"
          aria-label={contentLabel}
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
