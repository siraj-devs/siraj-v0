"use client";

import {
  discardClassTaskAttachment,
  saveClassTask,
  setClassTaskActive,
  uploadClassTaskAttachment,
} from "@/app/actions/class-tasks";
import { ConfirmDeleteModal } from "@/components/confirm-delete-modal";
import { AttachmentLink } from "@/components/courses/attachment-link";
import { LessonChip } from "@/components/courses/course-ui";
import { FormDialog } from "@/components/dashboard/form-dialog";
import { FormSection } from "@/components/dashboard/form-section";
import type { KebabMenuItem } from "@/components/dashboard/kebab-menu";
import { ListRowActions } from "@/components/dashboard/list-row-actions";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { formatClassDate } from "@/lib/course-schedule";
import {
  TASK_ATTACHMENT_ACCEPT,
  TASK_ATTACHMENT_MAX_BYTES,
  formatFileSize,
  isAllowedTaskAttachmentType,
  normalizeTaskAttachment,
} from "@/lib/tasks/attachments";
import {
  addCalendarDays,
  formatTaskTime,
  weekdayIndex,
} from "@/lib/tasks/dates";
import {
  WEEKDAYS,
  describeRecurrence,
  isTaskDueOn,
  normalizeRecurrence,
  recurrencePreview,
  validateClassTaskInput,
} from "@/lib/tasks/recurrence";
import type {
  ClassTask,
  TaskCompletion,
  TaskRecurrence,
} from "@/lib/tasks/types";
import { cn } from "@/lib/utils";
import {
  AlertTriangle,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  Check,
  CircleOff,
  ClipboardList,
  Clock,
  FileText,
  Link2,
  Paperclip,
  Pencil,
  Plus,
  Power,
  Repeat,
  Upload,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  FormEvent,
  useRef,
  useState,
  useTransition,
  type DragEvent,
} from "react";
import { toast } from "sonner";

type LessonOption = { id: number; title: string };
type StudentOption = { id: number; name: string };

