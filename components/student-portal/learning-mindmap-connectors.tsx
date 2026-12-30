"use client";

import { useEffect, type RefObject } from "react";

type Props = { containerRef: RefObject<HTMLDivElement | null> };

export default function LearningMindMapConnectors({ containerRef }: Props) {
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
        const x = (element: Element, edge: "left" | "right") => {
          const rect = element.getBoundingClientRect();
          return rect[edge] - bounds.left + container.scrollLeft;
        };
        const y = (element: Element) => {
          const rect = element.getBoundingClientRect();
          return rect.top + rect.height / 2 - bounds.top + container.scrollTop;
        };
        const paths: { d: string; tone: string }[] = [];
        const curve = (from: Element, to: Element, tone: string) => {
          const x1 = x(from, "right");
          const y1 = y(from);
          const x2 = x(to, "left");
          const y2 = y(to);
          const bend = Math.max(28, Math.min(110, (x2 - x1) * 0.48));
          paths.push(`<path d="M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}" stroke="${tone}" />`);
        };

        const root = container.querySelector(".mindMapRoot");
        const branches = container.querySelector(".treeBranches");
        if (root && branches) {
          branches.querySelectorAll(":scope > .treeNode").forEach(node => {
            const target = node.querySelector(":scope > .group > .groupCard");
            if (target) curve(root, target, "#a78bfa");
          });
        }

        container.querySelectorAll(".group").forEach(group => {
          const card = group.querySelector(":scope > .groupCard");
          const children = group.querySelector(":scope > .children");
          if (!card || !children) return;
          const tone = getComputedStyle(group.closest(".treeNode") ?? group).getPropertyValue("--branch-tone").trim() || "#8b5cf6";
          children.querySelectorAll(":scope > .treeNode").forEach(node => {
            const target = node.querySelector(":scope > .group > .groupCard, :scope > .activity");
            if (target) curve(card, target, tone);
          });
        });

        const svg = container.querySelector<SVGSVGElement>(":scope > .mindMapConnectors");
        if (svg) {
          svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
          svg.setAttribute("width", String(width));
          svg.setAttribute("height", String(height));
          const namespace = "http://www.w3.org/2000/svg";
          svg.replaceChildren(...paths.map(item => {
            const path = document.createElementNS(namespace, "path");
            path.setAttribute("d", item.d);
            path.setAttribute("stroke", item.tone);
            return path;
          }));
        }
      });
    };

    const resizeObserver = new ResizeObserver(draw);
    resizeObserver.observe(container);
    container.querySelectorAll(".mindMapRoot, .treeBranches, .treeNode, .groupCard, .activity, .children").forEach(node => resizeObserver.observe(node));
    const mutationObserver = new MutationObserver(() => {
      container.querySelectorAll(".mindMapRoot, .treeBranches, .treeNode, .groupCard, .activity, .children").forEach(node => resizeObserver.observe(node));
      draw();
    });
    mutationObserver.observe(container, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });
    container.addEventListener("scroll", draw, { passive: true });
    draw();

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      container.removeEventListener("scroll", draw);
    };
  }, [containerRef]);

  return <svg className="mindMapConnectors" aria-hidden="true" focusable="false" />;
}
