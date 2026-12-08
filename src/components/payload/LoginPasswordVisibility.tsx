"use client";

import { useEffect, useState } from "react";
import { findLoginPasswordInput, hideLoginPassword, toggleLoginPassword } from "./loginPasswordVisibility";

export function LoginPasswordVisibility() {
  const [available, setAvailable] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const input = findLoginPasswordInput(document);
    if (!input) return;
    hideLoginPassword(document);
    setAvailable(true);
    return () => {
      if (input.isConnected && input.type === "text") input.type = "password";
    };
  }, []);

  if (!available) return null;

  const label = visible ? "Hide password" : "Show password";
  return (
    <button
      type="button"
      className="hgr-login-password-visibility"
      aria-label={label}
      aria-pressed={visible}
      onClick={() => {
        const nextVisible = toggleLoginPassword(document);
        if (nextVisible === null) {
          setAvailable(false);
          return;
        }
        setVisible(nextVisible);
      }}
    >
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {visible ? <><path d="M3 3l18 18" /><path d="M10.6 5.2A10.8 10.8 0 0 1 12 5c5 0 9 4 10 7a12.5 12.5 0 0 1-3.1 4.5" /><path d="M6.2 6.2C4.3 7.4 2.8 9.5 2 12c1 3 5 7 10 7 1.3 0 2.5-.3 3.6-.7" /></> : <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>}
      </svg>
      <span>{label}</span>
    </button>
  );
}