type AttachmentMode = "none" | "link" | "file";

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
  attachmentMode: AttachmentMode;
  /** Typed link, or the public URL of an already uploaded file. */
  attachmentUrl: string;
  /** Set for uploaded files only. */
  attachmentName: string;
  /** A new file picked in this dialog, uploaded on save. */
  file: File | null;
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
  attachmentMode: "none",
  attachmentUrl: "",
  attachmentName: "",
  file: null,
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
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const classTasks = tasks.filter((task) => task.class_id === classId);
  const completionIds = new Set(tasksWithCompletions);
  const selected = classTasks.find((task) => task.id === selectedId) ?? null;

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
      attachmentMode: task.attachment_url
        ? task.attachment_name
          ? "file"
          : "link"
        : "none",
      attachmentUrl: task.attachment_url ?? "",
      attachmentName: task.attachment_name ?? "",
      file: null,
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
    attachmentUrl: "",
    attachmentName: "",
    title: draft.title.trim() || "مهمة",
    allowedLessonIds: lessons.map((lesson) => lesson.id),
  };
  const previewValidation = validateClassTaskInput(previewInput);
  const preview = previewValidation.ok
    ? recurrencePreview({ ...previewValidation.value, is_active: true }, today)
    : null;
  const scheduleWarning =
    editing != null &&
    completionIds.has(editing.id) &&
    draftScheduleDiffers(editing, draft);

  /** The attachment as saved when no new file has to be uploaded first. */
  function savedAttachment() {
    if (draft.attachmentMode === "link") {
      return { attachmentUrl: draft.attachmentUrl, attachmentName: "" };
    }
    if (draft.attachmentMode === "file" && !draft.file) {
      return {
        attachmentUrl: draft.attachmentUrl,
        attachmentName: draft.attachmentName,
      };
    }
    return { attachmentUrl: "", attachmentName: "" };
  }

  function attachmentProblem() {
    if (draft.attachmentMode === "link" && !draft.attachmentUrl.trim()) {
      return "أدخل رابط المرفق، أو اختر «بدون»";
    }
    if (
      draft.attachmentMode === "file" &&
      !draft.file &&
      !draft.attachmentUrl
    ) {
      return "اختر ملفًا للرفع، أو اختر «بدون»";
    }
    return null;
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (classId == null) return;
    setAttempted(true);
    const allowedLessonIds = lessons.map((lesson) => lesson.id);
    const fields = {
      title: draft.title,
      description: draft.description,
      lessonId: draft.lessonId,
      recurrence: draft.recurrence,
      weekdays: draft.weekdays,
      dueDate: draft.dueDate,
      startDate: draft.startDate,
      endDate: draft.endDate,
      dueTime: draft.dueTime,
    };
    const problem = attachmentProblem();
    if (problem) {
      setFormError(problem);
      return;
    }
    const validation = validateClassTaskInput({
      ...fields,
      ...savedAttachment(),
      allowedLessonIds,
    });
    if (!validation.ok) {
      setFormError(validation.error);
      return;
    }
    setFormError(null);
    const file = draft.attachmentMode === "file" ? draft.file : null;
    startTransition(async () => {
      let attachment = savedAttachment();
      let uploadedUrl: string | null = null;
      if (file) {
        const form = new FormData();
        form.set("file", file);
        form.set("courseId", String(courseId));
        form.set("classId", String(classId));
        const upload = await uploadClassTaskAttachment(form);
        if (!upload.success) {
          setFormError(upload.error);
          toast.error(upload.error);
          return;
        }
        uploadedUrl = upload.url;
        attachment = { attachmentUrl: upload.url, attachmentName: upload.name };
      }
      const result = await saveClassTask({
        ...fields,
        ...attachment,
        courseId,
        classId,
        taskId: editing?.id ?? null,
        allowedLessonIds,
      });
      if (!result.success) {
        if (uploadedUrl) {
          await discardClassTaskAttachment({ classId, url: uploadedUrl });
        }
        setFormError(result.error);
        toast.error(result.error);
        return;
      }
      toast.success(editing ? "تم حفظ التعديلات" : "تمت إضافة المهمة");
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

  // Attachment problems (client or server) show under the attachment field.
  const attachmentError =
    formError && /المرفق|الملف|ملفًا/.test(formError) ? formError : null;

  const daily =
    draft.recurrence === "weekly" &&
    normalizeRecurrence({ recurrence: "weekly", weekdays: draft.weekdays })
      .isDaily;

  return (
    <section className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-kufam text-xl font-semibold text-foreground">
            المهام
          </h3>
          <p className="text-sm text-muted-foreground">
            مهمة واحدة لكل الملتحقين بهذه الدفعة. الإيقاف يخفي المهمة ولا يحذف
            الإنجازات.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={openCreate}
          className="gap-2"
          disabled={classId == null}
        >
          <Plus className="size-4" />
          مهمة جديدة
        </Button>
      </div>

      {unavailable && (
        <p
          role="alert"
          className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          تعذر تحميل المهام. تأكد من تطبيق ترحيل قاعدة البيانات ثم أعد المحاولة.
        </p>
      )}

      {classId == null ? (
        <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          اختر دفعة لإدارة مهامها.
        </p>
      ) : classTasks.length > 0 ? (
        <ol className="rounded-3xl border border-border/70 bg-background/70 shadow-[0_4px_24px_-18px_color-mix(in_oklch,var(--foreground)_12%,transparent)]">
          {classTasks.map((task, index) => {
            const time = formatTaskTime(task.due_time);
            const active = task.is_active;
            const recordOpen = selectedId === task.id;
            const Icon = task.recurrence === "weekly" ? Repeat : CalendarCheck;
            const lesson = lessons.find((item) => item.id === task.lesson_id);
            const items: KebabMenuItem[] = [
              {
                key: "record",
                label: recordOpen ? "إخفاء سجل الإنجاز" : "سجل الإنجاز",
                icon: <ClipboardList className="size-3.5" />,
                onClick: () =>
                  setSelectedId((current) =>
                    current === task.id ? null : task.id,
                  ),
              },
              {
                key: "edit",
                label: "تعديل",
                icon: <Pencil className="size-3.5" />,
                onClick: () => openEdit(task),
              },
              active
                ? {
                    key: "deactivate",
                    label: "إيقاف",
                    icon: <CircleOff className="size-3.5" />,
                    variant: "destructive",
                    onClick: () => setDeactivating(task),
                  }
                : {
                    key: "activate",
                    label: "تفعيل",
                    icon: <Power className="size-3.5" />,
                    disabled: pending && pendingTaskId === task.id,
                    onClick: () => onToggleActive(task, true),
                  },
            ];
            return (
              <li
                key={task.id}
                className={cn(
                  "border-b border-border/60 last:border-b-0",
                  openMenuId === task.id ? "relative z-50" : "relative z-0",
                  recordOpen && "bg-primary/5",
                )}
              >
                <div className="flex flex-wrap items-start gap-3 px-4 py-4 sm:gap-4 sm:px-6">
                  <span className="flex shrink-0 flex-col items-center gap-1 sm:mt-1 sm:flex-row sm:items-start sm:gap-3">
                    <span className="w-6 text-center font-kufam text-sm text-muted-foreground sm:mt-1">
                      {index + 1}
                    </span>
                    <span
                      className={cn(
                        "flex size-9 items-center justify-center rounded-full sm:size-10",
                        active
                          ? "bg-primary/8 text-primary"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                  </span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <p
                        className={cn(
                          "text-lg leading-snug font-medium break-words",
                          active ? "text-foreground" : "text-muted-foreground",
                        )}
                      >
                        {task.title}
                      </p>
                      {!active && (
                        <Badge variant="muted">موقوفة</Badge>
                      )}
                    </div>
                    {task.description && (
                      <p className="line-clamp-2 text-sm text-muted-foreground">
                        {task.description}
                      </p>
                    )}
                    <TaskMetaChips task={task} time={time} lesson={lesson} />
                    {task.attachment_url && (
                      <AttachmentLink
                        url={task.attachment_url}
                        name={task.attachment_name}
                      />
                    )}
                  </div>
                  <ListRowActions
                    items={items}
                    open={openMenuId === task.id}
                    onToggle={() =>
                      setOpenMenuId(openMenuId === task.id ? null : task.id)
                    }
                    onClose={() => setOpenMenuId(null)}
                    menuPlacement={
                      index >= classTasks.length - 2 ? "up" : "down"
                    }
                    ariaLabel="خيارات المهمة"
                  />
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <EmptyState
          icon={<ClipboardList />}
          title="لا مهام في هذه الدفعة"
          description="أضف مهمة لمرة واحدة، أو أياماً محددة، أو كل يوم."
        />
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
          description="تظهر لكل الملتحقين بهذه الدفعة في صفحة «مهامي»."
          onClose={closeForm}
          onSubmit={onSubmit}
          pending={pending}
          submitLabel={editing ? "حفظ التعديلات" : "إضافة المهمة"}
          pendingLabel={
            draft.attachmentMode === "file" && draft.file
              ? "جاري رفع الملف…"
              : "جاري الحفظ…"
          }
          maxWidthClassName="max-w-2xl"
        >
          <FormSection
            icon={<ClipboardList />}
            title="المهمة"
            hint="ما الذي يجب على الطالب إنجازه؟"
          >
            <div className="space-y-2">
              <Label htmlFor="task-title" className={REQUIRED_MARK}>
                العنوان
              </Label>
              <Input
                id="task-title"
                name="title"
                autoComplete="off"
                value={draft.title}
                onChange={(event) => patch({ title: event.target.value })}
                placeholder="مثال: قراءة ورد اليوم…"
                aria-invalid={attempted && formError === "العنوان مطلوب"}
                aria-describedby={
                  attempted && formError === "العنوان مطلوب"
                    ? "task-title-error"
                    : undefined
                }
                className={cn(
                  "bg-background",
                  attempted &&
                    formError === "العنوان مطلوب" &&
                    "border-destructive",
                )}
              />
              {attempted && formError === "العنوان مطلوب" && (
                <p id="task-title-error" className="text-xs text-destructive">
                  اكتب عنوانًا للمهمة.
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="task-description">التفاصيل</Label>
              <Textarea
                id="task-description"
                rows={3}
                value={draft.description}
                onChange={(event) => patch({ description: event.target.value })}
                placeholder="تعليمات تظهر للطالب عند فتح تفاصيل المهمة…"
                className="bg-background leading-7"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="task-lesson">الدرس المرتبط</Label>
              <Select
                value={draft.lessonId == null ? "none" : String(draft.lessonId)}
                onValueChange={(value) =>
                  patch({ lessonId: value === "none" ? null : Number(value) })
                }
              >
                <SelectTrigger id="task-lesson" className="bg-background">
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
          </FormSection>

          <FormSection
            icon={<CalendarDays />}
            title="الموعد"
            hint="متى تظهر المهمة للطالب؟"
          >
            <fieldset className="space-y-2">
              <legend
                className={cn(
                  "mb-2 text-sm leading-none font-medium",
                  REQUIRED_MARK,
                )}
              >
                التكرار
              </legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(
                  [
                    {
                      value: "once",
                      label: "مرة واحدة",
                      hint: "في يوم محدد",
                      icon: CalendarCheck,
                    },
                    {
                      value: "weekly",
                      label: "متكررة",
                      hint: "أيام محددة من كل أسبوع",
                      icon: Repeat,
                    },
                  ] as const
                ).map((option) => {
                  const selected = draft.recurrence === option.value;
                  const OptionIcon = option.icon;
                  return (
                    <label
                      key={option.value}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                        selected
                          ? "border-primary/50 bg-primary/8 ring-1 ring-primary/20"
                          : "border-border bg-background hover:bg-muted/40",
                      )}
                    >
                      <input
                        type="radio"
                        name="task-recurrence"
                        className="sr-only"
                        checked={selected}
                        onChange={() => patch({ recurrence: option.value })}
                      />
                      <span
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-lg",
                          selected
                            ? "bg-primary/15 text-gold-800"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        <OptionIcon className="size-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-foreground">
                          {option.label}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {option.hint}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {draft.recurrence === "once" ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="task-due" className={REQUIRED_MARK}>
                    اليوم
                  </Label>
                  <Input
                    id="task-due"
                    type="date"
                    dir="ltr"
                    className="bg-background text-start"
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
              <div className="space-y-4">
                <fieldset className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <legend
                      className={cn(
                        "text-sm leading-none font-medium",
                        REQUIRED_MARK,
                      )}
                    >
                      أيام الأسبوع
                    </legend>
                    <button
                      type="button"
                      aria-pressed={daily}
                      onClick={() =>
                        patch({
                          weekdays: daily
                            ? []
                            : WEEKDAYS.map((day) => day.value),
                        })
                      }
                      className="rounded-lg px-2 py-1 text-xs font-medium text-gold-800 transition-colors hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      {daily ? "إلغاء التحديد" : "كل الأيام"}
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                    {WEEKDAYS.map((day) => {
                      const selectedDay = draft.weekdays.includes(day.value);
                      return (
                        <button
                          key={day.value}
                          type="button"
                          aria-pressed={selectedDay}
                          aria-label={day.label}
                          onClick={() =>
                            patch({
                              weekdays: selectedDay
                                ? draft.weekdays.filter(
                                    (value) => value !== day.value,
                                  )
                                : [...draft.weekdays, day.value],
                            })
                          }
                          className={cn(
                            "min-h-11 rounded-xl border px-1 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                            selectedDay
                              ? "border-primary/50 bg-primary/8 font-medium text-foreground"
                              : "border-border/80 bg-background text-muted-foreground hover:border-primary/30 hover:text-foreground",
                          )}
                        >
                          {day.short}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="task-start" className={REQUIRED_MARK}>
                      من
                    </Label>
                    <Input
                      id="task-start"
                      type="date"
                      dir="ltr"
                      className="bg-background text-start"
                      value={draft.startDate}
                      onChange={(event) =>
                        patch({ startDate: event.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="task-end">
                      إلى{" "}
                      <span className="text-xs font-normal text-muted-foreground">
                        (اختياري)
                      </span>
                    </Label>
                    <Input
                      id="task-end"
                      type="date"
                      dir="ltr"
                      className="bg-background text-start"
                      value={draft.endDate}
                      min={draft.startDate || undefined}
                      onChange={(event) =>
                        patch({ endDate: event.target.value })
                      }
                    />
                  </div>
                  <TimeField
                    value={draft.dueTime}
                    onChange={(dueTime) => patch({ dueTime })}
                  />
                </div>
              </div>
            )}

            {preview ? (
              <p
                role="status"
                className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 text-sm leading-6 text-sky-900"
              >
                <CalendarClock className="mt-0.5 size-4 shrink-0" />
                {preview}
              </p>
            ) : (
              <p
                className={cn(
                  "flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm",
                  attempted && !previewValidation.ok
                    ? "border-destructive/30 bg-destructive/5 text-destructive"
                    : "border-dashed border-border bg-background text-muted-foreground",
                )}
              >
                <CalendarClock className="mt-0.5 size-4 shrink-0" />
                {attempted && !previewValidation.ok
                  ? previewValidation.error
                  : "اختر الموعد لترى الأيام التي ستظهر فيها المهمة."}
              </p>
            )}
            {scheduleWarning && (
              <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                تغيير الموعد لا يحذف ما أنجزه الطلاب سابقًا.
              </p>
            )}
          </FormSection>

          <FormSection
            icon={<Paperclip />}
            title="المرفق"
            hint="اختياري. ملف حتى 4 ميغابايت أو رابط مثل Google Drive."
          >
            <TaskAttachmentField
              draft={draft}
              onChange={patch}
              error={attachmentError}
            />
          </FormSection>

          {formError &&
            formError !== "العنوان مطلوب" &&
            !attachmentError &&
            (previewValidation.ok || formError !== previewValidation.error) && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                {formError}
              </p>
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

const ATTACHMENT_MODES = [
  { value: "none", label: "بدون", icon: CircleOff },
  { value: "link", label: "رابط", icon: Link2 },
  { value: "file", label: "ملف", icon: Upload },
] as const;

function TaskAttachmentField({
  draft,
  onChange,
  error,
}: {
  draft: Draft;
  onChange: (partial: Partial<Draft>) => void;
  error: string | null;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pickError, setPickError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const hasUpload = Boolean(draft.attachmentName && draft.attachmentUrl);
  const linkCheck = normalizeTaskAttachment(draft.attachmentUrl, null);
  const shownError = pickError ?? error;

  function setMode(mode: AttachmentMode) {
    setPickError(null);
    // Links and uploads don't share a URL: switching clears the other kind.
    if (mode === "link" && draft.attachmentName) {
      onChange({
        attachmentMode: mode,
        attachmentUrl: "",
        attachmentName: "",
        file: null,
      });
    } else if (mode === "file" && !draft.attachmentName) {
      onChange({ attachmentMode: mode, attachmentUrl: "" });
    } else {
      onChange({ attachmentMode: mode });
    }
  }

  function pick(file: File | undefined) {
    if (!file) return;
    if (!isAllowedTaskAttachmentType(file.type)) {
      setPickError(
        "نوع الملف غير مدعوم. ارفع PDF أو صورة أو ملف Word أو PowerPoint.",
      );
      return;
    }
    if (file.size > TASK_ATTACHMENT_MAX_BYTES) {
      setPickError(
        `حجم الملف ${formatFileSize(file.size)}. الحد الأقصى 4 ميغابايت.`,
      );
      return;
    }
    setPickError(null);
    onChange({ file });
  }

  function onDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragging(false);
    pick(event.dataTransfer.files[0]);
  }

  return (
    <div className="space-y-3">
      <div
        role="radiogroup"
        aria-label="نوع المرفق"
        className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-background p-1"
      >
        {ATTACHMENT_MODES.map((option) => {
          const selected = draft.attachmentMode === option.value;
          const ModeIcon = option.icon;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setMode(option.value)}
              className={cn(
                "flex min-h-10 items-center justify-center gap-1.5 rounded-lg text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                selected
                  ? "bg-primary/15 font-medium text-foreground"
                  : "text-muted-foreground hover:bg-muted/50",
              )}
            >
              <ModeIcon className="size-3.5" />
              {option.label}
            </button>
          );
        })}
      </div>

      {draft.attachmentMode === "link" && (
        <div className="space-y-2">
          <Label htmlFor="task-attachment-url">الرابط</Label>
          <Input
            id="task-attachment-url"
            name="attachment-url"
            type="url"
            autoComplete="off"
            spellCheck={false}
            dir="ltr"
            inputMode="url"
            value={draft.attachmentUrl}
            onChange={(event) =>
              onChange({ attachmentUrl: event.target.value })
            }
            placeholder="https://drive.google.com/…"
            aria-invalid={Boolean(shownError)}
            className={cn(
              "bg-background text-start",
              shownError && "border-destructive",
            )}
          />
          <p className="text-xs text-muted-foreground">
            اجعل الرابط متاحًا لكل من لديه الرابط حتى يفتحه الطلاب.
          </p>
          {draft.attachmentUrl.trim() &&
            linkCheck.ok &&
            linkCheck.value.attachment_url && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                يظهر للطلاب هكذا:
                <AttachmentLink
                  url={linkCheck.value.attachment_url}
                  name={null}
                />
              </div>
            )}
        </div>
      )}

      {draft.attachmentMode === "file" && (
        <>
          <input
            ref={inputRef}
            type="file"
            accept={TASK_ATTACHMENT_ACCEPT}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(event) => {
              pick(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          {draft.file || hasUpload ? (
            <div className="flex items-center gap-3 rounded-xl border border-border bg-background p-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-gold-800">
                <FileText className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className="truncate text-sm font-medium text-foreground"
                  dir="auto"
                >
                  {draft.file ? draft.file.name : draft.attachmentName}
                </p>
                <p className="text-xs text-muted-foreground">
                  {draft.file
                    ? `${formatFileSize(draft.file.size)}، يُرفع عند الحفظ`
                    : "مرفوع"}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => inputRef.current?.click()}
              >
                استبدال
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="إزالة الملف"
                title="إزالة الملف"
                onClick={() =>
                  onChange({
                    file: null,
                    attachmentUrl: "",
                    attachmentName: "",
                  })
                }
              >
                <X className="size-4" />
              </Button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={cn(
                "flex w-full flex-col items-center rounded-2xl border border-dashed px-4 py-7 text-center transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                dragging
                  ? "border-primary/60 bg-primary/5"
                  : shownError
                    ? "border-destructive/50 bg-background"
                    : "border-border bg-background hover:border-primary/40 hover:bg-primary/5",
              )}
            >
              <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-gold-800">
                <Upload className="size-5" />
              </span>
              <span className="mt-3 text-sm font-medium text-foreground">
                اسحب الملف إلى هنا أو اختره من جهازك
              </span>
              <span className="mt-1 text-xs text-muted-foreground">
                PDF أو صورة أو Word أو PowerPoint، حتى 4&nbsp;ميغابايت
              </span>
            </button>
          )}
        </>
      )}

      {shownError && (
        <p role="alert" className="text-xs text-destructive">
          {shownError}
        </p>
      )}
    </div>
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
      <Label htmlFor="task-time">
        الوقت{" "}
        <span className="text-xs font-normal text-muted-foreground">
          (اختياري)
        </span>
      </Label>
      <Input
        id="task-time"
        type="time"
        dir="ltr"
        className="bg-background text-start"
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

/** Schedule chips for a task row, in the lesson-row chip style. */
function TaskMetaChips({
  task,
  time,
  lesson,
}: {
  task: ClassTask;
  time: string | null;
  lesson: LessonOption | undefined;
}) {
  const weekly = task.recurrence === "weekly";
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {weekly ? (
        <>
          <LessonChip icon={Repeat}>{describeRecurrence(task)}</LessonChip>
          {task.start_date && (
            <LessonChip icon={CalendarPlus} label="من">
              {formatClassDate(task.start_date)}
            </LessonChip>
          )}
          {task.end_date && (
            <LessonChip icon={CalendarCheck} label="إلى">
              {formatClassDate(task.end_date)}
            </LessonChip>
          )}
        </>
      ) : (
        <LessonChip icon={CalendarDays} label="مرة واحدة">
          {task.due_date ? formatClassDate(task.due_date) : "بلا تاريخ"}
        </LessonChip>
      )}
      {time && (
        <LessonChip icon={Clock} label="قبل">
          {time}
        </LessonChip>
      )}
      {lesson && (
        <LessonChip icon={BookOpen} label="الدرس">
          {lesson.title}
        </LessonChip>
      )}
    </span>
  );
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
  const ordered = [...students].sort((a, b) =>
    a.name.localeCompare(b.name, "ar"),
  );

  return (
    <div className="min-w-0 space-y-3">
      <h4 className="font-kufam text-lg text-foreground">
        سجل الإنجاز · {task.title}
      </h4>
      {ordered.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          لا ملتحقين في هذه الدفعة.
        </p>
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
          <div className="hidden overflow-x-auto rounded-2xl border border-border/70 md:block">
            <table className="w-full min-w-[640px] table-fixed text-sm">
              <thead className="bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="w-2/5 px-4 py-3 text-start font-medium">
                    الطالب
                  </th>
                  {days.map((date) => {
                    const weekday = weekdayIndex(date) ?? 0;
                    return (
                      <th
                        key={date}
                        scope="col"
                        className="px-1 py-3 text-center font-medium"
                      >
                        {WEEKDAYS[weekday].short}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {ordered.map((student) => (
                  <tr
                    key={student.id}
                    className="transition-colors hover:bg-muted/30"
                  >
                    <th
                      scope="row"
                      className="truncate px-4 py-3 text-start font-medium text-foreground"
                    >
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
  const label = done ? "أُنجزت" : due ? "لم تُنجز" : "غير مطلوبة";
  return (
    <div
      className="min-w-0 text-center"
      title={`${WEEKDAYS[weekday].label}: ${label}`}
    >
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
