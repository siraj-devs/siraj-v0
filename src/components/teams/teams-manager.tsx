"use client";

import { deleteTeam } from "@/app/actions/teams";
import { ConfirmDeleteModal } from "@/components/confirm-delete-modal";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { FormDialog } from "@/components/dashboard/form-dialog";
import {
  KebabMenu,
  type KebabMenuItem,
} from "@/components/dashboard/kebab-menu";
import { ListRowActions } from "@/components/dashboard/list-row-actions";
import { SearchFilterBar } from "@/components/dashboard/search-filter-bar";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { EmptyState } from "@/components/empty-state";
import type { ViewLayout } from "@/components/layout-toggle";
import { AvatarStack, PersonAvatar } from "@/components/teams/person-avatar";
import { TeamFormDialog } from "@/components/teams/team-form-dialog";
import { TeamTile } from "@/components/teams/team-mark";
import { Button } from "@/components/ui/button";
import type { ClubPerson } from "@/lib/club-people";
import { CLUB_TASKS_PATH, taskCountLabel } from "@/lib/club-tasks/types";
import { memberCountLabel, type Team } from "@/lib/teams/types";
import { cn } from "@/lib/utils";
import {
  Crown,
  Pencil,
  Plus,
  SquareCheckBig,
  Trash2,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

const CARD =
  "relative border border-border/70 bg-background/80 shadow-[0_4px_24px_-16px_color-mix(in_oklch,var(--foreground)_10%,transparent)] transition-all duration-300 hover:border-primary/35 hover:shadow-[0_22px_60px_-30px_color-mix(in_oklch,var(--primary)_35%,transparent)] motion-safe:hover:-translate-y-1";

const OPEN_BUTTON =
  "text-start focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

function leadsLabel(team: Team) {
  const leads = team.members.filter((member) => member.isLead);
  if (leads.length === 0) return "بلا قائد";
  return leads.map((member) => member.name).join("، ");
}

function TeamLeads({ team }: { team: Team }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
      <Crown className="size-3.5 shrink-0" aria-hidden />
      <span className="sr-only">القيادة:</span>
      <span className="truncate">{leadsLabel(team)}</span>
    </span>
  );
}

