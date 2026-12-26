"use client";

import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { SearchFilterBar, matchesSelection } from "@/components/dashboard/search-filter-bar";
import { InitialsAvatar } from "@/components/courses/initials-avatar";
import { EmptyState } from "@/components/empty-state";
import {
  DiscordIcon,
  FortyTwoIcon,
  GoogleIcon,
} from "@/components/member-brand-icons";
import { RemoteAvatar } from "@/components/remote-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";

export type FtConnectionRow = {
  id: number;
  login: string;
  name: string | null;
  avatar: string | null;
  access_at: string | null;
  authorized_at: string | null;
};

export type DcConnectionRow = {
  id: string;
  username: string;
  email: string | null;
  avatar: string | null;
  access_at: string | null;
  authorized_at: string | null;
};

export type GoogleConnectionRow = {
  id: string;
  email: string | null;
  name: string | null;
  avatar: string | null;
  access_at: string | null;
  authorized_at: string | null;
};

type ProviderFilter = "42" | "discord" | "google";

const PROVIDERS: Record<ProviderFilter, { label: string; icon: ReactNode }> = {
  "42": { label: "42", icon: <FortyTwoIcon /> },
  discord: { label: "ديسكورد", icon: <DiscordIcon /> },
  google: { label: "Google", icon: <GoogleIcon /> },
};

type UnifiedConnection = {
  key: string;
  provider: ProviderFilter;
  title: string;
  subtitle: string;
  href: string | null;
  avatar: string | null;
  access_at: string | null;
  authorized_at: string | null;
};

function formatDateTime(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("ar-MA", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function accessTime(value: string | null) {
  return value ? new Date(value).getTime() : 0;
}

export function ConnectionsManager({
  ftConnections,
  dcConnections,
  googleConnections,
}: {
  ftConnections: FtConnectionRow[];
  dcConnections: DcConnectionRow[];
  googleConnections: GoogleConnectionRow[];
}) {
  const [query, setQuery] = useState("");
  const [providerFilter, setProviderFilter] = useState<ProviderFilter[]>([]);
  const total =
    ftConnections.length + dcConnections.length + googleConnections.length;

  const mixed = useMemo(() => {
    const rows: UnifiedConnection[] = [
      ...ftConnections.map(
        (c): UnifiedConnection => ({
          key: `ft-${c.id}`,
          provider: "42",
          title: c.name ?? c.login,
          subtitle: `@${c.login}`,
          href: `https://profile.intra.42.fr/users/${c.login}`,
          avatar: c.avatar,
          access_at: c.access_at,
          authorized_at: c.authorized_at,
        }),
      ),
      ...dcConnections.map(
        (c): UnifiedConnection => ({
          key: `dc-${c.id}`,
          provider: "discord",
          title: c.username,
          subtitle: c.email ?? "بدون بريد",
          href: null,
          avatar: c.avatar,
          access_at: c.access_at,
          authorized_at: c.authorized_at,
        }),
      ),
      ...googleConnections.map(
        (c): UnifiedConnection => ({
          key: `google-${c.id}`,
          provider: "google",
          title: c.name ?? c.email ?? c.id,
          subtitle: c.email ?? "بدون بريد",
          href: null,
          avatar: c.avatar,
          access_at: c.access_at,
          authorized_at: c.authorized_at,
        }),
      ),
    ];

    return rows.sort(
      (a, b) => accessTime(b.access_at) - accessTime(a.access_at),
    );
  }, [ftConnections, dcConnections, googleConnections]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mixed.filter((row) => {
      if (!matchesSelection(providerFilter, row.provider)) return false;
      if (!q) return true;
      return (
        row.title.toLowerCase().includes(q) ||
        row.subtitle.toLowerCase().includes(q)
      );
    });
  }, [mixed, query, providerFilter]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 pb-16 md:gap-10">
      <DashboardHeader<"all" | ProviderFilter>
        eyebrow="حسابات الدخول"
        title="الاتصالات"
        description="كل من سجّل الدخول عبر 42 أو ديسكورد أو Google، مع آخر وصول وتاريخ التفويض."
        statsClassName="grid-cols-2 sm:grid-cols-4"
        activeStats={providerFilter.length > 0 ? providerFilter : ["all"]}
        onStatClick={(key) => setProviderFilter(key === "all" ? [] : [key])}
        stats={[
          { key: "all", label: "الإجمالي", value: total, icon: <Link2 /> },
          { key: "42", ...PROVIDERS["42"], value: ftConnections.length },
          { key: "discord", ...PROVIDERS.discord, value: dcConnections.length },
          { key: "google", ...PROVIDERS.google, value: googleConnections.length },
        ]}
      />

      <SearchFilterBar
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder="ابحث بالاسم أو المعرّف…"
        menuTitle="تصفية الاتصالات"
        onReset={() => setProviderFilter([])}
        groups={[
          {
            title: "المزوّد",
            selected: providerFilter,
            onChange: (next) => setProviderFilter(next as ProviderFilter[]),
            options: [
              { key: "42", ...PROVIDERS["42"], tone: "sky" },
              { key: "discord", ...PROVIDERS.discord, tone: "violet" },
              { key: "google", ...PROVIDERS.google, tone: "emerald" },
            ],
          },
        ]}
      />

      {filtered.length > 0 ? (
        <ul className="space-y-3">
          {filtered.map((row) => {
            const avatar = (
              <RemoteAvatar
                src={row.avatar}
                alt={row.title}
                className="size-12 rounded-xl object-cover"
                fallback={
                  <InitialsAvatar
                    name={row.title}
                    className="size-12 rounded-xl text-sm"
                  />
                }
              />
            );

            return (
              <li
                key={row.key}
                className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-background/80 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {row.href ? (
                    <Link
                      href={row.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0"
                    >
                      {avatar}
                    </Link>
                  ) : (
                    <div className="shrink-0">{avatar}</div>
                  )}

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate font-kufam text-lg text-foreground">
                        {row.title}
                      </h3>
                      <Badge variant="muted">
                        {PROVIDERS[row.provider].icon}
                        {PROVIDERS[row.provider].label}
                      </Badge>
                    </div>
                    {row.href ? (
                      <Link
                        href={row.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block truncate font-mono text-xs text-muted-foreground transition hover:text-primary"
                      >
                        <bdi>{row.subtitle}</bdi>
                      </Link>
                    ) : (
                      <p className="truncate text-xs text-muted-foreground">
                        {row.subtitle}
                      </p>
                    )}
                  </div>
                </div>

                <dl className="grid shrink-0 grid-cols-2 gap-x-6 gap-y-1 text-xs sm:text-start">
                  <div>
                    <dt className="text-muted-foreground">آخر وصول</dt>
                    <dd className="mt-0.5 text-foreground">
                      {formatDateTime(row.access_at)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">التفويض</dt>
                    <dd className="mt-0.5 text-foreground">
                      {formatDateTime(row.authorized_at)}
                    </dd>
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          size="page"
          icon={<Link2 />}
          title={total === 0 ? "لا اتصالات بعد" : "لا نتائج"}
          description={
            total === 0
              ? "تظهر هنا بعد أول تسجيل دخول."
              : "لا يوجد اتصال يطابق البحث أو التصفية."
          }
          action={
            total === 0 ? undefined : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setQuery("");
                  setProviderFilter([]);
                }}
              >
                مسح الفلاتر
              </Button>
            )
          }
        />
      )}
    </div>
  );
}
