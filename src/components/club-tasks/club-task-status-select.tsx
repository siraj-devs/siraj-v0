"use client";

import { setClubTaskStatus } from "@/app/actions/club-tasks";
import {
  CLUB_TASK_STATUS_STYLE,
  ClubTaskStatusBadge,
} from "@/components/club-tasks/club-task-badges";
import { BADGE_TONE_CLASSES } from "@/components/dashboard/status-badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import {
  CLUB_TASK_STATUS_LABELS,
  type ClubTask,
  type ClubTaskStatus,
} from "@/lib/club-tasks/types";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

/** The status chip. Opens a list of statuses when the viewer can change it. */
export function ClubTaskStatusSelect({
  task,
}: {
  task: Pick<ClubTask, "id" | "title" | "status" | "statusOptions">;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(task.status);
  const { tone, icon: Icon } = CLUB_TASK_STATUS_STYLE[shown];

  if (task.statusOptions.length === 0) {
    return <ClubTaskStatusBadge status={task.status} />;
  }

  function onChange(next: string) {
    const status = next as ClubTaskStatus;
    startTransition(async () => {
      setShown(status);
      const result = await setClubTaskStatus(task.id, status);
      if (!result.success) toast.error(result.error);
      router.refresh();
    });
  }

  return (
    <Select value={shown} onValueChange={onChange} disabled={pending}>
      <SelectTrigger
        aria-label={`حالة ${task.title}: ${CLUB_TASK_STATUS_LABELS[shown]}`}
        title="تغيير الحالة"
        className={cn(
          "h-9 w-auto shrink-0 cursor-pointer gap-1.5 rounded-full border-0 px-3 py-0 text-xs font-medium shadow-none ring-1 transition-shadow ring-inset hover:ring-2 focus-visible:ring-2 disabled:cursor-wait lg:h-7 [&>svg]:size-3",
          BADGE_TONE_CLASSES[tone],
        )}
      >
        {/* SelectTrigger clamps its direct span, so the row needs its own. */}
        <span>
          <span className="flex items-center gap-1.5">
            <Icon className="size-3.5 shrink-0" aria-hidden />
            {CLUB_TASK_STATUS_LABELS[shown]}
          </span>
        </span>
      </SelectTrigger>
      <SelectContent>
        {task.statusOptions.map((status) => {
          const OptionIcon = CLUB_TASK_STATUS_STYLE[status].icon;
          return (
            <SelectItem key={status} value={status}>
              <span className="flex items-center gap-2">
                <OptionIcon
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
                {CLUB_TASK_STATUS_LABELS[status]}
              </span>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
