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
  labelledBy?: string;
};

/**
 * A non-modal, trigger-anchored panel.
 * The visible arrow makes the relationship between each field and its menu explicit.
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
  labelledBy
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
          aria-labelledby={labelledBy}
        >
          {children}
          <Popover.Arrow className="anchored-popover-arrow" width={12} height={6}/>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
