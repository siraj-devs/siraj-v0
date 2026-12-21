"use client";

import { setTaskCompletion } from "@/app/actions/class-tasks";
import { AttachmentLink } from "@/components/courses/attachment-link";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { classLearningPath } from "@/lib/learning-paths";
import {
  addCalendarDays,
  formatArabicDayMonth,
  formatTaskTime,
  weekdayIndex,
} from "@/lib/tasks/dates";
import {
  LATE_COMPLETION_DAYS,
  WEEKDAYS,
  describeRecurrence,
  formatOccurrenceDate,
  getDueTasksForDate,
} from "@/lib/tasks/recurrence";
import {
  occurrenceKey,
  type ClassTask,
  type StudentClassRef,
  type StudentTaskBoard,
} from "@/lib/tasks/types";
import { cn } from "@/lib/utils";
import {
  AlertTriangle,
  CalendarCheck,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  GraduationCap,
  Loader2,
  Lock,
  Repeat,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type ReactNode } from "react";

const TASKS_PATH = "/portal/tasks";
const ALL_CLASSES = "all";
/** Above this many tasks a day, the progress bar stops drawing one segment per task. */
const MAX_SEGMENTS = 12;

type Row = {
  task: ClassTask;
  group: StudentClassRef;
  date: string;
};

function weekStartOf(date: string) {
  return addCalendarDays(date, -(weekdayIndex(date) ?? 0));
}

export function StudentTasks({ board }: { board: StudentTaskBoard }) {
  const signature = board.completedKeys.slice().sort().join("|");
  return (
    <StudentTasksBody key={`${board.selected}|${signature}`} board={board} />
  );
}

