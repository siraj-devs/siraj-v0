"use client";

import {
  saveClassTask,
  setClassTaskActive,
} from "@/app/actions/class-tasks";
import { ConfirmDeleteModal } from "@/components/confirm-delete-modal";
import { FormDialog } from "@/components/dashboard/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  addCalendarDays,
  formatArabicDayMonth,
  formatTaskTime,
  weekdayIndex,
} from "@/lib/tasks/dates";
import {
  WEEKDAYS,
  describeRecurrence,
  normalizeRecurrence,
  recurrencePreview,
  validateClassTaskInput,
  isTaskDueOn,
} from "@/lib/tasks/recurrence";
import type { ClassTask, TaskCompletion, TaskRecurrence } from "@/lib/tasks/types";
import { cn } from "@/lib/utils";
import { Check, ClipboardList, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";

type LessonOption = { id: number; title: string };
type StudentOption = { id: number; name: string };

type Draft = {
  title: string;
  description: string;
  lessonId: number | null;
  recurrence: TaskRecurrence;
  weekdays: number[];
  dueDate: string;
  startDate: string;
  endDate: string;
  dueTime: string;
};

const EMPTY_DRAFT: Draft = {
  title: "",
  description: "",
  lessonId: null,
  recurrence: "once",
  weekdays: [],
  dueDate: "",
  startDate: "",
  endDate: "",
  dueTime: "",
};

export function ClassTasksPanel({
  courseId,
  classId,
  today,
  lessons,
  students,
  tasks,
  recentCompletions,
  tasksWithCompletions,
  unavailable,
}: {
  courseId: number;
  classId: number | null;
  today: string;
  lessons: LessonOption[];
  students: StudentOption[];
  tasks: ClassTask[];
  recentCompletions: TaskCompletion[];
  tasksWithCompletions: string[];
  unavailable: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ClassTask | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [attempted, setAttempted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deactivating, setDeactivating] = useState<ClassTask | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);

  const classTasks = tasks.filter((task) => task.class_id === classId);
  const completionIds = new Set(tasksWithCompletions);
  const selected =
    classTasks.find((task) => task.id === selectedId) ?? null;

  function patch(partial: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...partial }));
  }

  function openCreate() {
    setEditing(null);
    setDraft(EMPTY_DRAFT);
    setAttempted(false);
    setFormError(null);
    setOpen(true);
  }

  function openEdit(task: ClassTask) {
    setEditing(task);
    setDraft({
      title: task.title,
      description: task.description ?? "",
      lessonId: task.lesson_id,
      recurrence: task.recurrence,
      weekdays: task.weekdays ? [...task.weekdays] : [],
      dueDate: task.due_date ?? "",
      startDate: task.start_date ?? "",
      endDate: task.end_date ?? "",
      dueTime: formatTaskTime(task.due_time) ?? "",
    });
    setAttempted(false);
    setFormError(null);
    setOpen(true);
  }

  function closeForm() {
    if (pending) return;
    setOpen(false);
    setEditing(null);
  }

  const previewInput = {
    ...draft,
    title: draft.title.trim() || "مهمة",
    allowedLessonIds: lessons.map((lesson) => lesson.id),
  };
  const previewValidation = validateClassTaskInput(previewInput);
  const preview = previewValidation.ok
    ? recurrencePreview(
        { ...previewValidation.value, is_active: true },
        today,
      )
    : null;
  const scheduleWarning =
    editing != null &&
    completionIds.has(editing.id) &&
    draftScheduleDiffers(editing, draft);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (classId == null) return;
    setAttempted(true);
    const validation = validateClassTaskInput({
      ...draft,
      allowedLessonIds: lessons.map((lesson) => lesson.id),
    });
    if (!validation.ok) {
      setFormError(validation.error);
      return;
    }
    setFormError(null);
    startTransition(async () => {
      const result = await saveClassTask({
        ...draft,
        courseId,
        classId,
        taskId: editing?.id ?? null,
        allowedLessonIds: lessons.map((lesson) => lesson.id),
      });
      if (!result.success) {
        setFormError(result.error);
        toast.error(result.error);
        return;
      }
      toast.success(editing ? "تم تعديل المهمة" : "تمت إضافة المهمة");
      setOpen(false);
      setEditing(null);
      router.refresh();
    });
  }

  function onToggleActive(task: ClassTask, isActive: boolean) {
    if (classId == null) return;
    setPendingTaskId(task.id);
    startTransition(async () => {
      const result = await setClassTaskActive({
        courseId,
        classId,
        taskId: task.id,
        isActive,
      });
      setPendingTaskId(null);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      router.refresh();
    });
  }

  function onDeactivate() {
    if (!deactivating || classId == null) return;
    setPendingTaskId(deactivating.id);
    startTransition(async () => {
      const result = await setClassTaskActive({
        courseId,
        classId,
        taskId: deactivating.id,
        isActive: false,
      });
      setPendingTaskId(null);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("تم إيقاف المهمة");
      setDeactivating(null);
      router.refresh();
    });
  }

  const daily =
    draft.recurrence === "weekly" &&
    normalizeRecurrence({ recurrence: "weekly", weekdays: draft.weekdays }).isDaily;

  return (
    <section className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-kufam text-xl font-semibold text-foreground">
            المهام
          </h3>
          <p className="text-sm text-muted-foreground">
            مهمة واحدة لكل الملتحقين بهذه الدفعة. الإيقاف يخفي المهمة ولا يحذف الإنجازات.
          </p>
        </div>
        <Button
          type="button"
          onClick={openCreate}
          className="gap-2"
          disabled={classId == null}
        >
          <Plus className="size-4" />
          مهمة جديدة
        </Button>
      </div>

      {unavailable && (
        <p role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          تعذر تحميل المهام. تأكد من تطبيق ترحيل قاعدة البيانات ثم أعد المحاولة.
        </p>
      )}

      {classId == null ? (
        <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          اختر دفعة لإدارة مهامها.
        </p>
      ) : classTasks.length > 0 ? (
        <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border/70 bg-background/70">
          {classTasks.map((task) => {
            const time = formatTaskTime(task.due_time);
            const active = task.is_active;
            return (
              <li
                key={task.id}
                className={cn(
                  "flex min-w-0 flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center",
                  selectedId === task.id && "bg-primary/5",
                )}
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-foreground">
                    {task.title}
                    {!active && (
                      <span className="ms-2 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                        موقوفة
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {describeRecurrence(task)}
                    {time ? ` · ${time}` : ""}
                  </p>
                  {dateLine(task) && (
                    <p className="text-xs text-muted-foreground">{dateLine(task)}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Switch
                    checked={active}
                    disabled={pending && pendingTaskId === task.id}
                    onCheckedChange={(checked) => onToggleActive(task, checked)}
                    aria-label={active ? `إيقاف ${task.title}` : `تفعيل ${task.title}`}
                  />
                  <Button
                    type="button"
                    variant={selectedId === task.id ? "default" : "outline"}
                    size="sm"
                    onClick={() =>
                      setSelectedId((current) =>
                        current === task.id ? null : task.id,
                      )
                    }
                  >
                    <ClipboardList className="size-4" />
                    السجل
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`تعديل ${task.title}`}
                    onClick={() => openEdit(task)}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  {active && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`إيقاف ${task.title}`}
                      onClick={() => setDeactivating(task)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border px-6 py-16 text-center">
          <p className="font-kufam text-lg text-foreground">لا مهام في هذه الدفعة</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            أضف مهمة لمرة واحدة، أو أياماً محددة، أو كل يوم.
          </p>
        </div>
      )}

      {selected && classId != null && (
        <CompletionGrid
          task={selected}
          today={today}
          students={students}
          completions={recentCompletions.filter(
            (row) => row.task_id === selected.id,
          )}
        />
      )}

      {open && classId != null && (
        <FormDialog
          title={editing ? "تعديل المهمة" : "مهمة جديدة"}
          description="المهمة واحدة لكل طلاب الدفعة."
          onClose={closeForm}
          onSubmit={onSubmit}
          pending={pending}
          submitLabel={editing ? "حفظ" : "إضافة"}
          maxWidthClassName="max-w-xl"
        >
          <div className="space-y-2">
            <Label htmlFor="task-title" className="after:ms-0.5 after:text-destructive after:content-['*']">
              العنوان
            </Label>
            <Input
              id="task-title"
              value={draft.title}
              onChange={(event) => patch({ title: event.target.value })}
            />
            {attempted && formError === "العنوان مطلوب" && (
              <p className="text-sm text-destructive">{formError}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="task-description">الوصف</Label>
            <Textarea
              id="task-description"
              value={draft.description}
              onChange={(event) => patch({ description: event.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>الدرس</Label>
            <Select
              value={draft.lessonId == null ? "none" : String(draft.lessonId)}
              onValueChange={(value) =>
                patch({ lessonId: value === "none" ? null : Number(value) })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="بدون ربط بدرس" />
              </SelectTrigger>
              <SelectContent className="z-[80]">
                <SelectItem value="none">بدون ربط بدرس</SelectItem>
                {lessons.map((lesson) => (
                  <SelectItem key={lesson.id} value={String(lesson.id)}>
                    {lesson.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>التكرار</Label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["once", "مرة واحدة"],
                  ["weekly", "متكررة"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={draft.recurrence === value}
                  onClick={() => patch({ recurrence: value })}
                  className={cn(
                    "min-h-11 rounded-xl border text-sm font-medium",
                    draft.recurrence === value
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {draft.recurrence === "once" ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="task-due">تاريخ الاستحقاق</Label>
                <Input
                  id="task-due"
                  type="date"
                  dir="ltr"
                  className="text-start"
                  value={draft.dueDate}
                  onChange={(event) => patch({ dueDate: event.target.value })}
                />
              </div>
              <TimeField
                value={draft.dueTime}
                onChange={(dueTime) => patch({ dueTime })}
              />
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>أيام الأسبوع</Label>
                <button
                  type="button"
                  aria-pressed={daily}
                  onClick={() =>
                    patch({ weekdays: WEEKDAYS.map((day) => day.value) })
                  }
                  className={cn(
                    "min-h-11 rounded-full border px-3 text-sm",
                    daily
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground",
                  )}
                >
                  كل يوم
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {WEEKDAYS.map((day) => {
                  const selectedDay = draft.weekdays.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      aria-pressed={selectedDay}
                      onClick={() =>
                        patch({
                          weekdays: selectedDay
                            ? draft.weekdays.filter((value) => value !== day.value)
                            : [...draft.weekdays, day.value],
                        })
                      }
                      className={cn(
                        "min-h-11 rounded-full border px-3 text-sm",
                        selectedDay
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-foreground",
                      )}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
              {daily && (
                <p className="text-sm font-medium text-foreground">يوميًا</p>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="task-start">تاريخ البداية</Label>
                  <Input
                    id="task-start"
                    type="date"
                    dir="ltr"
                    className="text-start"
                    value={draft.startDate}
                    onChange={(event) => patch({ startDate: event.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="task-end">تاريخ النهاية</Label>
                  <Input
                    id="task-end"
                    type="date"
                    dir="ltr"
                    className="text-start"
                    value={draft.endDate}
                    min={draft.startDate || undefined}
                    onChange={(event) => patch({ endDate: event.target.value })}
                  />
                </div>
              </div>
              <TimeField
                value={draft.dueTime}
                onChange={(dueTime) => patch({ dueTime })}
              />
            </div>
          )}

          {scheduleWarning && (
            <p className="rounded-xl border border-primary/40 bg-primary/10 px-3 py-2 text-sm text-foreground">
              تعديل الجدول لا يحذف الإنجازات السابقة
            </p>
          )}
          <div
            className={cn(
              "rounded-xl border px-3 py-2 text-sm",
              !preview && attempted
                ? "border-destructive/30 text-destructive"
                : "border-border bg-muted/40 text-foreground",
            )}
          >
            {preview ??
              (attempted && !previewValidation.ok
                ? previewValidation.error
                : "أكمل التكرار والتاريخ لعرض المعاينة")}
          </div>
          {attempted && formError && formError !== "العنوان مطلوب" && preview && (
            <p className="text-sm text-destructive">{formError}</p>
          )}
        </FormDialog>
      )}

      <ConfirmDeleteModal
        open={Boolean(deactivating)}
        title="إيقاف المهمة"
        description="سيتوقف ظهور المهمة للطلاب. الإنجازات السابقة تبقى محفوظة ولن تُحذف."
        confirmLabel="إيقاف"
        confirmVariant="default"
        pending={pending}
        onCancel={() => {
          if (!pending) setDeactivating(null);
        }}
        onConfirm={onDeactivate}
      />
    </section>
  );
}

function TimeField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor="task-time">الوقت</Label>
      <Input
        id="task-time"
        type="time"
        dir="ltr"
        className="text-start"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function draftScheduleDiffers(task: ClassTask, draft: Draft) {
  if (task.recurrence !== draft.recurrence) return true;
  if ((task.due_date ?? "") !== draft.dueDate) return true;
  if ((task.start_date ?? "") !== draft.startDate) return true;
  if ((task.end_date ?? "") !== draft.endDate) return true;
  if (draft.recurrence !== "weekly") return false;
  const before = normalizeRecurrence(task).weekdays ?? [];
  const after =
    normalizeRecurrence({ recurrence: "weekly", weekdays: draft.weekdays })
      .weekdays ?? [];
  if (before.length !== after.length) return true;
  return before.some((day, index) => day !== after[index]);
}

function dateLine(task: ClassTask) {
  if (task.recurrence === "once") return "";
  const start = task.start_date ? formatArabicDayMonth(task.start_date) : "";
  if (!task.end_date) return start ? `من ${start}` : "";
  return `من ${start} إلى ${formatArabicDayMonth(task.end_date)}`;
}

function CompletionGrid({
  task,
  today,
  students,
  completions,
}: {
  task: ClassTask;
  today: string;
  students: StudentOption[];
  completions: TaskCompletion[];
}) {
  const days = Array.from({ length: 7 }, (_, index) =>
    addCalendarDays(today, index - 6),
  );
  const done = new Set(
    completions.map((row) => `${row.student_id}|${row.occurrence_date}`),
  );
  const ordered = [...students].sort((a, b) => a.name.localeCompare(b.name, "ar"));

  return (
    <div className="min-w-0 space-y-3">
      <h4 className="font-kufam text-lg text-foreground">
        سجل الإنجاز · {task.title}
      </h4>
      {ordered.length === 0 ? (
        <p className="text-sm text-muted-foreground">لا ملتحقين في هذه الدفعة.</p>
      ) : (
        <>
          <ul className="space-y-3 md:hidden">
            {ordered.map((student) => (
              <li
                key={student.id}
                className="min-w-0 rounded-2xl border border-border/80 bg-background/70 p-3"
              >
                <p className="truncate text-sm font-medium text-foreground">
                  {student.name}
                </p>
                <div className="mt-2 grid grid-cols-7 gap-1">
                  {days.map((date) => (
                    <DayCell
                      key={date}
                      task={task}
                      date={date}
                      done={done.has(`${student.id}|${date}`)}
                      showWeekday
                    />
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden min-w-0 md:block">
            <table className="w-full table-fixed border-collapse text-sm">
              <thead>
                <tr>
                  <th className="px-2 py-2 text-start font-medium text-muted-foreground">
                    الطالب
                  </th>
                  {days.map((date) => {
                    const weekday = weekdayIndex(date) ?? 0;
                    return (
                      <th
                        key={date}
                        className="px-1 py-2 text-center font-medium text-muted-foreground"
                      >
                        {WEEKDAYS[weekday].short}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {ordered.map((student) => (
                  <tr key={student.id} className="border-t border-border/70">
                    <th className="truncate px-2 py-2 text-start font-medium text-foreground">
                      {student.name}
                    </th>
                    {days.map((date) => (
                      <td key={date} className="px-1 py-2 text-center">
                        <DayCell
                          task={task}
                          date={date}
                          done={done.has(`${student.id}|${date}`)}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function DayCell({
  task,
  date,
  done,
  showWeekday = false,
}: {
  task: ClassTask;
  date: string;
  done: boolean;
  showWeekday?: boolean;
}) {
  const due = isTaskDueOn(task, date);
  const weekday = weekdayIndex(date) ?? 0;
  const label = done
    ? "أُنجزت"
    : due
      ? "لم تُنجز"
      : "غير مطلوبة";
  return (
    <div className="min-w-0 text-center" title={`${WEEKDAYS[weekday].label}: ${label}`}>
      {showWeekday && (
        <p className="truncate text-[11px] leading-tight text-muted-foreground">
          {WEEKDAYS[weekday].short}
        </p>
      )}
      <span className="sr-only">{label}</span>
      {done ? (
        <span className="mx-auto mt-1 flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Check className="size-4" />
        </span>
      ) : due ? (
        <span className="mx-auto mt-1 block size-7 rounded-md border border-border" />
      ) : (
        <span className="mt-1 block text-muted-foreground">—</span>
      )}
    </div>
  );
}
