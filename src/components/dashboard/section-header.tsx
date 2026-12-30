import type { ReactNode } from "react";

/**
 * Heading of a section inside a page: the title and its action share one row at
 * every width, and the description runs under them. The row keeps its height
 * without an action, so sections behind tabs don't jump.
 */
export function SectionHeader({
  title,
  description,
  action,
  as: Heading = "h3",
}: {
  title: string;
  description?: ReactNode;
  /** One `Button` in the default size. */
  action?: ReactNode;
  /** `h2` for a top-level section of the page, `h3` inside one. */
  as?: "h2" | "h3";
}) {
  return (
    <div className="space-y-1">
      <div className="flex min-h-[2.875rem] items-center justify-between gap-3">
        <Heading
          className={`min-w-0 font-kufam font-semibold text-foreground ${
            Heading === "h2" ? "text-2xl" : "text-xl"
          }`}
        >
          {title}
        </Heading>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {description && (
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          {description}
        </p>
      )}
    </div>
  );
}
