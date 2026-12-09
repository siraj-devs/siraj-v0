"use client";

import { setTaskCompletion } from "@/app/actions/class-tasks";
import { addCalendarDays, formatTaskTime, weekdayIndex } from "@/lib/tasks/dates";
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
import { Check, Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type Row = {
  task: ClassTask;
  group: StudentClassRef;
  date: string;
};

export function StudentTasks({ board }: { board: StudentTaskBoard }) {
  const signature = board.completedKeys.slice().sort().join("|");
  return <StudentTasksBody key={signature} board={board} />;
}

function StudentTasksBody({ board }: { board: StudentTaskBoard }) {
  const router = useRouter();
  const { today, classes, tasks } = board;
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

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
      return `${group.courseTitle} · ${formatOccurrenceDate(group.learningStartsAt)}`;
    }
    return group.courseTitle;
  }

  function rowsFor(date: string, onlyOpen: boolean): Row[] {
    return classes.flatMap((group) =>
      getDueTasksForDate(
        tasks.filter((task) => task.class_id === group.classId),
        date,
      )
        .filter((task) => {
          if (!onlyOpen) return true;
          return !completed.has(occurrenceKey(task.id, date));
        })
        .map((task) => ({ task, group, date })),
    );
  }

  const todayRows = rowsFor(today, false);
  const missedRows = Array.from({ length: LATE_COMPLETION_DAYS }, (_, index) =>
    addCalendarDays(today, -(index + 1)),
  ).flatMap((date) => rowsFor(date, true));

  const doneToday = todayRows.filter((row) =>
    completed.has(occurrenceKey(row.task.id, row.date)),
  ).length;

  const weekStart = addCalendarDays(today, -(weekdayIndex(today) ?? 0));
  const weekDays = Array.from({ length: 7 }, (_, index) =>
    addCalendarDays(weekStart, index),
  );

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
    <div className="flex min-w-0 flex-col gap-10">
      {board.unavailable && (
        <p
          role="alert"
          className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          تعذر تحميل المهام. حاول مرة أخرى بعد قليل.
        </p>
      )}

      {tasks.length > 0 && (
        <WeekStrip
          today={today}
          days={weekDays}
          tasks={tasks}
          completed={completed}
        />
      )}

      <section className="min-w-0 space-y-4">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-kufam text-xl font-semibold text-foreground">
            اليوم
          </h2>
          {todayRows.length > 0 && (
            <p className="text-sm tabular-nums text-gold-900">
              {doneToday} من {todayRows.length}
            </p>
          )}
        </div>
        {todayRows.length > 0 && (
          <div
            className="h-1.5 overflow-hidden rounded-full bg-gold-200"
            role="progressbar"
            aria-valuenow={doneToday}
            aria-valuemin={0}
            aria-valuemax={todayRows.length}
            aria-label="مهام اليوم"
          >
            <div
              className="h-full rounded-full bg-gold-600 transition-[width] duration-300"
              style={{
                width: `${Math.round((doneToday / todayRows.length) * 100)}%`,
              }}
            />
          </div>
        )}
        {todayRows.length > 0 ? (
          <GroupedRows
            rows={todayRows}
            heading={heading}
            completed={completed}
            pendingKey={pendingKey}
            errors={errors}
            onToggle={toggle}
          />
        ) : (
          <div className="rounded-3xl border border-dashed border-gold-300 bg-gold-50 px-6 py-14 text-center">
            <p className="font-kufam text-lg text-foreground">
              لا توجد مهام لهذا اليوم
            </p>
          </div>
        )}
      </section>

      {missedRows.length > 0 && (
        <section className="min-w-0 space-y-4">
          <div className="space-y-1">
            <h2 className="font-kufam text-xl font-semibold text-foreground">
              فاتتك مؤخرًا
            </h2>
            <p className="text-sm text-muted-foreground">
              يمكنك إنجازها خلال اليومين الماضيين.
            </p>
          </div>
          <GroupedRows
            rows={missedRows}
            heading={heading}
            completed={completed}
            pendingKey={pendingKey}
            errors={errors}
            onToggle={toggle}
            showDate
          />
        </section>
      )}
    </div>
  );
}