function StudentTasksBody({ board }: { board: StudentTaskBoard }) {
  const router = useRouter();
  const { today, selected, minDate, classes } = board;
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [classFilter, setClassFilter] = useState(ALL_CLASSES);
  const [navigating, startNavigation] = useTransition();

  const completed = useMemo(() => {
    const keys = new Set(board.completedKeys);
    for (const [key, done] of Object.entries(overrides)) {
      if (done) keys.add(key);
      else keys.delete(key);
    }
    return keys;
  }, [board.completedKeys, overrides]);

  const courseCount = useMemo(() => {
    const counts = new Map<number, number>();
    for (const item of classes) {
      counts.set(item.courseId, (counts.get(item.courseId) ?? 0) + 1);
    }
    return counts;
  }, [classes]);

  function heading(group: StudentClassRef) {
    if ((courseCount.get(group.courseId) ?? 0) > 1 && group.learningStartsAt) {
      return `${group.courseTitle}، دفعة ${formatOccurrenceDate(group.learningStartsAt)}`;
    }
    return group.courseTitle;
  }

  const visibleClasses =
    classFilter === ALL_CLASSES
      ? classes
      : classes.filter((group) => String(group.classId) === classFilter);

  /** Tracking for a class starts on its learning start date. */
  function rowsFor(groups: StudentClassRef[], date: string): Row[] {
    return groups.flatMap((group) => {
      if (group.learningStartsAt && date < group.learningStartsAt) return [];
      return getDueTasksForDate(
        board.tasks.filter((task) => task.class_id === group.classId),
        date,
      ).map((task) => ({ task, group, date }));
    });
  }

  function isDone(row: Row) {
    return completed.has(occurrenceKey(row.task.id, row.date));
  }

  const editableFrom = addCalendarDays(today, -LATE_COMPLETION_DAYS);
  const yesterday = addCalendarDays(today, -1);
  const editable = selected <= today && selected >= editableFrom;
  const isFuture = selected > today;

  const dayRows = rowsFor(visibleClasses, selected);
  const doneCount = dayRows.filter(isDone).length;
  const yesterdayOpen =
    selected === today
      ? rowsFor(classes, yesterday).filter((row) => !isDone(row)).length
      : 0;

  function goTo(date: string) {
    const href = date === today ? TASKS_PATH : `${TASKS_PATH}?date=${date}`;
    startNavigation(() => router.push(href, { scroll: false }));
  }

  async function toggle(row: Row) {
    const key = occurrenceKey(row.task.id, row.date);
    if (pendingKey) return;
    const next = !completed.has(key);
    setOverrides((current) => ({ ...current, [key]: next }));
    setErrors((current) => {
      const copy = { ...current };
      delete copy[key];
      return copy;
    });
    setPendingKey(key);
    const result = await setTaskCompletion({
      taskId: row.task.id,
      occurrenceDate: row.date,
      completed: next,
    });
    setPendingKey(null);
    if (!result.success) {
      setOverrides((current) => {
        const copy = { ...current };
        delete copy[key];
        return copy;
      });
      setErrors((current) => ({ ...current, [key]: result.error }));
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex min-w-0 flex-col gap-8 md:gap-10">
      <DashboardHeader
        eyebrow="بوابة الأعضاء"
        title="مهامي"
        description="علّم ما أنجزته اليوم. يمكنك تعديل أمس أيضًا، والأيام السابقة للعرض فقط."
        action={
          <Link
            href="/portal/learning"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground"
          >
            <GraduationCap className="size-4" />
            تعلّمي
          </Link>
        }
      />

      {board.unavailable && <UnavailableNotice />}

      {!board.unavailable && classes.length === 0 && (
        <EmptyState
          icon={<GraduationCap />}
          title="لم تلتحق بأي دفعة بعد"
          description="عند التحاقك بدورة، تظهر مهام دفعتك هنا كل يوم."
          action={
            <Button asChild size="sm">
              <Link href="/courses">تصفّح الدورات</Link>
            </Button>
          }
        />
      )}

      {!board.unavailable && classes.length > 0 && board.tasks.length === 0 && (
        <EmptyState
          icon={<ClipboardList />}
          title="لا توجد مهام في دفعاتك بعد"
          description="تظهر هنا فور إضافة مهام لدفعتك."
        />
      )}

      {board.tasks.length > 0 && (
        <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
          {/* First in the DOM so phones see the week first; on desktop it sits in the side column. */}
          <aside className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1">
            <WeekNavigator
              today={today}
              selected={selected}
              minDate={minDate}
              tasksFor={(date) => rowsFor(visibleClasses, date)}
              isDone={isDone}
              onSelect={goTo}
              navigating={navigating}
            />

            {yesterdayOpen > 0 && (
              <div
                role="status"
                className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between lg:flex-col lg:items-stretch"
              >
                <p className="flex items-start gap-2">
                  <Clock className="mt-0.5 size-4 shrink-0" />
                  {yesterdayOpen === 1
                    ? "بقيت مهمة من أمس. يمكنك إنجازها حتى نهاية اليوم."
                    : `بقيت ${yesterdayOpen} مهام من أمس. يمكنك إنجازها حتى نهاية اليوم.`}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="self-start border-amber-300 bg-background sm:self-auto lg:self-start"
                  onClick={() => goTo(yesterday)}
                >
                  عرض أمس
                </Button>
              </div>
            )}
          </aside>

          <section
            aria-labelledby="day-title"
            aria-busy={navigating}
            className={cn(
              "min-w-0 space-y-4 transition-opacity lg:col-start-1 lg:row-start-1",
              navigating && "opacity-60",
            )}
          >
            <DaySummary
              today={today}
              yesterday={yesterday}
              selected={selected}
              done={doneCount}
              total={dayRows.length}
              editable={editable}
              isFuture={isFuture}
              filter={
                classes.length > 1 ? (
                  <Select value={classFilter} onValueChange={setClassFilter}>
                    <SelectTrigger
                      aria-label="الدفعة"
                      className="h-9 w-full rounded-lg text-sm sm:w-56"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL_CLASSES}>كل الدفعات</SelectItem>
                      {classes.map((group) => (
                        <SelectItem
                          key={group.classId}
                          value={String(group.classId)}
                        >
                          {heading(group)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null
              }
            />

            {dayRows.length > 0 ? (
              <TaskList
                rows={dayRows}
                heading={heading}
                isDone={isDone}
                editable={editable}
                isFuture={isFuture}
                isYesterday={selected === yesterday}
                pendingKey={pendingKey}
                errors={errors}
                onToggle={toggle}
              />
            ) : (
              <EmptyState
                icon={<CalendarCheck />}
                title="لا مهام في هذا اليوم"
                description={
                  selected === today
                    ? "اختر يومًا آخر من الأسبوع لمراجعة مهامه."
                    : "اختر يومًا آخر، أو عد إلى اليوم."
                }
                action={
                  selected !== today ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => goTo(today)}
                    >
                      العودة إلى اليوم
                    </Button>
                  ) : undefined
                }
              />
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function UnavailableNotice() {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        تعذر تحميل المهام. تحقق من اتصالك ثم أعد المحاولة.
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start bg-background sm:self-auto"
        disabled={refreshing}
        onClick={() => startRefresh(() => router.refresh())}
      >
        {refreshing ? <Loader2 className="animate-spin" /> : <RotateCcw />}
        إعادة المحاولة
      </Button>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-12 text-center">
      <span className="flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground [&_svg]:size-5">
        {icon}
      </span>
      <p className="mt-4 font-medium text-foreground">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

function WeekNavigator({
  today,
  selected,
  minDate,
  tasksFor,
  isDone,
  onSelect,
  navigating,
}: {
  today: string;
  selected: string;
  minDate: string;
  tasksFor: (date: string) => Row[];
  isDone: (row: Row) => boolean;
  onSelect: (date: string) => void;
  navigating: boolean;
}) {
  const weekStart = weekStartOf(selected);
  const weekEnd = addCalendarDays(weekStart, 6);
  const days = Array.from({ length: 7 }, (_, index) =>
    addCalendarDays(weekStart, index),
  );
  const canGoBack = weekStart > minDate;
  const canGoForward = weekStart < weekStartOf(today);

  function shift(offset: number) {
    let target = addCalendarDays(selected, offset);
    if (target < minDate) target = minDate;
    if (target > today) target = today;
    onSelect(target);
  }

  return (
    <nav
      aria-label="أيام الأسبوع"
      className="rounded-xl border bg-card p-3 shadow-sm sm:p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-9"
          disabled={!canGoBack || navigating}
          onClick={() => shift(-7)}
          aria-label="الأسبوع السابق"
        >
          <ChevronRight />
        </Button>
        <p className="flex items-center gap-2 text-sm font-medium text-foreground">
          {formatArabicDayMonth(weekStart)} – {formatArabicDayMonth(weekEnd)}
          {navigating && (
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
          )}
        </p>
        <div className="flex items-center gap-1">
          {selected !== today && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-9 px-3"
              onClick={() => onSelect(today)}
            >
              اليوم
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-9"
            disabled={!canGoForward || navigating}
            onClick={() => shift(7)}
            aria-label="الأسبوع التالي"
          >
            <ChevronLeft />
          </Button>
        </div>
      </div>

      <ol className="grid grid-cols-7 gap-1 sm:gap-2">
        {days.map((date) => {
          const weekday = weekdayIndex(date) ?? 0;
          const rows = tasksFor(date);
          const done = rows.filter(isDone).length;
          const beforeStart = date < minDate;
          const isSelected = date === selected;
          const isToday = date === today;
          const past = date < today;
          const dayNumber = Number(date.slice(8, 10));
          const status =
            rows.length === 0
              ? null
              : done === rows.length
                ? "done"
                : past
                  ? "missed"
                  : "open";
          const statusLabel =
            status === null
              ? "لا مهام"
              : status === "done"
                ? "أُنجزت كلها"
                : `${done} من ${rows.length}`;
          return (
            <li key={date} className="min-w-0">
              <button
                type="button"
                disabled={beforeStart || navigating}
                onClick={() => onSelect(date)}
                aria-pressed={isSelected}
                aria-current={isToday ? "date" : undefined}
                aria-label={`${WEEKDAYS[weekday].label} ${formatArabicDayMonth(date)}${isToday ? "، اليوم" : ""}: ${beforeStart ? "قبل انطلاق الدراسة" : statusLabel}`}
                className={cn(
                  "flex w-full min-w-0 flex-col items-center gap-1 rounded-lg px-0.5 py-2 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed",
                  isSelected
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground hover:bg-muted",
                  beforeStart && "opacity-35 hover:bg-transparent",
                )}
              >
                <span
                  className={cn(
                    "w-full truncate text-center text-xs",
                    isSelected
                      ? "text-primary-foreground/80"
                      : "text-muted-foreground",
                  )}
                >
                  {WEEKDAYS[weekday].short}
                </span>
                <span
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full font-kufam text-base tabular-nums",
                    isToday && !isSelected && "ring-1 ring-primary",
                  )}
                >
                  {dayNumber}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "size-1.5 rounded-full",
                    status === "done" &&
                      (isSelected ? "bg-primary-foreground" : "bg-emerald-500"),
                    status === "missed" &&
                      (isSelected
                        ? "bg-primary-foreground/60"
                        : "bg-amber-500"),
                    status === "open" &&
                      (isSelected ? "bg-primary-foreground/40" : "bg-border"),
                    status === null && "bg-transparent",
                  )}
                />
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function DaySummary({
  today,
  yesterday,
  selected,
  done,
  total,
  editable,
  isFuture,
  filter,
}: {
  today: string;
  yesterday: string;
  selected: string;
  done: number;
  total: number;
  editable: boolean;
  isFuture: boolean;
  filter: ReactNode;
}) {
  const dayName =
    selected === today ? "اليوم" : selected === yesterday ? "أمس" : null;
  const note = isFuture
    ? "مهام قادمة. يمكنك إنجازها في يومها."
    : !editable
      ? "للعرض فقط. يمكن تعديل اليوم وأمس فقط."
      : selected === yesterday
        ? "يمكنك إكمال مهام أمس حتى نهاية اليوم."
        : null;
  const allDone = total > 0 && done === total;
  const segmented = total > 0 && total <= MAX_SEGMENTS;

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2 id="day-title" className="text-sm text-muted-foreground">
            {dayName
              ? `${dayName}، ${formatOccurrenceDate(selected)}`
              : formatOccurrenceDate(selected)}
          </h2>
          {total > 0 && (
            <p className="font-kufam text-4xl font-semibold text-foreground tabular-nums">
              {done}
              <span className="text-xl font-normal text-muted-foreground">
                {" "}
                من {total} منجزة
              </span>
            </p>
          )}
        </div>
        {filter}
      </div>

      {total > 0 && (
        <div
          role="progressbar"
          aria-valuenow={done}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-label="نسبة الإنجاز"
          className={cn(
            "flex h-2 gap-1",
            !segmented && "overflow-hidden rounded-full bg-muted",
          )}
        >
          {segmented ? (
            Array.from({ length: total }, (_, index) => (
              <span
                key={index}
                className={cn(
                  "h-full flex-1 rounded-full transition-colors duration-300",
                  index < done ? "bg-primary" : "bg-muted",
                )}
              />
            ))
          ) : (
            <span
              className="h-full rounded-full bg-primary transition-[width] duration-300"
              style={{ width: `${Math.round((done / total) * 100)}%` }}
            />
          )}
        </div>
      )}

      {(note || (allDone && editable)) && (
        <p
          className={cn(
            "flex items-center gap-1.5 text-sm",
            allDone && editable ? "text-emerald-700" : "text-muted-foreground",
          )}
        >
          {allDone && editable ? (
            <>
              <Check className="size-4 shrink-0" />
              أنجزت كل مهام هذا اليوم.
            </>
          ) : (
            <>
              {!editable && !isFuture && <Lock className="size-3.5 shrink-0" />}
              {note}
            </>
          )}
        </p>
      )}
    </div>
  );
}

function TaskList({
  rows,
  heading,
  isDone,
  editable,
  isFuture,
  isYesterday,
  pendingKey,
  errors,
  onToggle,
}: {
  rows: Row[];
  heading: (group: StudentClassRef) => string;
  isDone: (row: Row) => boolean;
  editable: boolean;
  isFuture: boolean;
  isYesterday: boolean;
  pendingKey: string | null;
  errors: Record<string, string>;
  onToggle: (row: Row) => void;
}) {
  const groups: { group: StudentClassRef; rows: Row[] }[] = [];
  for (const row of rows) {
    const last = groups[groups.length - 1];
    if (!last || last.group.classId !== row.group.classId) {
      groups.push({ group: row.group, rows: [row] });
    } else {
      last.rows.push(row);
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
      {groups.map((section, sectionIndex) => (
        <div
          key={`${section.group.classId}-${sectionIndex}`}
          className={cn(sectionIndex > 0 && "border-t")}
        >
          <div className="flex items-center justify-between gap-2 border-b bg-muted/40 px-4 py-2">
            <Link
              href={classLearningPath(
                section.group.courseId,
                section.group.classId,
              )}
              className="inline-flex min-w-0 items-center gap-1 rounded text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span className="truncate">{heading(section.group)}</span>
              <ChevronLeft className="size-3.5 shrink-0" />
            </Link>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {section.rows.filter(isDone).length}/{section.rows.length}
            </span>
          </div>
          <ul className="divide-y">
            {section.rows.map((row) => {
              const key = occurrenceKey(row.task.id, row.date);
              return (
                <li key={key} className="min-w-0 px-2 py-2 sm:px-3">
                  <TaskRow
                    task={row.task}
                    done={isDone(row)}
                    editable={editable}
                    isFuture={isFuture}
                    isYesterday={isYesterday}
                    pending={pendingKey === key}
                    locked={pendingKey !== null && pendingKey !== key}
                    error={errors[key] ?? null}
                    onToggle={() => onToggle(row)}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function TaskRow({
  task,
  done,
  editable,
  isFuture,
  isYesterday,
  pending,
  locked,
  error,
  onToggle,
}: {
  task: ClassTask;
  done: boolean;
  editable: boolean;
  isFuture: boolean;
  isYesterday: boolean;
  pending: boolean;
  locked: boolean;
  error: string | null;
  onToggle: () => void;
}) {
  const time = formatTaskTime(task.due_time);
  const box = (
    <span
      aria-hidden
      className={cn(
        "flex size-5 items-center justify-center rounded-md border transition-colors",
        done
          ? "border-primary bg-primary text-primary-foreground"
          : "border-input bg-background",
        editable && !done && "group-hover:border-primary",
      )}
    >
      {pending ? (
        <Loader2 className="size-3.5 animate-spin text-foreground" />
      ) : (
        done && <Check className="size-3.5" strokeWidth={3} />
      )}
    </span>
  );

  const badge = done ? (
    <Badge variant="success">منجزة</Badge>
  ) : isFuture ? (
    <Badge variant="info">قادمة</Badge>
  ) : isYesterday ? (
    <Badge variant="warning">من أمس</Badge>
  ) : !editable ? (
    <Badge variant="muted">لم تُنجز</Badge>
  ) : null;

  return (
    <div className="min-w-0">
      <div className="flex items-start gap-1">
        {editable ? (
          <button
            type="button"
            aria-pressed={done}
            aria-busy={pending}
            disabled={pending || locked}
            onClick={onToggle}
            aria-label={
              done ? `تراجع عن إنجاز ${task.title}` : `إنجاز ${task.title}`
            }
            className={cn(
              "group flex size-11 shrink-0 items-center justify-center rounded-lg transition focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed motion-safe:active:scale-95",
              locked && "opacity-50",
            )}
          >
            {box}
          </button>
        ) : (
          <span className="flex size-11 shrink-0 items-center justify-center">
            {box}
          </span>
        )}

        <div className="min-w-0 flex-1 py-2.5">
          <div className="flex items-start justify-between gap-3">
            <p
              className={cn(
                "min-w-0 text-sm leading-6 font-medium break-words text-foreground",
                done &&
                  "text-muted-foreground line-through decoration-muted-foreground/40",
              )}
            >
              {task.title}
            </p>
            {badge}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Repeat className="size-3.5" />
              {describeRecurrence(task)}
            </span>
            {time && (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" />
                {time}
              </span>
            )}
          </div>
          {task.attachment_url && (
            <AttachmentLink
              url={task.attachment_url}
              name={task.attachment_name}
              className="mt-2"
            />
          )}
          {task.description && (
            <details className="group/details mt-2 text-sm">
              <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded text-xs font-medium text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                التفاصيل
                <ChevronDown className="size-3.5 transition-transform group-open/details:rotate-180" />
              </summary>
              <p className="mt-1.5 break-words whitespace-pre-wrap text-muted-foreground">
                {task.description}
              </p>
            </details>
          )}
          {error && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
