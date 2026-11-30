"use client";
import type { ReactNode } from "react";

/** Scrolls to the quote form and pre-fills the number of glasses. */
export function PackageButton({ quantity, className, children }: { quantity: number; className: string; children: ReactNode }) {
  return (
    <a
      href="#quote"
      className={className}
      onClick={() => window.dispatchEvent(new CustomEvent("im:prefill", { detail: { quantity } }))}
    >
      {children}
    </a>
  );
}
