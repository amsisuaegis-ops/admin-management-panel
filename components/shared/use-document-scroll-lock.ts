"use client";

import { useEffect } from "react";

type ScrollSnapshot = {
  scrollY: number;
  body: {
    position: string;
    top: string;
    left: string;
    right: string;
    width: string;
    overflow: string;
  };
  root: {
    overflow: string;
    overscrollBehavior: string;
  };
};

let activeLocks = 0;
let snapshot: ScrollSnapshot | null = null;

/**
 * Reference-counted document scroll lock.
 * Nested dialogs/popovers share one snapshot so closing an inner surface
 * cannot accidentally unlock the page while an outer dialog is still open.
 */
export function useDocumentScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;

    if (activeLocks === 0) {
      const body = document.body;
      const root = document.documentElement;
      const scrollY = window.scrollY;
      snapshot = {
        scrollY,
        body: {
          position: body.style.position,
          top: body.style.top,
          left: body.style.left,
          right: body.style.right,
          width: body.style.width,
          overflow: body.style.overflow
        },
        root: {
          overflow: root.style.overflow,
          overscrollBehavior: root.style.overscrollBehavior
        }
      };
      body.style.position = "fixed";
      body.style.top = `-${scrollY}px`;
      body.style.left = "0";
      body.style.right = "0";
      body.style.width = "100%";
      body.style.overflow = "hidden";
      root.style.overflow = "hidden";
      root.style.overscrollBehavior = "none";
    }

    activeLocks += 1;
    return () => {
      activeLocks = Math.max(0, activeLocks - 1);
      if (activeLocks !== 0 || !snapshot) return;

      const body = document.body;
      const root = document.documentElement;
      const previous = snapshot;
      snapshot = null;
      body.style.position = previous.body.position;
      body.style.top = previous.body.top;
      body.style.left = previous.body.left;
      body.style.right = previous.body.right;
      body.style.width = previous.body.width;
      body.style.overflow = previous.body.overflow;
      root.style.overflow = previous.root.overflow;
      root.style.overscrollBehavior = previous.root.overscrollBehavior;
      if (previous.body.position !== "fixed") window.scrollTo(0, previous.scrollY);
    };
  }, [locked]);
}
