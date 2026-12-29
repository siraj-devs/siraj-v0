import {
  StatusBadge,
  type BadgeTone,
} from "@/components/dashboard/status-badge";
import {
  CLUB_TASK_PRIORITY_LABELS,
  CLUB_TASK_STATUS_LABELS,
  clubTaskDueState,
  type ClubTask,
  type ClubTaskPriority,
  type ClubTaskStatus,
} from "@/lib/club-tasks/types";
import { formatClassDate } from "@/lib/course-schedule";
import {
  CaretDoubleUpIcon,
  ControlIcon,
  MinusIcon,
  type Icon,
} from "@phosphor-icons/react";
import {
  CalendarClock,
  CalendarDays,
  CalendarX2,
  CircleCheckBig,
  CircleDashed,
  CirclePlay,
  Hourglass,
  type LucideIcon,
} from "lucide-react";

export const CLUB_TASK_STATUS_STYLE: Record<
  ClubTaskStatus,
  { tone: BadgeTone; icon: LucideIcon }
> = {
  todo: { tone: "slate", icon: CircleDashed },
  in_progress: { tone: "sky", icon: CirclePlay },
  review: { tone: "amber", icon: Hourglass },
  done: { tone: "emerald", icon: CircleCheckBig },
};

export function ClubTaskStatusBadge({ status }: { status: ClubTaskStatus }) {
  const { tone, icon: Icon } = CLUB_TASK_STATUS_STYLE[status];
  return (
    <StatusBadge
      size="sm"
      tone={tone}
      icon={<Icon className="size-3" aria-hidden />}
      label={CLUB_TASK_STATUS_LABELS[status]}
    />
  );
}

export const CLUB_TASK_PRIORITY_TONE: Record<ClubTaskPriority, BadgeTone> = {
  high: "rose",
  medium: "amber",
  normal: "slate",
};

/** Flat, one step up, two steps up. */
const PRIORITY_ICON: Record<ClubTaskPriority, Icon> = {
  high: CaretDoubleUpIcon,
  medium: ControlIcon,
  normal: MinusIcon,
};

export function ClubTaskPriorityIcon({
  priority,
  className,
}: {
  priority: ClubTaskPriority;
  className?: string;
}) {
  const Icon = PRIORITY_ICON[priority];
  return <Icon className={className} weight="bold" aria-hidden />;
}

export function ClubTaskPriorityBadge({
  priority,
}: {
  priority: ClubTaskPriority;
}) {
  return (
    <StatusBadge
      size="sm"
      tone={CLUB_TASK_PRIORITY_TONE[priority]}
      icon={<ClubTaskPriorityIcon priority={priority} className="size-3" />}
      label={`أولوية ${CLUB_TASK_PRIORITY_LABELS[priority]}`}
      iconOnly
    />
  );
}

/** When it is due; a chip when that is close or already past. */
export function ClubTaskDue({
  task,
  today,
}: {
  task: Pick<ClubTask, "status" | "dueDate">;
  today: string;
}) {
  if (!task.dueDate) return null;
  const date = formatClassDate(task.dueDate);
  const state = clubTaskDueState(task, today);
  if (state === "late" || state === "today") {
    const Icon = state === "late" ? CalendarX2 : CalendarClock;
    return (
      <StatusBadge
        size="sm"
        tone={state === "late" ? "rose" : "amber"}
        icon={<Icon className="size-3" aria-hidden />}
        label={state === "late" ? `متأخرة، ${date}` : "موعدها اليوم"}
      />
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <CalendarDays className="size-3.5 shrink-0" aria-hidden />
      {state === "tomorrow" ? "غداً" : date}
    </span>
  );
}
