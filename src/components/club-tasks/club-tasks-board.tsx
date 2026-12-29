"use client";

import { deleteClubTask } from "@/app/actions/club-tasks";
import {
  CLUB_TASK_PRIORITY_TONE,
  CLUB_TASK_STATUS_STYLE,
  ClubTaskDue,
  ClubTaskPriorityBadge,
  ClubTaskPriorityIcon,
} from "@/components/club-tasks/club-task-badges";
import { ClubTaskDialog } from "@/components/club-tasks/club-task-dialog";
import { ClubTaskFormDialog } from "@/components/club-tasks/club-task-form-dialog";
import { ClubTaskStatusSelect } from "@/components/club-tasks/club-task-status-select";
import { ConfirmDeleteModal } from "@/components/confirm-delete-modal";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import {
  KebabMenu,
  type KebabMenuItem,
} from "@/components/dashboard/kebab-menu";
import { ListRowActions } from "@/components/dashboard/list-row-actions";
import {
  matchesSelection,
  SearchFilterBar,
} from "@/components/dashboard/search-filter-bar";
import { EmptyState } from "@/components/empty-state";
import type { ViewLayout } from "@/components/layout-toggle";
import { AvatarStack } from "@/components/teams/person-avatar";
import { TEAM_ICON_OPTIONS, TeamChip } from "@/components/teams/team-mark";
import { Button } from "@/components/ui/button";
import {
  CLUB_TASK_PRIORITIES,
  CLUB_TASK_PRIORITY_LABELS,
  CLUB_TASK_STATUS_LABELS,
  CLUB_TASK_STATUSES,
  isClubTaskLate,
  taskCountLabel,
  type ClubTask,
  type ClubTaskBoard,
  type ClubTaskStatus,
} from "@/lib/club-tasks/types";
import type { TeamRef } from "@/lib/teams/types";
import { cn } from "@/lib/utils";
import {
  CalendarX2,
  CircleCheckBig,
  Globe,
  Hourglass,
  ListTodo,
  Pencil,
  Plus,
  SquareCheckBig,
  Trash2,
  UserRound,
  UserRoundX,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";

const CARD =
  "relative border border-border/70 bg-background/80 shadow-[0_4px_24px_-16px_color-mix(in_oklch,var(--foreground)_10%,transparent)] transition-all duration-300 hover:border-primary/35 hover:shadow-[0_22px_60px_-30px_color-mix(in_oklch,var(--primary)_35%,transparent)] motion-safe:hover:-translate-y-1";

/** The title opens the task, and stretches over the whole card. */
const OPEN_BUTTON =
  "text-start after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring";

/** Filter keys for tasks without a team or an assignee. */
const NONE = "none";

type StatKey = "open" | "late" | "review" | "done";

/** Above the card's stretched title button, so the status stays clickable. */
function TaskMeta({ task, today }: { task: ClubTask; today: string }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2 [&>button]:relative [&>button]:z-10">
      <ClubTaskStatusSelect task={task} />
      <ClubTaskPriorityBadge priority={task.priority} />
      {task.team && <TeamChip team={task.team} />}
      <ClubTaskDue task={task} today={today} />
    </div>
  );
}

/**
 * Club tasks with filters and dialogs. Used by the dashboard for every task and
 * by the portal for the member's own; what each task allows comes with it.
 */
