"use client";

import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  type FormEvent,
  type ReactNode,
} from "react";

/**
 * Shared shell for every "add/edit" dashboard modal: bottom-sheet on mobile,
 * centered card on desktop, sticky header + scrollable body + sticky footer
 * with a cancel/submit pair. Used by sessions, courses, members, meetings,
 * socials, content, and finance-tracker so every create/edit dialog in the
 * dashboard looks and behaves the same way.
 *
 * Dialogs that are not one form leave out `onSubmit` and `submitLabel`: the
 * footer then only has the cancel button (pass `cancelLabel="إغلاق"`), and the
 * children may hold their own small `<form>`s.
 *
 * Escape closes it, unless it is pending, an open select handled the key, or
 * another dialog is open on top.
 */
export function FormDialog({
  title,
  description,
  media,
  onClose,
  onSubmit,
  pending = false,
  submitLabel,
  pendingLabel = "جاري الحفظ…",
  cancelLabel = "إلغاء",
  maxWidthClassName = "max-w-md",
  children,
}: {
  title: string;
  description?: ReactNode;
  /** Optional picture before the title (e.g. a member's avatar). */
  media?: ReactNode;
  onClose: () => void;
  onSubmit?: (event: FormEvent) => void;
  pending?: boolean;
  submitLabel?: string;
  pendingLabel?: string;
  cancelLabel?: string;
  maxWidthClassName?: string;
  children: ReactNode;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  // Screen readers announce a dialog when focus enters it. Forms with an
  // `autoFocus` field already did that, so leave their focus alone.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.contains(document.activeElement)) {
      dialog.focus({ preventScroll: true });
    }
  }, []);

  const latest = useRef({ onClose, pending });
  useEffect(() => {
    latest.current = { onClose, pending };
  });

  // Registered once, so a dialog opened later always hears the key after this
  // one, while it still counts as being on top.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const dialogs = document.querySelectorAll('[aria-modal="true"]');
      if (dialogs[dialogs.length - 1] !== dialogRef.current) return;
      if (!latest.current.pending) latest.current.onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPaddingRight;
    };
  }, []);

  // Forms can't be nested, so only the dialog that submits is one itself.
  const Shell = onSubmit ? "form" : "div";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/35 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div
        className="absolute inset-0"
        onClick={() => !pending && onClose()}
        aria-hidden
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={`relative z-10 w-full ${maxWidthClassName} outline-none`}
      >
        <Shell
          onSubmit={onSubmit}
          className="flex max-h-[92vh] animate-[fade-up_0.25s_ease-out] flex-col overflow-hidden rounded-t-3xl border border-border bg-background shadow-2xl sm:rounded-3xl"
        >
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border p-6 sm:p-8 sm:pb-5">
            <div className="flex min-w-0 items-center gap-4">
              {media}
              <div className="min-w-0">
                <h2
                  id={titleId}
                  className="font-kufam text-2xl font-semibold break-words text-foreground"
                >
                  {title}
                </h2>
                {description && (
                  <p
                    id={descriptionId}
                    className="mt-1 text-sm text-muted-foreground"
                  >
                    {description}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={pending}
              className="shrink-0 rounded-lg p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-40"
              aria-label="إغلاق"
            >
              <X className="size-5" />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-6 sm:p-8 sm:py-5">
            {children}
          </div>

          <div className="flex shrink-0 gap-3 border-t border-border p-6 sm:px-8">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={pending}
              className="flex-1"
            >
              {cancelLabel}
            </Button>
            {submitLabel && (
              <Button type="submit" disabled={pending} className="flex-1">
                {pending ? pendingLabel : submitLabel}
              </Button>
            )}
          </div>
        </Shell>
      </div>
    </div>
  );
}
