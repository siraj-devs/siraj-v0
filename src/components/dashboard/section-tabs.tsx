"use client";

import { cn } from "@/lib/utils";
import { useRef, type KeyboardEvent, type ReactNode } from "react";

export type SectionTab<T extends string> = {
  key: T;
  label: string;
  icon: ReactNode;
  /** Small number beside the label. */
  count?: number;
};

const tabId = (id: string, key: string) => `${id}-tab-${key}`;
const panelId = (id: string, key: string) => `${id}-panel-${key}`;

/**
 * Tabs between the sections of a page. Stays in view under the site header
 * while the section scrolls. Pair each tab with a `SectionPanel`.
 */
export function SectionTabs<T extends string>({
  id,
  label,
  tabs,
  active,
  onChange,
}: {
  /** Shared with the panels, unique on the page. */
  id: string;
  /** What the tabs switch between, for screen readers. */
  label: string;
  tabs: SectionTab<T>[];
  active: T;
  onChange: (key: T) => void;
}) {
  const refs = useRef(new Map<T, HTMLButtonElement>());

  function onKeyDown(event: KeyboardEvent) {
    const index = tabs.findIndex((tab) => tab.key === active);
    // The page is right-to-left: left is forward.
    const target = {
      ArrowLeft: (index + 1) % tabs.length,
      ArrowRight: (index - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const { key } = tabs[target];
    onChange(key);
    refs.current.get(key)?.focus();
  }

  return (
    <div className="sticky top-[81px] z-20 rounded-2xl border border-border bg-background p-1 shadow-sm">
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="grid auto-cols-fr grid-flow-col gap-1"
      >
        {tabs.map((tab) => {
          const selected = tab.key === active;
          return (
            <button
              key={tab.key}
              ref={(node) => {
                if (node) refs.current.set(tab.key, node);
                else refs.current.delete(tab.key);
              }}
              type="button"
              role="tab"
              id={tabId(id, tab.key)}
              aria-selected={selected}
              aria-controls={panelId(id, tab.key)}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(tab.key)}
              className={cn(
                "flex min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:flex-row sm:gap-2 sm:px-3 sm:py-2.5 sm:text-sm [&_svg]:size-4 [&_svg]:shrink-0",
                selected
                  ? "bg-primary/15 text-gold-800"
                  : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
              )}
            >
              {tab.icon}
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="truncate">{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-[11px] leading-5 tabular-nums",
                      selected ? "bg-primary/20" : "bg-muted",
                    )}
                  >
                    {tab.count}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Kept mounted while hidden, so its filters and open rows are not lost. */
export function SectionPanel({
  id,
  tab,
  active,
  children,
}: {
  id: string;
  tab: string;
  active: string;
  children: ReactNode;
}) {
  return (
    <div
      role="tabpanel"
      id={panelId(id, tab)}
      aria-labelledby={tabId(id, tab)}
      hidden={tab !== active}
    >
      {children}
    </div>
  );
}
