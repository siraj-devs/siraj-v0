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
    <div className="flex min-w-0 flex-col gap-8">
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
            <p className="text-sm text-muted-foreground">
              {doneToday} من {todayRows.length}
            </p>
          )}
        </div>
        {todayRows.length > 0 && (
          <div
            className="h-1.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={doneToday}
            aria-valuemin={0}
            aria-valuemax={todayRows.length}
            aria-label="مهام اليوم"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width]"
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
          <div className="rounded-3xl border border-dashed border-border px-6 py-14 text-center">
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
          <h3 className="text-sm font-medium text-muted-foreground">
            {heading(section.group)}
          </h3>
          <ul className="overflow-hidden rounded-3xl border border-border/80 bg-background/70">
            {section.rows.map((row, index) => {
              const key = occurrenceKey(row.task.id, row.date);
              return (
                <li
                  key={key}
                  className={cn(
                    "min-w-0 px-4 py-3",
                    index > 0 && "border-t border-border/80",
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
            "mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-xl border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            done
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-background text-muted-foreground/40 hover:border-primary/40 hover:text-primary",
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
                "rounded-full px-2 py-0.5 text-xs",
                done
                  ? "bg-primary/15 text-foreground"
                  : dateLabel
                    ? "bg-amber-500/10 text-amber-800 dark:text-amber-200"
                    : "bg-muted text-muted-foreground",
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
          <p className="text-xs text-muted-foreground">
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
      <ol className="grid min-w-0 grid-cols-7 gap-1.5">
        {days.map((date) => {
          const weekday = weekdayIndex(date) ?? 0;
          const due = getDueTasksForDate(tasks, date);
          const done = due.filter((task) =>
            completed.has(occurrenceKey(task.id, date)),
          ).length;
          const isToday = date === today;
          const upcoming = date > today;
          return (
            <li
              key={date}
              className={cn(
                "min-w-0 rounded-2xl border px-1 py-2.5 text-center",
                isToday
                  ? "border-primary/50 bg-primary/10"
                  : "border-border/80 bg-background/70",
              )}
              aria-label={`${WEEKDAYS[weekday].label}: ${done} من ${due.length}`}
            >
              <p className="truncate text-xs text-muted-foreground">
                {WEEKDAYS[weekday].short}
              </p>
              <p className="mt-1 text-sm font-medium text-foreground">
                {due.length === 0 ? "—" : `${done}/${due.length}`}
              </p>
              <p className="text-[11px] leading-tight text-muted-foreground">
                {isToday ? "اليوم" : upcoming && due.length > 0 ? "قادم" : "\u00a0"}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
