"use client";

import { useEffect, type RefObject } from "react";
import styles from "./student-learning.module.css";

type Props = { containerRef: RefObject<HTMLDivElement | null>; className?: string };

export default function LearningMindMapConnectors({ containerRef, className }: Props) {
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let frame = 0;
    const draw = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const bounds = container.getBoundingClientRect();
        const width = Math.max(container.scrollWidth, container.clientWidth);
        const height = Math.max(container.scrollHeight, container.clientHeight);
        const x = (element: Element, edge: "left" | "right") => element.getBoundingClientRect()[edge] - bounds.left + container.scrollLeft;
        const y = (element: Element) => { const rect = element.getBoundingClientRect(); return rect.top + rect.height / 2 - bounds.top + container.scrollTop; };
        const paths: { d: string; tone: string }[] = [];
        const curve = (from: Element, to: Element, tone: string) => {
          const x1 = x(from, "right"), y1 = y(from), x2 = x(to, "left"), y2 = y(to);
          const bend = Math.max(28, Math.min(110, (x2 - x1) * 0.48));
          paths.push({ d: "M " + x1 + " " + y1 + " C " + (x1 + bend) + " " + y1 + ", " + (x2 - bend) + " " + y2 + ", " + x2 + " " + y2, tone });
        };

        const root = container.querySelector('[data-mindmap-root="true"]');
        const branches = container.querySelector('[data-mindmap-branches="true"]');
        if (root && branches) {
          branches.querySelectorAll(':scope > [data-mindmap-node="true"]').forEach(node => {
            const target = node.querySelector(':scope > [data-mindmap-group="true"] > [data-mindmap-card="true"], :scope > [data-mindmap-card="true"]');
            if (target) { const tone = getComputedStyle(node).getPropertyValue("--branch-tone").trim() || "#a78bfa"; curve(root, target, tone); }
          });
        }

        container.querySelectorAll('[data-mindmap-group="true"]').forEach(group => {
          const card = group.querySelector(':scope > [data-mindmap-card="true"]');
          const children = group.querySelector(':scope > [data-mindmap-children="true"]');
          if (!card || !children) return;
          const owner = group.closest('[data-mindmap-node="true"]') ?? group;
          const tone = getComputedStyle(owner).getPropertyValue("--branch-tone").trim() || getComputedStyle(card).getPropertyValue("--mindmap-tone").trim() || "#8b5cf6";
          children.querySelectorAll(':scope > [data-mindmap-node="true"]').forEach(node => {
            const target = node.querySelector(':scope > [data-mindmap-group="true"] > [data-mindmap-card="true"], :scope > [data-mindmap-card="true"], :scope > [data-mindmap-activity="true"]');
            if (target) curve(card, target, tone);
          });
        });

        const svg = container.querySelector<SVGSVGElement>('[data-mindmap-connectors="true"]');
        if (svg) {
          svg.setAttribute("viewBox", "0 0 " + width + " " + height);
          svg.setAttribute("width", String(width));
          svg.setAttribute("height", String(height));
          svg.style.width = width + "px";
          svg.style.height = height + "px";
          const namespace = "http://www.w3.org/2000/svg";
          svg.replaceChildren(...paths.map(item => {
            const element = document.createElementNS(namespace, "path");
            element.setAttribute("d", item.d);
            element.setAttribute("stroke", item.tone);
            return element;
          }));
        }
      });
    };

    const resizeObserver = new ResizeObserver(draw);
    const observeNodes = () => container.querySelectorAll('[data-mindmap-root="true"], [data-mindmap-branches="true"], [data-mindmap-node="true"], [data-mindmap-card="true"], [data-mindmap-activity="true"], [data-mindmap-children="true"]').forEach(node => resizeObserver.observe(node));
    resizeObserver.observe(container);
    observeNodes();
    const mutationObserver = new MutationObserver(mutations => { const relevant = mutations.some(mutation => !(mutation.target instanceof Element && mutation.target.closest('[data-mindmap-connectors="true"]'))); if (relevant) { observeNodes(); draw(); } });
    mutationObserver.observe(container, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    container.addEventListener("scroll", draw, { passive: true });
    draw();
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      container.removeEventListener("scroll", draw);
    };
  }, [containerRef]);

  return <svg className={className ?? styles.mindMapConnectors} data-mindmap-connectors="true" aria-hidden="true" focusable="false" />;
}