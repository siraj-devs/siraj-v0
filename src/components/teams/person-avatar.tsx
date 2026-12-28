"use client";

import { InitialsAvatar } from "@/components/courses/initials-avatar";
import { RemoteAvatar } from "@/components/remote-avatar";
import type { ClubPerson } from "@/lib/club-people";
import { cn } from "@/lib/utils";

/** A member's photo, or their initials. Decorative: put the name beside it. */
export function PersonAvatar({
  person,
  className = "size-9 rounded-xl text-xs",
}: {
  person: ClubPerson;
  className?: string;
}) {
  return (
    <RemoteAvatar
      src={person.avatar}
      alt=""
      className={cn("shrink-0 object-cover", className)}
      fallback={<InitialsAvatar name={person.name} className={className} />}
    />
  );
}

/** Overlapping photos, with the names for screen readers and on hover. */
export function AvatarStack({
  people,
  hidden = 0,
  max = 4,
}: {
  people: ClubPerson[];
  /** People the viewer can't see by name; only counted. */
  hidden?: number;
  max?: number;
}) {
  const shown = people.slice(0, max);
  const more = people.length - shown.length + hidden;
  const names = people.map((person) => person.name).join("، ");
  return (
    <span
      className="inline-flex shrink-0 items-center"
      title={names || undefined}
    >
      <span className="sr-only">
        {names}
        {hidden > 0 ? ` و${hidden} آخرون` : ""}
      </span>
      {shown.map((person) => (
        <PersonAvatar
          key={person.id}
          person={person}
          className="-ms-2 size-8 rounded-full bg-gold-200 text-[11px] ring-2 ring-background first:ms-0"
        />
      ))}
      {more > 0 && (
        <span
          aria-hidden
          className="-ms-2 flex size-8 items-center justify-center rounded-full bg-muted text-[11px] font-medium text-muted-foreground tabular-nums ring-2 ring-background first:ms-0"
        >
          +{more}
        </span>
      )}
    </span>
  );
}
