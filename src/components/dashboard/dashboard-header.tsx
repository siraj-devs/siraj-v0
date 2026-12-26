"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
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
 * double as filters when `onStatClick` is provided. Detail pages pass `back`
 * (it takes the eyebrow's place) and, when they have a status, `badge`.
 * `children` sit under the title row, above the stats (e.g. a search form).
 */
export function DashboardHeader<TKey extends string>({
  eyebrow,
  back,
  title,
  badge,
  description,
  meta,
  action,
  media,
  children,
  stats,
  activeStat,
  activeStats,
  onStatClick,
  statsClassName = "grid-cols-2 sm:grid-cols-3",
}: {
  eyebrow?: string;
  /** Link to the parent list, shown above the title. */
  back?: { href: string; label: string };
  title: string;
  /** Status chip beside the title. */
  badge?: ReactNode;
  description?: string;
  /** Details under the description (e.g. a phone number or a rating). */
  meta?: ReactNode;
  action?: ReactNode;
  /** Optional image or visual shown beside the title (e.g. a course thumbnail). */
  media?: ReactNode;
  children?: ReactNode;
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
            {back && (
              <Link
                href={back.href}
                className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
              >
                <ArrowRight className="size-4" />
                {back.label}
              </Link>
            )}
            {eyebrow && <p className="text-sm text-gold-800">{eyebrow}</p>}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="min-w-0 font-kufam text-3xl font-semibold tracking-tight break-words text-foreground md:text-4xl">
                {title}
              </h1>
              {badge}
            </div>
            {description && (
              <p className="max-w-lg text-foreground/65">{description}</p>
            )}
            {meta}
          </div>
        </div>
        {action && (
          <div className="shrink-0 self-start md:self-auto">{action}</div>
        )}
      </div>

      {children && <div className="relative mt-8">{children}</div>}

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
                aria-pressed={isActive}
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
