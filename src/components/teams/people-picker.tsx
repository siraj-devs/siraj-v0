"use client";

import { PersonAvatar } from "@/components/teams/person-avatar";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import type { ClubPerson } from "@/lib/club-people";
import { cn } from "@/lib/utils";
import { Search } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

/** Searchable checkbox list of members, for teams and task assignees. */
export function PeoplePicker({
  people,
  selectedIds,
  onChange,
  emptyText,
  renderAside,
}: {
  people: ClubPerson[];
  selectedIds: number[];
  onChange: (ids: number[]) => void;
  /** Shown when there is nobody to pick from. */
  emptyText: string;
  /** Extra control at the end of a selected person's row. */
  renderAside?: (person: ClubPerson) => ReactNode;
}) {
  const [query, setQuery] = useState("");
  // Keeps picked people on top, without moving rows while clicking.
  const [pinned] = useState(() => new Set(selectedIds));
  const selected = new Set(selectedIds);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return people
      .filter((person) => person.name.toLowerCase().includes(needle))
      .sort((a, b) => Number(pinned.has(b.id)) - Number(pinned.has(a.id)));
  }, [people, query, pinned]);

  if (people.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
        {emptyText}
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-background">
      <div className="relative border-b border-border">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          // Enter would submit the form around the picker.
          onKeyDown={(event) => {
            if (event.key === "Enter") event.preventDefault();
          }}
          placeholder="ابحث بالاسم…"
          aria-label="ابحث عن عضو"
          className="h-10 rounded-none border-0 ps-10 shadow-none focus-visible:ring-inset"
        />
      </div>
      <ul className="relative scrollbar-soft max-h-56 overflow-y-auto overscroll-contain p-1">
        {visible.map((person) => {
          const checked = selected.has(person.id);
          return (
            <li
              key={person.id}
              className={cn(
                "flex items-center gap-2 rounded-lg pe-2 transition-colors",
                checked ? "bg-primary/8" : "hover:bg-muted/50",
              )}
            >
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 px-2 py-2">
                <Checkbox
                  checked={checked}
                  onChange={() =>
                    onChange(
                      checked
                        ? selectedIds.filter((id) => id !== person.id)
                        : [...selectedIds, person.id],
                    )
                  }
                />
                <PersonAvatar
                  person={person}
                  className="size-8 rounded-lg text-[11px]"
                />
                <span className="truncate text-sm text-foreground">
                  {person.name}
                </span>
              </label>
              {checked && renderAside?.(person)}
            </li>
          );
        })}
        {visible.length === 0 && (
          <li className="px-3 py-6 text-center text-sm text-muted-foreground">
            لا أحد بهذا الاسم.
          </li>
        )}
      </ul>
    </div>
  );
}
