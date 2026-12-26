"use client";

import type { CSSProperties } from "react";
import { Toaster } from "sonner";

/**
 * Colors go through sonner's own variables. Setting them on each toast would
 * override `richColors`, so success and error would look the same.
 */
const TOASTER_STYLE = {
  "--normal-bg": "var(--background)",
  "--normal-text": "var(--foreground)",
  "--normal-border": "var(--border)",
  fontFamily: "inherit",
} as CSSProperties;

export function ToastProvider() {
  return (
    <Toaster
      position="top-center"
      richColors
      closeButton
      duration={4000}
      style={TOASTER_STYLE}
    />
  );
}
