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
  alignOffset?: number;
  collisionPadding?: number;
  labelledBy?: string;
  onOpenAutoFocus?: (event: Event) => void;
};

export default function AnchoredPopover({
  open,
  onOpenChange,
  trigger,
  children,
  className,
  side = "bottom",
  align = "start",
  sideOffset = 7,
  alignOffset = 0,
  collisionPadding = 10,
  labelledBy,
  onOpenAutoFocus
}: AnchoredPopoverProps) {
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange} modal={false} dir="rtl">
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className={className}
          side={side}
          align={align}
          sideOffset={sideOffset}
          alignOffset={alignOffset}
          collisionPadding={collisionPadding}
          avoidCollisions
          sticky="partial"
          hideWhenDetached
          aria-labelledby={labelledBy}
          onOpenAutoFocus={onOpenAutoFocus}
          dir="rtl"
        >
          {children}
          <Popover.Arrow className="anchored-popover-arrow" width={12} height={7} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