function GroupedRows({
  rows,
  heading,
  completed,
  pendingKey,
  errors,
  onToggle,
  showDate = false,
}: {
  rows: Row[];
  heading: (group: StudentClassRef) => string;
  completed: Set<string>;
  pendingKey: string | null;
  errors: Record<string, string>;
  onToggle: (row: Row) => void;
  showDate?: boolean;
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
    <div className="space-y-6">
      {groups.map((section) => (
        <div key={section.group.classId} className="min-w-0 space-y-3">
          <h3 className="font-kufam text-sm font-medium text-gold-900">
            {heading(section.group)}
          </h3>
          <ul className="overflow-hidden rounded-3xl border border-gold-200 bg-gold-50">
            {section.rows.map((row, index) => {
              const key = occurrenceKey(row.task.id, row.date);
              return (
                <li
                  key={key}
                  className={cn(
                    "min-w-0 px-4 py-3",
                    index > 0 && "border-t border-gold-200",
                  )}
                >
                  <TaskRow
                    task={row.task}
                    dateLabel={showDate ? formatOccurrenceDate(row.date) : null}
                    done={completed.has(key)}
                    pending={pendingKey === key}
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
  dateLabel,
  done,
  pending,
  error,
  onToggle,
}: {
  task: ClassTask;
  dateLabel: string | null;
  done: boolean;
  pending: boolean;
  error: string | null;
  onToggle: () => void;
}) {
  const time = formatTaskTime(task.due_time);
  return (
    <div className="min-w-0">
      <div className="flex items-start gap-3">
        <button
          type="button"
          aria-pressed={done}
          aria-busy={pending}
          disabled={pending}
          onClick={onToggle}
          className={cn(
            "mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-xl border transition duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-700",
            done
              ? "border-gold-600 bg-gold-600 text-gold-1100"
              : "border-gold-300 bg-background text-gold-700 hover:border-gold-600 hover:bg-gold-100",
          )}
          aria-label={done ? `تراجع عن إنجاز ${task.title}` : `إنجاز ${task.title}`}
        >
          {pending ? (
            <Loader2 className="size-5 animate-spin" />
          ) : (
            <Check className="size-5" />
          )}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {dateLabel && (
              <p className="text-xs text-muted-foreground">{dateLabel}</p>
            )}
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-xs font-medium",
                done
                  ? "bg-gold-200 text-gold-1100"
                  : dateLabel
                    ? "bg-gold-600 text-gold-1100"
                    : "bg-gold-100 text-gold-900",
              )}
            >
              {done ? "منجزة" : dateLabel ? "فاتت" : "اليوم"}
            </span>
          </div>
          <p
            className={cn(
              "font-medium text-foreground",
              done && "text-muted-foreground line-through decoration-border",
            )}
          >
            {task.title}
          </p>
          <p className="mt-0.5 text-sm text-gold-800">
            {describeRecurrence(task)}
            {time ? ` · ${time}` : ""}
          </p>
          {task.description && (
            <details className="mt-2 text-sm text-muted-foreground">
              <summary className="cursor-pointer text-foreground">
                التفاصيل
              </summary>
              <p className="mt-1 whitespace-pre-wrap break-words">
                {task.description}
              </p>
            </details>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function WeekStrip({
  today,
  days,
  tasks,
  completed,
}: {
  today: string;
  days: string[];
  tasks: ClassTask[];
  completed: Set<string>;
}) {
  return (
    <section aria-label="هذا الأسبوع" className="min-w-0">
      <h2 className="mb-3 font-kufam text-xl font-semibold text-foreground">
        هذا الأسبوع
      </h2>
      <ol className="grid min-w-0 grid-cols-7 gap-1.5 rounded-3xl border border-gold-200 bg-gold-50 p-2 sm:gap-2 sm:p-3">
        {days.map((date) => {
          const weekday = weekdayIndex(date) ?? 0;
          const due = getDueTasksForDate(tasks, date);
          const done = due.filter((task) =>
            completed.has(occurrenceKey(task.id, date)),
          ).length;
          const isToday = date === today;
          const upcoming = date > today;
          const dayNumber = Number(date.slice(8, 10));
          return (
            <li
              key={date}
              className={cn(
                "flex min-w-0 flex-col items-center rounded-2xl px-0.5 py-2.5 text-center sm:py-3",
                isToday
                  ? "bg-gold-600 text-gold-1100"
                  : "bg-background text-foreground",
              )}
              aria-label={`${WEEKDAYS[weekday].label} ${dayNumber}: ${done} من ${due.length}`}
            >
              <p
                className={cn(
                  "truncate text-xs",
                  isToday ? "text-gold-1100/80" : "text-gold-800",
                )}
              >
                {WEEKDAYS[weekday].short}
              </p>
              <p className="mt-1 font-kufam text-lg leading-none sm:text-xl">
                {dayNumber}
              </p>
              <p
                className={cn(
                  "mt-1.5 text-xs tabular-nums",
                  isToday ? "text-gold-1100" : "text-gold-900",
                )}
              >
                {due.length === 0 ? "—" : `${done}/${due.length}`}
              </p>
              <p
                className={cn(
                  "mt-0.5 text-xs",
                  isToday ? "text-gold-1100" : "text-gold-800",
                )}
              >
                {isToday ? "اليوم" : upcoming && due.length > 0 ? "قادم" : "\u00a0"}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
