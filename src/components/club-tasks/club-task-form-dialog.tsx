"use client";

import { saveClubTask } from "@/app/actions/club-tasks";
import { ClubTaskPriorityIcon } from "@/components/club-tasks/club-task-badges";
import { FormDialog } from "@/components/dashboard/form-dialog";
import { FormSection } from "@/components/dashboard/form-section";
import { SegmentedChoiceField } from "@/components/dashboard/segmented-choice-field";
import { PeoplePicker } from "@/components/teams/people-picker";
import { TEAM_ICON_OPTIONS } from "@/components/teams/team-mark";
import { Input } from "@/components/ui/input";
import { Label, REQUIRED_MARK } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ClubPerson } from "@/lib/club-people";
import {
  CLUB_TASK_PRIORITY_LABELS,
  type ClubTask,
  type ClubTaskPriority,
  type ClubTaskTeam,
} from "@/lib/club-tasks/types";
import { memberCountLabel } from "@/lib/teams/types";
import { Globe, SquareCheckBig, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

/** `Select` items can't be empty: stands for a task of the whole club. */
const NO_TEAM = "none";

const PRIORITY_ACTIVE: Record<ClubTaskPriority, string> = {
  high: "border-rose-400/50 bg-rose-50 text-rose-900",
  medium: "border-amber-400/50 bg-amber-50 text-amber-950",
  normal: "border-foreground/25 bg-muted text-foreground",
};

/** Create a task, or edit the given one. */
export function ClubTaskFormDialog({
  task,
  teams,
  people,
  defaultTeamId,
  onClose,
}: {
  task: ClubTask | null;
  teams: ClubTaskTeam[];
  /** Null when the viewer can only make tasks for the teams they lead. */
  people: ClubPerson[] | null;
  defaultTeamId?: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [priority, setPriority] = useState<ClubTaskPriority>(
    task?.priority ?? "normal",
  );
  const [dueDate, setDueDate] = useState(task?.dueDate ?? "");
  const [teamKey, setTeamKey] = useState(() => {
    if (task) return task.team?.id ?? NO_TEAM;
    if (defaultTeamId && teams.some((team) => team.id === defaultTeamId)) {
      return defaultTeamId;
    }
    if (people) return NO_TEAM;
    return teams[0]?.id ?? NO_TEAM;
  });
  const [assigneeIds, setAssigneeIds] = useState(
    () => task?.assignees.map((person) => person.id) ?? [],
  );

  const candidates = useMemo(() => {
    const team = teams.find((item) => item.id === teamKey);
    const base: ClubPerson[] = team ? team.members : (people ?? []);
    // Someone who already has the task stays pickable after leaving the team.
    const keepsTeam = teamKey === (task?.team?.id ?? NO_TEAM);
    const kept = keepsTeam
      ? (task?.assignees ?? []).filter(
          (person) => !base.some((item) => item.id === person.id),
        )
      : [];
    return [...base, ...kept];
  }, [teams, people, teamKey, task]);

  function onTeamChange(next: string) {
    setTeamKey(next);
    const team = teams.find((item) => item.id === next);
    const allowed = new Set(
      (team ? team.members : (people ?? [])).map((person) => person.id),
    );
    setAssigneeIds((current) => current.filter((id) => allowed.has(id)));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await saveClubTask({
        id: task?.id,
        title,
        description,
        priority,
        dueDate,
        teamId: teamKey === NO_TEAM ? null : teamKey,
        assigneeIds,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(task ? "تم حفظ المهمة" : "تم إنشاء المهمة");
      onClose();
      router.refresh();
    });
  }

  return (
    <FormDialog
      title={task ? "تعديل المهمة" : "مهمة جديدة"}
      description="حدّد المطلوب، ومتى، ومن يتكفّل به."
      onClose={onClose}
      onSubmit={onSubmit}
      pending={pending}
      submitLabel={task ? "حفظ" : "إنشاء"}
      maxWidthClassName="max-w-lg"
    >
      <FormSection icon={<SquareCheckBig />} title="المهمة">
        <div className="grid gap-2">
          <Label htmlFor="club-task-title" className={REQUIRED_MARK}>
            العنوان
          </Label>
          <Input
            id="club-task-title"
            required
            autoFocus
            maxLength={140}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="مثلاً: تصميم ملصق الأمسية القادمة"
            className="bg-background"
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="club-task-description">الوصف</Label>
          <Textarea
            id="club-task-description"
            maxLength={3000}
            rows={4}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="التفاصيل والروابط وما يُنتظر تسليمه…"
            className="bg-background leading-7"
          />
        </div>
        <SegmentedChoiceField
          legend="الأولوية"
          name="club-task-priority"
          columns={3}
          value={priority}
          onChange={setPriority}
          options={(["normal", "medium", "high"] as const).map((value) => ({
            value,
            label: CLUB_TASK_PRIORITY_LABELS[value],
            icon: <ClubTaskPriorityIcon priority={value} />,
            activeClassName: PRIORITY_ACTIVE[value],
          }))}
        />
        <div className="grid gap-2">
          <Label htmlFor="club-task-due">تاريخ الاستحقاق</Label>
          <Input
            id="club-task-due"
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
            className="bg-background sm:max-w-52"
          />
        </div>
      </FormSection>

      <FormSection
        icon={<UsersRound />}
        title="التكليف"
        aside={
          assigneeIds.length > 0 && (
            <span className="shrink-0 text-xs text-muted-foreground">
              {memberCountLabel(assigneeIds.length)}
            </span>
          )
        }
      >
        <div className="grid gap-2">
          <Label htmlFor="club-task-team">الفريق</Label>
          <Select value={teamKey} onValueChange={onTeamChange}>
            <SelectTrigger id="club-task-team" className="bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {people && (
                <SelectItem value={NO_TEAM}>
                  <span className="flex items-center gap-2">
                    <Globe
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                    النادي كله (بلا فريق)
                  </span>
                </SelectItem>
              )}
              {teams.map((team) => {
                const Icon = TEAM_ICON_OPTIONS[team.icon].icon;
                return (
                  <SelectItem key={team.id} value={team.id}>
                    <span className="flex items-center gap-2">
                      <Icon
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                      {team.name}
                    </span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2" role="group" aria-label="المكلّفون">
          <p className="text-sm leading-none font-medium">المكلّفون</p>
          <PeoplePicker
            key={teamKey}
            people={candidates}
            selectedIds={assigneeIds}
            onChange={setAssigneeIds}
            emptyText={
              teamKey === NO_TEAM
                ? "لا أحد دوره مالك أو مشرف أو عضو."
                : "لا أحد في هذا الفريق دوره مالك أو مشرف أو عضو."
            }
          />
          {task != null && task.hiddenAssignees > 0 && (
            <p className="text-xs text-muted-foreground">
              المهمة مسندة أيضاً إلى {memberCountLabel(task.hiddenAssignees)} من
              الجنس الآخر، ولا يغيّرهم الحفظ ما لم تنقلها إلى فريق ليسوا فيه.
            </p>
          )}
        </div>
      </FormSection>
    </FormDialog>
  );
}
