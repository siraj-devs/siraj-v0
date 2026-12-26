"use client";

import type { ReactNode } from "react";

export type DashboardStat<TKey extends string> = {
  key: TKey;
  label: string;
  /** Pass a string for formatted values (e.g. currency). */
  value: number | string;
  icon?: ReactNode;
  /** Text color of the value, when it carries a meaning. */
  valueClassName?: string;
};

/**
 * Shared hero header used by every `/dashboard/*` manager: eyebrow + title +
 * description + primary action, followed by a row of stats. Stats can optionally
 * double as filters when `onStatClick` is provided.
 */
export function DashboardHeader<TKey extends string>({
  eyebrow,
  title,
  description,
  action,
  media,
  stats,
  activeStat,
  activeStats,
  onStatClick,
  statsClassName = "grid-cols-2 sm:grid-cols-3",
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
  /** Optional image or visual shown beside the title (e.g. a course thumbnail). */
  media?: ReactNode;
  stats?: DashboardStat<TKey>[];
  /** Single active key (ignored when `activeStats` is set). */
  activeStat?: TKey | null;
  /** Multi-select highlight for header stat filters. */
  activeStats?: TKey[];
  /** When omitted, stats are display-only (not clickable filters). */
  onStatClick?: (key: TKey) => void;
  statsClassName?: string;
}) {
  const interactive = typeof onStatClick === "function";

  return (
    <header className="relative overflow-hidden rounded-3xl border border-border/70 bg-linear-to-b from-primary/8 to-transparent px-6 py-8 md:px-10 md:py-10">
      <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-center">
          {media}
          <div className="min-w-0 space-y-3">
            <p className="text-sm text-gold-800">{eyebrow}</p>
            <h1 className="font-kufam text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
              {title}
            </h1>
            <p className="max-w-lg text-foreground/65">{description}</p>
          </div>
        </div>
        {action && (
          <div className="shrink-0 self-start md:self-auto">{action}</div>
        )}
      </div>

      {stats && stats.length > 0 && (
      <div className={`relative mt-8 grid gap-3 ${statsClassName}`}>
        {stats.map((stat) => {
          const isActive = interactive
            ? activeStats
              ? activeStats.includes(stat.key)
              : activeStat === stat.key
            : false;
          const className = `rounded-2xl border bg-background/70 px-4 py-3 text-start ${
            isActive
              ? "border-primary/40 shadow-sm"
              : "border-primary/25"
          }${interactive ? " transition-all hover:border-primary/40" : ""}`;

          if (interactive) {
            return (
              <button
                key={stat.key}
                type="button"
                onClick={() => onStatClick(stat.key)}
                className={className}
              >
                <StatLabel stat={stat} />
                <StatValue stat={stat} />
              </button>
            );
          }

          return (
            <div key={stat.key} className={className}>
              <StatLabel stat={stat} />
              <StatValue stat={stat} />
            </div>
          );
        })}
      </div>
      )}
    </header>
  );
}

function StatLabel<TKey extends string>({ stat }: { stat: DashboardStat<TKey> }) {
  return (
    <p className="flex items-center gap-1.5 text-xs text-muted-foreground [&_svg]:size-3.5">
      {stat.icon}
      {stat.label}
    </p>
  );
}

function StatValue<TKey extends string>({ stat }: { stat: DashboardStat<TKey> }) {
  return (
    <p
      className={`mt-1 font-kufam text-lg ${stat.valueClassName ?? "text-foreground"}`}
    >
      {stat.value}
    </p>
  );
}