export function ClubTasksBoard({
  board,
  eyebrow,
  title,
  description,
  emptyDescription,
  initialTeamId,
  tabs,
}: {
  board: ClubTaskBoard;
  eyebrow: string;
  title: string;
  description: string;
  /** Under "لا مهام بعد". */
  emptyDescription: string;
  /** Start filtered on this team (`?team=`). */
  initialTeamId?: string;
  /** Navigation shown above the header. */
  tabs?: ReactNode;
}) {
  const router = useRouter();
  const { tasks, teams, people, today, viewerId } = board;
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [layout, setLayout] = useState<ViewLayout>("list");
  // Nothing picked means every unfinished task.
  const [statuses, setStatuses] = useState<string[]>([]);
  const [lateOnly, setLateOnly] = useState(false);
  const [priorities, setPriorities] = useState<string[]>([]);
  const [teamFilter, setTeamFilter] = useState<string[]>(
    initialTeamId ? [initialTeamId] : [],
  );
  const [personFilter, setPersonFilter] = useState<string[]>([]);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [form, setForm] = useState<{ task: ClubTask | null } | null>(null);
  const [deleting, setDeleting] = useState<ClubTask | null>(null);

  const canCreate = people != null || teams.length > 0;
  // By id, so the dialog follows the refreshed data.
  const viewing = tasks.find((task) => task.id === viewingId) ?? null;

  const counts = useMemo(() => {
    const open = tasks.filter((task) => task.status !== "done");
    return {
      open: open.length,
      late: open.filter((task) => isClubTaskLate(task, today)).length,
      review: open.filter((task) => task.status === "review").length,
      done: tasks.length - open.length,
    };
  }, [tasks, today]);

  /** Teams and people that appear in the tasks, for the filters. */
  const options = useMemo(() => {
    const teamMap = new Map<string, TeamRef>();
    const personMap = new Map<number, string>();
    for (const task of tasks) {
      if (task.team) teamMap.set(task.team.id, task.team);
      for (const person of task.assignees)
        personMap.set(person.id, person.name);
    }
    return {
      teams: [...teamMap.values()].sort((a, b) =>
        a.name.localeCompare(b.name, "ar"),
      ),
      people: [...personMap].sort(
        ([aId, a], [bId, b]) =>
          Number(bId === viewerId) - Number(aId === viewerId) ||
          a.localeCompare(b, "ar"),
      ),
      teamless: tasks.some((task) => !task.team),
      unassigned: tasks.some(
        (task) => task.assignees.length === 0 && task.hiddenAssignees === 0,
      ),
    };
  }, [tasks, viewerId]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return tasks.filter((task) => {
      if (lateOnly) {
        if (!isClubTaskLate(task, today)) return false;
      } else if (statuses.length === 0) {
        if (task.status === "done") return false;
      } else if (!statuses.includes(task.status)) {
        return false;
      }
      if (!matchesSelection(priorities, task.priority)) return false;
      if (!matchesSelection(teamFilter, task.team?.id ?? NONE)) return false;
      if (personFilter.length > 0) {
        const unassigned =
          task.assignees.length === 0 && task.hiddenAssignees === 0;
        const keys = unassigned
          ? [NONE]
          : task.assignees.map((person) => String(person.id));
        if (!keys.some((key) => personFilter.includes(key))) return false;
      }
      if (!needle) return true;
      return [
        task.title,
        task.description,
        task.team?.name ?? "",
        ...task.assignees.map((person) => person.name),
      ].some((text) => text.toLowerCase().includes(needle));
    });
  }, [
    tasks,
    today,
    query,
    statuses,
    lateOnly,
    priorities,
    teamFilter,
    personFilter,
  ]);

  const activeStat: StatKey | null = lateOnly
    ? "late"
    : statuses.length === 0
      ? "open"
      : statuses.length === 1 &&
          (statuses[0] === "review" || statuses[0] === "done")
        ? statuses[0]
        : null;

  function onStat(key: StatKey) {
    setLateOnly(key === "late");
    setStatuses(key === "review" || key === "done" ? [key] : []);
  }

  function resetFilters() {
    setStatuses([]);
    setLateOnly(false);
    setPriorities([]);
    setTeamFilter([]);
    setPersonFilter([]);
  }

  const filtering =
    query.trim() !== "" ||
    lateOnly ||
    statuses.length +
      priorities.length +
      teamFilter.length +
      personFilter.length >
      0;

  function menuFor(task: ClubTask) {
    return {
      items: [
        {
          key: "edit",
          label: "تعديل",
          icon: <Pencil className="size-3.5" />,
          onClick: () => setForm({ task }),
        },
        {
          key: "delete",
          label: "حذف",
          icon: <Trash2 className="size-3.5" />,
          variant: "destructive",
          onClick: () => setDeleting(task),
        },
      ] satisfies KebabMenuItem[],
      open: openMenuId === task.id,
      onToggle: () => setOpenMenuId(openMenuId === task.id ? null : task.id),
      onClose: () => setOpenMenuId(null),
      ariaLabel: `خيارات ${task.title}`,
    };
  }

  function onDelete() {
    if (!deleting) return;
    startTransition(async () => {
      const result = await deleteClubTask(deleting.id);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("تم حذف المهمة");
      setDeleting(null);
      router.refresh();
    });
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 pb-16 md:gap-10">
      {tabs}
      <DashboardHeader<StatKey>
        eyebrow={eyebrow}
        title={title}
        description={description}
        action={
          canCreate && (
            <Button onClick={() => setForm({ task: null })}>
              <Plus />
              مهمة جديدة
            </Button>
          )
        }
        stats={[
          {
            key: "open",
            label: "المفتوحة",
            value: counts.open,
            icon: <ListTodo />,
          },
          {
            key: "late",
            label: "المتأخرة",
            value: counts.late,
            icon: <CalendarX2 />,
            valueClassName: counts.late > 0 ? "text-rose-700" : undefined,
          },
          {
            key: "review",
            label: "بانتظار المراجعة",
            value: counts.review,
            icon: <Hourglass />,
          },
          {
            key: "done",
            label: "المنجزة",
            value: counts.done,
            icon: <CircleCheckBig />,
          },
        ]}
        statsClassName="grid-cols-2 sm:grid-cols-4"
        activeStat={activeStat}
        onStatClick={onStat}
      />

      {tasks.length > 0 && (
        <SearchFilterBar
          query={query}
          onQueryChange={setQuery}
          searchPlaceholder="ابحث بالعنوان أو الفريق أو الاسم…"
          menuTitle="تصفية المهام"
          onReset={resetFilters}
          layout={layout}
          onLayoutChange={setLayout}
          extra={
            <p
              className="text-sm whitespace-nowrap text-muted-foreground"
              aria-live="polite"
            >
              {taskCountLabel(filtered.length)}
            </p>
          }
          groups={[
            {
              title: "الحالة",
              selected: statuses,
              onChange: (next) => {
                setLateOnly(false);
                setStatuses(next);
              },
              options: CLUB_TASK_STATUSES.map((status: ClubTaskStatus) => {
                const { tone, icon: Icon } = CLUB_TASK_STATUS_STYLE[status];
                return {
                  key: status,
                  label: CLUB_TASK_STATUS_LABELS[status],
                  tone,
                  icon: <Icon />,
                };
              }),
            },
            {
              title: "الأولوية",
              selected: priorities,
              onChange: setPriorities,
              options: CLUB_TASK_PRIORITIES.map((priority) => ({
                key: priority,
                label: CLUB_TASK_PRIORITY_LABELS[priority],
                tone: CLUB_TASK_PRIORITY_TONE[priority],
                icon: <ClubTaskPriorityIcon priority={priority} />,
              })),
            },
            {
              title: "الفريق",
              selected: teamFilter,
              onChange: setTeamFilter,
              options: [
                ...options.teams.map((team) => {
                  const Icon = TEAM_ICON_OPTIONS[team.icon].icon;
                  return {
                    key: team.id,
                    label: team.name,
                    tone: team.tone,
                    icon: <Icon />,
                  };
                }),
                ...(options.teamless
                  ? [
                      {
                        key: NONE,
                        label: "بلا فريق",
                        tone: "slate" as const,
                        icon: <Globe />,
                      },
                    ]
                  : []),
              ],
            },
            {
              title: "المكلّف",
              selected: personFilter,
              onChange: setPersonFilter,
              options: [
                ...options.people.map(([id, name]) => ({
                  key: String(id),
                  label: id === viewerId ? "أنا" : name,
                  tone: "slate" as const,
                  icon: <UserRound />,
                })),
                ...(options.unassigned
                  ? [
                      {
                        key: NONE,
                        label: "بلا مكلّف",
                        tone: "amber" as const,
                        icon: <UserRoundX />,
                      },
                    ]
                  : []),
              ],
            },
          ]}
        />
      )}

      {filtered.length === 0 ? (
        <EmptyState
          size="page"
          icon={<SquareCheckBig />}
          title={
            tasks.length === 0
              ? "لا مهام بعد"
              : filtering
                ? "لا نتائج"
                : "لا مهام مفتوحة"
          }
          description={
            tasks.length === 0
              ? emptyDescription
              : filtering
                ? "لا مهمة تطابق البحث أو التصفية."
                : "أُنجزت كل المهام. تجدها تحت «المنجزة»."
          }
          action={
            tasks.length === 0
              ? canCreate && (
                  <Button size="sm" onClick={() => setForm({ task: null })}>
                    <Plus />
                    مهمة جديدة
                  </Button>
                )
              : filtering && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setQuery("");
                      resetFilters();
                    }}
                  >
                    مسح الفلاتر
                  </Button>
                )
          }
        />
      ) : layout === "list" ? (
        <ul className="space-y-3">
          {filtered.map((task) => (
            <li
              key={task.id}
              className={cn(
                CARD,
                "flex items-start gap-3 rounded-2xl p-4 sm:items-center sm:gap-4 sm:px-5",
              )}
            >
              <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
                <div className="min-w-0 flex-1 space-y-2">
                  <button
                    type="button"
                    onClick={() => setViewingId(task.id)}
                    className={cn(
                      OPEN_BUTTON,
                      "block w-full font-kufam text-lg leading-7 break-words after:rounded-2xl",
                      task.status === "done"
                        ? "text-muted-foreground"
                        : "text-foreground",
                    )}
                  >
                    {task.title}
                  </button>
                  <TaskMeta task={task} today={today} />
                </div>
                <AvatarStack
                  people={task.assignees}
                  hidden={task.hiddenAssignees}
                />
              </div>
              {task.canManage && (
                <div className="relative z-10 shrink-0">
                  <ListRowActions {...menuFor(task)} menuPlacement="down" />
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
          {filtered.map((task) => (
            <li
              key={task.id}
              className={cn(CARD, "flex flex-col rounded-3xl p-5")}
            >
              <button
                type="button"
                onClick={() => setViewingId(task.id)}
                className={cn(
                  OPEN_BUTTON,
                  "block w-full font-kufam text-xl leading-8 font-medium break-words after:rounded-3xl",
                  task.canManage && "pe-9",
                  task.status === "done"
                    ? "text-muted-foreground"
                    : "text-foreground",
                )}
              >
                {task.title}
              </button>
              {task.description && (
                <p className="mt-2 line-clamp-2 text-sm leading-7 text-foreground/65">
                  {task.description}
                </p>
              )}
              <div className="mt-auto flex w-full items-end justify-between gap-3 pt-5">
                <TaskMeta task={task} today={today} />
                <AvatarStack
                  people={task.assignees}
                  hidden={task.hiddenAssignees}
                  max={2}
                />
              </div>
              {task.canManage && (
                <div className="absolute end-3 top-3 z-10">
                  <KebabMenu {...menuFor(task)} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {viewing && !form && (
        <ClubTaskDialog
          task={viewing}
          today={today}
          viewerId={viewerId}
          onEdit={() => setForm({ task: viewing })}
          onClose={() => setViewingId(null)}
        />
      )}

      {form && (
        <ClubTaskFormDialog
          task={form.task}
          teams={teams}
          people={people}
          defaultTeamId={teamFilter.length === 1 ? teamFilter[0] : undefined}
          onClose={() => setForm(null)}
        />
      )}

      <ConfirmDeleteModal
        open={deleting != null}
        title="حذف المهمة"
        description={
          deleting
            ? `هل تريد حذف «${deleting.title}»؟ لا يمكن التراجع عن ذلك.`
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