export function TeamsManager({
  teams,
  people,
  canManage,
  canOpenTasks,
}: {
  teams: Team[];
  people: ClubPerson[];
  canManage: boolean;
  /** The viewer can open the club tasks page. */
  canOpenTasks: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [layout, setLayout] = useState<ViewLayout>("grid");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [form, setForm] = useState<{ team: Team | null } | null>(null);
  const [viewing, setViewing] = useState<Team | null>(null);
  const [deleting, setDeleting] = useState<Team | null>(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return teams;
    return teams.filter(
      (team) =>
        team.name.toLowerCase().includes(needle) ||
        team.members.some((member) =>
          member.name.toLowerCase().includes(needle),
        ),
    );
  }, [teams, query]);

  const counts = useMemo(() => {
    const members = new Set<number>();
    const leads = new Set<number>();
    for (const team of teams) {
      for (const member of team.members) {
        members.add(member.id);
        if (member.isLead) leads.add(member.id);
      }
    }
    return { members: members.size, leads: leads.size };
  }, [teams]);

  function menuFor(team: Team) {
    return {
      items: [
        {
          key: "edit",
          label: "تعديل",
          icon: <Pencil className="size-3.5" />,
          onClick: () => setForm({ team }),
        },
        {
          key: "delete",
          label: "حذف",
          icon: <Trash2 className="size-3.5" />,
          variant: "destructive",
          onClick: () => setDeleting(team),
        },
      ] satisfies KebabMenuItem[],
      open: openMenuId === team.id,
      onToggle: () => setOpenMenuId(openMenuId === team.id ? null : team.id),
      onClose: () => setOpenMenuId(null),
      ariaLabel: `خيارات ${team.name}`,
    };
  }

  function onDelete() {
    if (!deleting) return;
    startTransition(async () => {
      const result = await deleteTeam(deleting.id);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("تم حذف الفريق");
      setDeleting(null);
      router.refresh();
    });
  }

  const createButton = canManage && (
    <Button onClick={() => setForm({ team: null })}>
      <Plus />
      فريق جديد
    </Button>
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 pb-16 md:gap-10">
      <DashboardHeader
        eyebrow="إدارة الفريق"
        title="الفرق"
        description="وزّع الأعضاء على فرق النادي، وحدّد من يقود كل فريق."
        action={createButton || undefined}
        stats={[
          {
            key: "teams",
            label: "الفرق",
            value: teams.length,
            icon: <UsersRound />,
          },
          {
            key: "members",
            label: "الأعضاء",
            value: counts.members,
            icon: <UsersRound />,
          },
          {
            key: "leads",
            label: "القادة",
            value: counts.leads,
            icon: <Crown />,
          },
        ]}
        statsClassName="grid-cols-3"
      />

      {teams.length > 0 && (
        <SearchFilterBar
          query={query}
          onQueryChange={setQuery}
          searchPlaceholder="ابحث باسم الفريق أو العضو…"
          menuTitle="تصفية الفرق"
          groups={[]}
          onReset={() => {}}
          layout={layout}
          onLayoutChange={setLayout}
        />
      )}

      {filtered.length === 0 ? (
        <EmptyState
          size="page"
          icon={<UsersRound />}
          title={teams.length === 0 ? "لا فرق بعد" : "لا نتائج"}
          description={
            teams.length === 0
              ? canManage
                ? "أنشئ أول فريق وأضف إليه أعضاءه، ثم وزّع عليهم المهام."
                : "تظهر الفرق هنا فور إنشائها."
              : "لا فريق ولا عضو بهذا الاسم."
          }
          action={
            teams.length > 0 ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setQuery("")}
              >
                مسح البحث
              </Button>
            ) : (
              canManage && (
                <Button size="sm" onClick={() => setForm({ team: null })}>
                  <Plus />
                  فريق جديد
                </Button>
              )
            )
          }
        />
      ) : layout === "list" ? (
        <ul className="space-y-3">
          {filtered.map((team) => (
            <li
              key={team.id}
              className={cn(
                CARD,
                "flex items-center gap-4 rounded-2xl p-4 sm:px-5",
              )}
            >
              <button
                type="button"
                onClick={() => setViewing(team)}
                className={cn(
                  OPEN_BUTTON,
                  "flex min-w-0 flex-1 items-center gap-4 rounded-xl",
                )}
              >
                <TeamTile icon={team.icon} tone={team.tone} />
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="block truncate font-kufam text-lg text-foreground">
                    {team.name}
                  </span>
                  <TeamLeads team={team} />
                </span>
                <span className="hidden sm:block">
                  <AvatarStack people={team.members} />
                </span>
              </button>
              {canManage && (
                <div className="shrink-0">
                  <ListRowActions {...menuFor(team)} menuPlacement="down" />
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
          {filtered.map((team) => (
            <li key={team.id} className={cn(CARD, "rounded-3xl")}>
              <button
                type="button"
                onClick={() => setViewing(team)}
                className={cn(
                  OPEN_BUTTON,
                  "flex h-full w-full flex-col rounded-3xl p-5",
                )}
              >
                <TeamTile icon={team.icon} tone={team.tone} />
                <span className="mt-4 mb-1 block font-kufam text-xl leading-8 font-medium break-words text-foreground">
                  {team.name}
                </span>
                <TeamLeads team={team} />
                <span className="mt-auto flex w-full items-center justify-between gap-3 pt-5">
                  <span className="min-w-0 space-y-0.5 text-sm text-muted-foreground">
                    <span className="block">
                      {memberCountLabel(team.members.length)}
                    </span>
                    {team.openTasks > 0 && (
                      <span className="block">
                        {taskCountLabel(team.openTasks)} قيد العمل
                      </span>
                    )}
                  </span>
                  <AvatarStack people={team.members} />
                </span>
              </button>
              {canManage && (
                <div className="absolute end-3 top-3">
                  <KebabMenu {...menuFor(team)} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {viewing && (
        <FormDialog
          title={viewing.name}
          description={memberCountLabel(viewing.members.length)}
          media={
            <TeamTile
              icon={viewing.icon}
              tone={viewing.tone}
              className="size-14 rounded-2xl [&_svg]:size-6"
            />
          }
          onClose={() => setViewing(null)}
          cancelLabel="إغلاق"
        >
          {viewing.members.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              لا أعضاء في هذا الفريق بعد.
            </p>
          ) : (
            <ul className="space-y-2">
              {viewing.members.map((member) => (
                <li
                  key={member.id}
                  className="flex items-center gap-3 rounded-2xl border border-border/70 px-3 py-2.5"
                >
                  <PersonAvatar person={member} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                    {member.name}
                  </span>
                  {member.isLead && (
                    <StatusBadge
                      size="sm"
                      tone="amber"
                      icon={<Crown className="size-3" aria-hidden />}
                      label="قائد"
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
          {canOpenTasks && (
            <Button asChild variant="outline" className="w-full">
              <Link href={`${CLUB_TASKS_PATH}?team=${viewing.id}`}>
                <SquareCheckBig />
                مهام الفريق
              </Link>
            </Button>
          )}
        </FormDialog>
      )}

      {form && (
        <TeamFormDialog
          team={form.team}
          people={people}
          onClose={() => setForm(null)}
        />
      )}

      <ConfirmDeleteModal
        open={deleting != null}
        title="حذف الفريق"
        description={
          deleting
            ? `هل تريد حذف «${deleting.name}»؟ يبقى أعضاؤه في النادي، وتبقى مهامه بلا فريق.`
            : ""
        }
        pending={pending}
        onCancel={() => {
          if (!pending) setDeleting(null);
        }}
        onConfirm={onDelete}
      />
    </div>
  );
}
