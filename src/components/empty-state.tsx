import { Rosette } from "@/components/islamic-motif";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

/**
 * Shared "nothing here" box. Say what will appear and how, and keep "nothing
 * yet" apart from "no results": the latter gets a "مسح الفلاتر" action.
 *
 * Pass an `icon` in the app; public catalogs leave it out and get the rosette.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  size = "default",
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  /** One `Button size="sm"`. */
  action?: ReactNode;
  /** `page` when the box stands in for a whole page's list. */
  size?: "default" | "page";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-2xl border border-dashed border-border px-6 text-center",
        size === "page" ? "py-16" : "py-12",
        className,
      )}
    >
      {icon ? (
        <span
          aria-hidden
          className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary [&_svg]:size-5"
        >
          {icon}
        </span>
      ) : (
        <Rosette className="size-10 text-primary/25" />
      )}
      <p className="mt-4 font-kufam text-lg text-foreground">{title}</p>
      {description && (
        <div className="mt-1 max-w-sm text-sm leading-7 text-muted-foreground">
          {description}
        </div>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
