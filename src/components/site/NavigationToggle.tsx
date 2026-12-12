"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { usePathname } from "next/navigation";

export function NavigationToggle({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const navigationRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open && navigationRef.current?.contains(document.activeElement)) toggleRef.current?.focus();
  }, [open]);

  function handleNavigationClick(event: MouseEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest("a[href]");
    if (!link || !event.currentTarget.contains(link) || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    setOpen(false);
  }

  function handleEscape(event: React.KeyboardEvent) {
    if (open && event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      toggleRef.current?.focus();
    }
  }
  return <>
    <button ref={toggleRef} className="site-menu-toggle" type="button" aria-expanded={open} aria-controls="primary-navigation" onClick={() => setOpen((current) => !current)} onKeyDown={handleEscape}>
      <span>{open ? "Close" : "Menu"}</span><span className="site-menu-toggle__icon" aria-hidden="true">{open ? "×" : "☰"}</span>
    </button>
    <div ref={navigationRef} className={open ? "site-nav-wrap site-nav-wrap--open" : "site-nav-wrap"} id="primary-navigation" onClickCapture={handleNavigationClick} onKeyDown={handleEscape}>{children}</div>
  </>;
}
