import { Rosette } from "@/components/islamic-motif";
import type { ReactNode } from "react";

/**
 * A public page that is only a short message and what to do next: log in, 404,
 * "request sent", maintenance. Fills the height of its flex parent.
 */
export function PageMessage({
  media,
  title,
  description,
  children,
}: {
  /** Picture above the title; the rosette by default. */
  media?: ReactNode;
  title: string;
  description: string;
  /** What to do next, usually one button. */
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-16 text-center">
      {media ?? <Rosette className="size-14 text-primary/35" />}
      <h1 className="mt-6 font-kufam text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
        {title}
      </h1>
      <p className="mt-4 max-w-md text-base leading-8 text-foreground/70 md:text-lg">
        {description}
      </p>
      {children && (
        <div className="mt-8 flex w-full flex-col items-center">{children}</div>
      )}
    </div>
  );
}
