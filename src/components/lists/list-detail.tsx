"use client";

import {
  addListProfile,
  lookupListProfile,
  removeListEntry,
  type ClubList,
  type ListEntry,
  type ListProfileCard,
} from "@/app/actions/lists";
import { ConfirmDeleteModal } from "@/components/confirm-delete-modal";
import { InitialsAvatar } from "@/components/courses/initials-avatar";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { DashboardToolbar } from "@/components/dashboard/dashboard-toolbar";
import {
  KebabMenu,
  type KebabMenuItem,
} from "@/components/dashboard/kebab-menu";
import { ListRowActions } from "@/components/dashboard/list-row-actions";
import {
  PriorityBadge,
  PriorityIcon,
} from "@/components/dashboard/priority-badge";
import { matchesSelection } from "@/components/dashboard/search-filter-bar";
import { EmptyState } from "@/components/empty-state";
import type { ViewLayout } from "@/components/layout-toggle";
import {
  ListEntryPanel,
  NotesCountChip,
} from "@/components/lists/list-entry-panel";
import { ProfileResultModal } from "@/components/lists/profile-result-modal";
import { RemoteAvatar } from "@/components/remote-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  LIST_ENTRY_PRIORITIES,
  LIST_ENTRY_PRIORITY_LABELS,
  type ListEntryPriority,
} from "@/lib/list-entry";
import { campusLabelAr } from "@/lib/network-labels";
import { Calendar, MapPin, Pencil, Search, Trash2, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

const PRIORITY_ORDER: Record<ListEntryPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
  none: 3,
};

function EntryAvatar({
  entry,
  className,
}: {
  entry: ListEntry;
  className?: string;
}) {
  const size = className ?? "size-14";
  return (
    <RemoteAvatar
      src={entry.avatar}
      alt={entry.name}
      className={`${size} shrink-0 rounded-2xl object-cover`}
      fallback={
        <InitialsAvatar name={entry.name} className={`${size} text-lg`} />
      }
    />
  );
}

function EntryMeta({
  entry,
  className,
}: {
  entry: ListEntry;
  className?: string;
}) {
  const campus = campusLabelAr(entry.campus);
  const year = entry.pool_year;
  if (!campus && year == null) return null;

  return (
    <div
      className={
        className ??
        "flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground"
      }
    >
      {campus && (
        <span className="inline-flex items-center gap-1">
          <MapPin className="size-3 shrink-0" />
          <span className="truncate">{campus}</span>
        </span>
      )}
      {year != null && (
        <span className="inline-flex items-center gap-1">
          <Calendar className="size-3 shrink-0" />
          <span>{year}</span>
        </span>
      )}
    </div>
  );
}

