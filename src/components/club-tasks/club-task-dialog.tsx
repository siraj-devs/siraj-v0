"use client";

import { setClubTaskStatus } from "@/app/actions/club-tasks";
import {
  CLUB_TASK_STATUS_STYLE,
  ClubTaskDue,
  ClubTaskPriorityIcon,
  ClubTaskStatusBadge,
} from "@/components/club-tasks/club-task-badges";
import { FormDialog } from "@/components/dashboard/form-dialog";
import { FormSection } from "@/components/dashboard/form-section";
import { BADGE_TONE_CLASSES } from "@/components/dashboard/status-badge";
import { PersonAvatar } from "@/components/teams/person-avatar";
import { TeamChip } from "@/components/teams/team-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CLUB_TASK_PRIORITY_LABELS,
  CLUB_TASK_STATUS_LABELS,
  type ClubTask,
  type ClubTaskStatus,
} from "@/lib/club-tasks/types";
import { formatInstant } from "@/lib/course-schedule";
import { memberCountLabel } from "@/lib/teams/types";
import { cn } from "@/lib/utils";
import {
  CircleCheckBig,
  ListChecks,
  Pencil,
  Text,
  UsersRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

/** One task in full, with its status one click away. */
export function ClubTaskDialog({
  task,
  today,
  viewerId,
  onEdit,
  onClose,
}: {
  task: ClubTask;
  today: string;
  viewerId: number;
  onEdit: () => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const awaitingApproval = task.status === "review";
  const canApprove = task.statusOptions.includes("done");

  function onStatus(status: ClubTaskStatus) {
    if (status === task.status) return;
    startTransition(async () => {
      const result = await setClubTaskStatus(task.id, status);
      if (!result.success) {
        toast.error(result.error);
        // Someone else may have changed it.
        router.refresh();
        return;
      }
      toast.success(`الحالة الآن: ${CLUB_TASK_STATUS_LABELS[status]}`);
      router.refresh();
    });
  }

  return (
    <FormDialog
      title={task.title}
      description={
        <span className="flex flex-wrap items-center gap-2">
          <ClubTaskStatusBadge status={task.status} />
          {task.team && <TeamChip team={task.team} />}
          <Badge variant="muted">
            <ClubTaskPriorityIcon priority={task.priority} className="size-3" />
            أولوية {CLUB_TASK_PRIORITY_LABELS[task.priority]}
          </Badge>
          <ClubTaskDue task={task} today={today} />
        </span>
      }
      onClose={onClose}
      pending={pending}
      cancelLabel="إغلاق"
      maxWidthClassName="max-w-lg"
    >
      <FormSection
        icon={<ListChecks />}
        title="الحالة"
        aside={
          task.canManage && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={onEdit}
            >
              <Pencil />
              تعديل المهمة
            </Button>
          )
        }
      >
        {task.statusOptions.length > 0 ? (
          <>
            <div
              role="group"
              aria-label="غيّر الحالة"
              className="grid grid-cols-2 gap-2"
            >
              {task.statusOptions.map((status) => {
                const { tone, icon: Icon } = CLUB_TASK_STATUS_STYLE[status];
                const selected = status === task.status;
                return (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={selected}
                    disabled={pending}
                    onClick={() => onStatus(status)}
                    className={cn(
                      "flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm ring-1 transition-colors ring-inset focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-60",
                      selected
                        ? BADGE_TONE_CLASSES[tone]
                        : "bg-background text-muted-foreground ring-border hover:bg-muted/40 hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden />
                    {CLUB_TASK_STATUS_LABELS[status]}
                  </button>
                );
              })}
            </div>
            {awaitingApproval && canApprove ? (
              <Button
                type="button"
                className="w-full"
                disabled={pending}
                onClick={() => onStatus("done")}
              >
                <CircleCheckBig />
                اعتماد المهمة كمنجزة
              </Button>
            ) : (
              !canApprove && (
                <p className="text-xs leading-6 text-muted-foreground">
                  {awaitingApproval
                    ? "بانتظار أن يعتمدها قائد الفريق أو المالك."
                    : "عندما تنتهي انقلها إلى «بانتظار المراجعة»، ليعتمدها قائد الفريق أو المالك."}
                </p>
              )
            )}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            {task.completedAt
              ? `اعتُمدت في ${formatInstant(task.completedAt)}.`
              : "يغيّر الحالة من كُلّف بالمهمة أو من يديرها."}
          </p>
        )}
      </FormSection>

      <FormSection icon={<Text />} title="الوصف">
        {task.description ? (
          <p className="text-sm leading-7 break-words whitespace-pre-wrap text-foreground/85">
            {task.description}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">بلا وصف.</p>
        )}
      </FormSection>

      <FormSection icon={<UsersRound />} title="المكلّفون">
        {task.assignees.length === 0 && task.hiddenAssignees === 0 ? (
          <p className="text-sm text-muted-foreground">لم تُسند لأحد بعد.</p>
        ) : (
          <ul className="space-y-2">
            {task.assignees.map((person) => (
              <li
                key={person.id}
                className="flex items-center gap-3 rounded-xl border border-border/70 bg-background px-3 py-2"
              >
                <PersonAvatar
                  person={person}
                  className="size-8 rounded-lg text-[11px]"
                />
                <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                  {person.name}
                </span>
                {person.id === viewerId && <Badge variant="muted">أنت</Badge>}
              </li>
            ))}
            {task.hiddenAssignees > 0 && (
              <li className="text-xs text-muted-foreground">
                و{memberCountLabel(task.hiddenAssignees)} من الجنس الآخر.
              </li>
            )}
          </ul>
        )}
      </FormSection>

      <p className="text-xs text-muted-foreground">
        أُنشئت في {formatInstant(task.createdAt)}
      </p>
    </FormDialog>
  );
}
