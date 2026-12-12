"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function MachineCardGrid({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("machine-card--entered");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.1 });
    grid.querySelectorAll(":scope > .machine-card").forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, []);

  return <div ref={gridRef} className={`machine-grid machine-grid--machines${className ? ` ${className}` : ""}`} id={id}>{children}</div>;
}