export function ListDetail({
  list,
  entries,
  canManage,
  currentMemberId,
}: {
  list: ClubList;
  entries: ListEntry[];
  canManage: boolean;
  currentMemberId: number | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [login, setLogin] = useState("");
  const [result, setResult] = useState<{
    status: "added" | "already" | "confirm";
    profile: ListProfileCard;
  } | null>(null);
  const [removing, setRemoving] = useState<ListEntry | null>(null);
  const [selected, setSelected] = useState<{
    entry: ListEntry;
    mode: "notes" | "priority";
  } | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [years, setYears] = useState<string[]>([]);
  const [campuses, setCampuses] = useState<string[]>([]);
  const [priorities, setPriorities] = useState<string[]>([]);
  const [layout, setLayout] = useState<ViewLayout>("grid");

  const priorityCounts = useMemo(() => {
    const counts: Record<ListEntryPriority, number> = {
      none: 0,
      high: 0,
      medium: 0,
      low: 0,
    };
    for (const entry of entries) counts[entry.priority] += 1;
    return counts;
  }, [entries]);

  const selectedEntry =
    selected != null
      ? (entries.find((entry) => entry.id === selected.entry.id) ??
        selected.entry)
      : null;
  const selectedMode = selected?.mode ?? "notes";

  const yearOptions = useMemo(() => {
    const values = new Set<string>();
    for (const entry of entries) {
      values.add(entry.pool_year != null ? String(entry.pool_year) : "unknown");
    }
    return [...values].sort((a, b) => {
      if (a === "unknown") return 1;
      if (b === "unknown") return -1;
      return Number(b) - Number(a);
    });
  }, [entries]);

  const campusOptions = useMemo(() => {
    const values = new Set<string>();
    for (const entry of entries) {
      values.add(campusLabelAr(entry.campus) ?? "unknown");
    }
    return [...values].sort((a, b) => a.localeCompare(b, "ar"));
  }, [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries
      .filter((entry) => {
        const yearKey =
          entry.pool_year != null ? String(entry.pool_year) : "unknown";
        const campusKey = campusLabelAr(entry.campus) ?? "unknown";
        if (!matchesSelection(years, yearKey)) return false;
        if (!matchesSelection(campuses, campusKey)) return false;
        if (!matchesSelection(priorities, entry.priority)) return false;
        if (!q) return true;
        return (
          entry.name.toLowerCase().includes(q) ||
          entry.login.toLowerCase().includes(q) ||
          yearKey.includes(q) ||
          campusKey.toLowerCase().includes(q) ||
          entry.notes.some((note) => note.body.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        const byPriority =
          PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
        if (byPriority !== 0) return byPriority;
        return b.created_at.localeCompare(a.created_at);
      });
  }, [entries, query, years, campuses, priorities]);

  function onSearch(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const response = await lookupListProfile(list.id, login);
      if (!response.success) {
        toast.error(response.error);
        return;
      }
      setLogin("");
      setResult({
        status: response.status === "already" ? "already" : "confirm",
        profile: response.profile,
      });
    });
  }

  function onConfirmAdd() {
    if (!result || result.status !== "confirm") return;
    const profile = result.profile;
    startTransition(async () => {
      const response = await addListProfile(list.id, profile.login);
      if (!response.success) {
        toast.error(response.error);
        return;
      }
      setResult({ status: response.status, profile: response.profile });
      if (response.status === "added") router.refresh();
    });
  }

  function onRemove() {
    if (!removing) return;
    startTransition(async () => {
      const response = await removeListEntry(list.id, removing.id);
      if (!response.success) {
        toast.error(response.error);
        return;
      }
      toast.success("تمت الإزالة من اللائحة");
      if (selected?.entry.id === removing.id) setSelected(null);
      setRemoving(null);
      router.refresh();
    });
  }

  function itemsFor(entry: ListEntry): KebabMenuItem[] {
    if (!canManage) return [];
    return [
      {
        key: "edit",
        label: "تعديل",
        icon: <Pencil className="size-3.5" />,
        onClick: () => setSelected({ entry, mode: "priority" }),
      },
      {
        key: "remove",
        label: "إزالة",
        icon: <Trash2 className="size-3.5" />,
        variant: "destructive",
        onClick: () => setRemoving(entry),
      },
    ];
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 pb-16 md:gap-10">
      <DashboardHeader
        back={{ href: "/dashboard/lists", label: "اللوائح" }}
        title={list.name}
        description="ابحث عن حساب 42 وأكّد إضافته، ثم رتّب الحسابات حسب الأولوية ودوّن ملاحظات الفريق."
        stats={[
          {
            key: "all",
            label: "الحسابات",
            value: entries.length,
            icon: <Users />,
          },
          ...(["high", "medium", "low"] as const).map((priority) => ({
            key: priority,
            label: `أولوية ${LIST_ENTRY_PRIORITY_LABELS[priority]}`,
            value: priorityCounts[priority],
            icon: <PriorityIcon priority={priority} />,
          })),
        ]}
        statsClassName="grid-cols-2 sm:grid-cols-4"
        activeStats={priorities.length === 0 ? ["all"] : priorities}
        onStatClick={(key) => setPriorities(key === "all" ? [] : [key])}
      >
        {canManage && (
          <form
            onSubmit={onSearch}
            className="flex max-w-xl flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="grid min-w-0 flex-1 gap-2">
              <Label htmlFor="list-login">أضف حساب 42</Label>
              <Input
                id="list-login"
                value={login}
                onChange={(event) => setLogin(event.target.value)}
                placeholder="login"
                dir="ltr"
                required
                autoComplete="off"
                className="h-11 bg-background"
              />
            </div>
            <Button type="submit" disabled={pending}>
              <Search />
              {pending ? "جاري البحث…" : "بحث"}
            </Button>
          </form>
        )}
      </DashboardHeader>

      <DashboardToolbar
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder="ابحث بالاسم أو اللوجين أو الملاحظات…"
        menuTitle="تصفية الحسابات"
        onReset={() => {
          setYears([]);
          setCampuses([]);
          setPriorities([]);
        }}
        groups={[
          {
            title: "الأولوية",
            selected: priorities,
            onChange: setPriorities,
            options: LIST_ENTRY_PRIORITIES.map((priority) => ({
              key: priority,
              label: LIST_ENTRY_PRIORITY_LABELS[priority],
              tone:
                priority === "high"
                  ? ("rose" as const)
                  : priority === "medium"
                    ? ("amber" as const)
                    : priority === "low"
                      ? ("sky" as const)
                      : ("slate" as const),
              icon: <PriorityIcon priority={priority} />,
            })),
          },
          {
            title: "السنة",
            selected: years,
            onChange: setYears,
            options: yearOptions.map((year) => ({
              key: year,
              label: year === "unknown" ? "بدون سنة" : year,
              tone: "sky" as const,
              icon: <Calendar />,
            })),
          },
          {
            title: "الحرم",
            selected: campuses,
            onChange: setCampuses,
            options: campusOptions.map((campus) => ({
              key: campus,
              label: campus === "unknown" ? "بدون حرم" : campus,
              tone: "amber" as const,
              icon: <MapPin />,
            })),
          },
        ]}
        layout={layout}
        onLayoutChange={setLayout}
      />

      {filtered.length > 0 ? (
        layout === "list" ? (
          <ul className="space-y-3">
            {filtered.map((entry) => (
              <li
                key={entry.id}
                className={`relative flex flex-col gap-4 rounded-2xl border border-border/70 bg-background/80 p-4 shadow-[0_4px_24px_-16px_color-mix(in_oklch,var(--foreground)_10%,transparent)] transition-all duration-300 hover:border-primary/35 hover:shadow-[0_22px_60px_-30px_color-mix(in_oklch,var(--primary)_35%,transparent)] motion-safe:hover:-translate-y-1 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
                  openMenuId === entry.id ? "z-50" : "z-0"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelected({ entry, mode: "notes" })}
                  className="flex min-w-0 flex-1 items-center gap-4 rounded-xl text-start focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <EntryAvatar entry={entry} className="size-14" />
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate font-kufam text-lg text-foreground">
                        {entry.name}
                      </h3>
                      <PriorityBadge priority={entry.priority} size="sm" />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <bdi className="text-sm text-muted-foreground">
                        @{entry.login}
                      </bdi>
                      <EntryMeta entry={entry} />
                    </div>
                    <NotesCountChip count={entry.notes.length} size="sm" />
                  </div>
                </button>
                {canManage && (
                  <div className="relative shrink-0 self-end sm:self-center">
                    <ListRowActions
                      items={itemsFor(entry)}
                      open={openMenuId === entry.id}
                      onToggle={() =>
                        setOpenMenuId(openMenuId === entry.id ? null : entry.id)
                      }
                      onClose={() => setOpenMenuId(null)}
                      menuPlacement="up"
                      ariaLabel="خيارات الحساب"
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7 xl:grid-cols-4">
            {filtered.map((entry) => (
              <article
                key={entry.id}
                className={`group relative flex flex-col rounded-3xl border border-border/70 bg-background/80 p-4 shadow-[0_4px_24px_-16px_color-mix(in_oklch,var(--foreground)_10%,transparent)] transition-all duration-300 hover:border-primary/35 hover:shadow-[0_22px_60px_-30px_color-mix(in_oklch,var(--primary)_35%,transparent)] motion-safe:hover:-translate-y-1 ${
                  openMenuId === entry.id ? "z-50" : "z-0"
                }`}
              >
                {canManage && (
                  <div className="absolute end-3 top-3 z-20">
                    <KebabMenu
                      items={itemsFor(entry)}
                      open={openMenuId === entry.id}
                      onToggle={() =>
                        setOpenMenuId(openMenuId === entry.id ? null : entry.id)
                      }
                      onClose={() => setOpenMenuId(null)}
                      placement="down"
                      ariaLabel="خيارات الحساب"
                      buttonClassName="rounded-lg bg-background/80 p-1.5 text-muted-foreground backdrop-blur-sm transition hover:bg-background hover:text-foreground"
                    />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setSelected({ entry, mode: "notes" })}
                  className="flex flex-1 flex-col items-center rounded-2xl px-2 pt-4 pb-2 text-center focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <EntryAvatar entry={entry} className="mb-4 size-20" />
                  <div className="mb-1 flex flex-wrap items-center justify-center gap-2">
                    <h3 className="font-kufam text-xl font-medium text-foreground">
                      {entry.name}
                    </h3>
                    <PriorityBadge priority={entry.priority} />
                  </div>
                  <bdi className="mb-2 text-sm text-muted-foreground">
                    @{entry.login}
                  </bdi>
                  <EntryMeta
                    entry={entry}
                    className="mb-3 flex max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-muted-foreground"
                  />
                  <div className="mb-2 flex flex-wrap items-center justify-center gap-1.5">
                    <NotesCountChip count={entry.notes.length} />
                  </div>
                </button>
              </article>
            ))}
          </div>
        )
      ) : (
        <EmptyState
          size="page"
          icon={<Users />}
          title={entries.length === 0 ? "لا حسابات بعد" : "لا نتائج"}
          description={
            entries.length === 0
              ? "ابحث عن حساب 42 لإضافته إلى هذه اللائحة."
              : "لا يوجد حساب يطابق البحث أو التصفية."
          }
          action={
            entries.length === 0 ? undefined : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setQuery("");
                  setYears([]);
                  setCampuses([]);
                  setPriorities([]);
                }}
              >
                مسح الفلاتر
              </Button>
            )
          }
        />
      )}

      <ProfileResultModal
        open={Boolean(result)}
        status={result?.status ?? "added"}
        profile={result?.profile ?? null}
        pending={pending && result?.status === "confirm"}
        onClose={() => {
          if (!pending) setResult(null);
        }}
        onConfirm={onConfirmAdd}
      />

      {selectedEntry && (
        <ListEntryPanel
          listId={list.id}
          entry={selectedEntry}
          canManage={canManage}
          currentMemberId={currentMemberId}
          mode={selectedMode}
          onClose={() => setSelected(null)}
        />
      )}

      <ConfirmDeleteModal
        open={Boolean(removing)}
        title="إزالة من اللائحة"
        description={
          removing ? `هل تريد إزالة «${removing.name}» من هذه اللائحة؟` : ""
        }
        pending={pending}
        onCancel={() => {
          if (!pending) setRemoving(null);
        }}
        onConfirm={onRemove}
      />
    </div>
  );
}
