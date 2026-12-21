"use client";

import { CONTENT_TYPE_ICON } from "@/components/courses/course-ui";
import { InitialsAvatar } from "@/components/courses/initials-avatar";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import {
  SearchFilterBar,
  matchesSelection,
} from "@/components/dashboard/search-filter-bar";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { Rosette } from "@/components/islamic-motif";
import { RemoteAvatar } from "@/components/remote-avatar";
import { SocialIcon } from "@/components/social-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  ClassSupervisionBoard,
  SupervisedMember,
} from "@/lib/class-supervision";
import { formatClassDate } from "@/lib/course-schedule";
import {
  ENROLLMENT_CLASS_ROLE_LABELS,
  type EnrollmentClassRole,
} from "@/lib/course-types";
import type { JourneyStep } from "@/lib/lesson-journey";
import { whatsappUrl } from "@/lib/phone";
import { progressPercent, type TaskProgress } from "@/lib/tasks/progress";
import { cn } from "@/lib/utils";
import {
  ArrowDownUp,
  BookOpen,
  CheckCircle2,
  CircleDot,
  GraduationCap,
  Hourglass,
  ListTodo,
  Lock,
  Route,
  ShieldCheck,
  UserRound,
  UserRoundX,
  Users,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useId, useMemo, useState } from "react";

type SortKey = "name" | "behind" | "ahead";
type StateFilter = "enrolled" | "dropped";

const SORT_LABELS: Record<SortKey, string> = {
  name: "الاسم",
  behind: "الأقل تقدّمًا أولًا",
  ahead: "الأكثر تقدّمًا أولًا",
};

const ROLE_ICON: Record<EnrollmentClassRole, LucideIcon> = {
  supervisor: ShieldCheck,
  participant: UserRound,
};

/** Average of the lesson and task percentages that have something due. */
function overallPercent(member: SupervisedMember) {
  const parts = [member.lessons, member.tasks].filter((part) => part.due > 0);
  if (parts.length === 0) return 0;
  return (
    parts.reduce((sum, part) => sum + progressPercent(part), 0) / parts.length
  );
}

function isDropped(member: SupervisedMember) {
  return member.status === "dropped";
}

export function ClassMembersBoard({
  courseTitle,
  thumbnailUrl,
  startsOn,
  learningHref,
  viewerId,
  board,
}: {
  courseTitle: string;
  thumbnailUrl: string | null;
  startsOn: string;
  learningHref: string | null;
  viewerId: number;
  board: ClassSupervisionBoard;
}) {
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<EnrollmentClassRole[]>([]);
  const [stateFilter, setStateFilter] = useState<StateFilter[]>([]);
  const [sort, setSort] = useState<SortKey>("name");
  const [openId, setOpenId] = useState<number | null>(null);

  const counts = useMemo(() => {
    const enrolled = board.members.filter((member) => !isDropped(member));
    return {
      participant: enrolled.filter((m) => m.classRole === "participant").length,
      supervisor: enrolled.filter((m) => m.classRole === "supervisor").length,
      dropped: board.members.length - enrolled.length,
    };
  }, [board.members]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const digits = needle.replace(/\D/g, "");
    const filtered = board.members.filter((member) => {
      if (!matchesSelection(roleFilter, member.classRole)) return false;
      const state: StateFilter = isDropped(member) ? "dropped" : "enrolled";
      if (!matchesSelection(stateFilter, state)) return false;
      if (!needle) return true;
      if (member.name.toLowerCase().includes(needle)) return true;
      return (
        digits.length > 0 &&
        (member.phone ?? "").replace(/\D/g, "").includes(digits)
      );
    });
    // Dropped members always sit below those still enrolled.
    return filtered.sort((a, b) => {
      if (isDropped(a) !== isDropped(b)) return isDropped(a) ? 1 : -1;
      if (sort !== "name") {
        const diff = overallPercent(a) - overallPercent(b);
        if (diff !== 0) return sort === "behind" ? diff : -diff;
      }
      return a.name.localeCompare(b.name, "ar");
    });
  }, [board.members, query, roleFilter, stateFilter, sort]);

  const filtering =
    query.trim() !== "" || roleFilter.length > 0 || stateFilter.length > 0;

  function clearFilters() {
    setQuery("");
    setRoleFilter([]);
    setStateFilter([]);
  }

  return (
    <div className="flex flex-col gap-8 md:gap-10">
      <DashboardHeader
        eyebrow="متابعة الدفعة"
        title={courseTitle}
        media={
          <div className="relative aspect-video w-full max-w-64 shrink-0 overflow-hidden rounded-2xl border border-border/70 bg-muted/30 sm:w-44">
            {thumbnailUrl ? (
              <Image
                src={thumbnailUrl}
                alt=""
                fill
                sizes="(min-width: 640px) 176px, 256px"
                className="object-cover"
              />
            ) : (
              <div className="flex size-full items-center justify-center text-primary/35">
                <Rosette className="size-10" />
              </div>
            )}
          </div>
        }
        description={`تقدّم ملتحقي دفعتك في الدروس والمهام منذ بداية التعلم في ${startsOn}. افتح أي ملتحق لترى مساره في الدروس.`}
        action={
          learningHref ? (
            <Link
              href={learningHref}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground"
            >
              <GraduationCap className="size-4" />
              دروس الدفعة
            </Link>
          ) : undefined
        }
        stats={[
          {
            key: "participant",
            label: "المشاركون",
            value: counts.participant,
            icon: <UserRound className="size-3.5" />,
          },
          {
            key: "supervisor",
            label: "المشرفون",
            value: counts.supervisor,
            icon: <ShieldCheck className="size-3.5" />,
          },
          {
            key: "dropped",
            label: "المنسحبون",
            value: counts.dropped,
            icon: <UserRoundX className="size-3.5" />,
          },
        ]}
      />

      <section aria-label="الملتحقون" className="min-w-0 space-y-4">
        <SearchFilterBar
          query={query}
          onQueryChange={setQuery}
          searchPlaceholder="ابحث بالاسم أو رقم الهاتف…"
          menuTitle="تصفية الملتحقين"
          onReset={() => {
            setRoleFilter([]);
            setStateFilter([]);
          }}
          extra={
            <>
              <p
                className="text-sm whitespace-nowrap text-muted-foreground tabular-nums"
                aria-live="polite"
              >
                {visible.length} من {board.members.length}
              </p>
              <Select
                value={sort}
                onValueChange={(value) => setSort(value as SortKey)}
              >
                <SelectTrigger
                  aria-label="ترتيب القائمة"
                  className="w-auto gap-2"
                >
                  <ArrowDownUp
                    className="size-3.5 text-muted-foreground"
                    aria-hidden
                  />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
                    <SelectItem key={key} value={key}>
                      {SORT_LABELS[key]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </>
          }
          groups={[
            {
              title: "الدور",
              selected: roleFilter,
              onChange: (next) => setRoleFilter(next as EnrollmentClassRole[]),
              options: [
                {
                  key: "participant",
                  label: "مشارك",
                  tone: "sky",
                  icon: <UserRound className="size-3.5" />,
                },
                {
                  key: "supervisor",
                  label: "مشرف",
                  tone: "violet",
                  icon: <ShieldCheck className="size-3.5" />,
                },
              ],
            },
            {
              title: "الحالة",
              selected: stateFilter,
              onChange: (next) => setStateFilter(next as StateFilter[]),
              options:
                counts.dropped > 0
                  ? [
                      {
                        key: "enrolled",
                        label: "ملتحق",
                        tone: "emerald",
                        icon: <UserRound className="size-3.5" />,
                      },
                      {
                        key: "dropped",
                        label: "منسحب",
                        tone: "rose",
                        icon: <UserRoundX className="size-3.5" />,
                      },
                    ]
                  : [],
            },
          ]}
        />

        {board.tasksUnavailable && (
          <p
            role="status"
            className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            تعذر تحميل إنجاز المهام، فتقدّم المهام غير معروض الآن. حدّث الصفحة
            بعد قليل.
          </p>
        )}

        {visible.length > 0 ? (
          <ol className="rounded-3xl border border-border/70 bg-background/70 shadow-[0_4px_24px_-18px_color-mix(in_oklch,var(--foreground)_12%,transparent)]">
            {visible.map((member) => (
              <MemberItem
                key={member.enrollmentId}
                member={member}
                isViewer={member.memberId === viewerId}
                tasksUnavailable={board.tasksUnavailable}
                open={openId === member.enrollmentId}
                onToggle={() =>
                  setOpenId((current) =>
                    current === member.enrollmentId
                      ? null
                      : member.enrollmentId,
                  )
                }
              />
            ))}
          </ol>
        ) : (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-border px-6 py-12 text-center">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Users className="size-5" />
            </span>
            <p className="mt-3 font-kufam text-lg text-foreground">
              {filtering ? "لا نتائج مطابقة" : "لا ملتحقين بعد"}
            </p>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {filtering
                ? "جرّب اسمًا آخر أو امسح الفلاتر."
                : "يظهر هنا كل من يلتحق بهذه الدفعة."}
            </p>
            {filtering && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-5"
                onClick={clearFilters}
              >
                مسح الفلاتر
              </Button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function MemberItem({
  member,
  isViewer,
  tasksUnavailable,
  open,
  onToggle,
}: {
  member: SupervisedMember;
  isViewer: boolean;
  tasksUnavailable: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const panelId = useId();
  const dropped = isDropped(member);
  const RoleIcon = ROLE_ICON[member.classRole];
  const whatsapp = whatsappUrl(member.phone);

  const identity = (
    <div className="flex min-w-0 items-center gap-3">
      <RemoteAvatar
        src={member.avatar}
        alt=""
        className={cn(
          "size-11 shrink-0 rounded-2xl object-cover",
          dropped && "opacity-60 grayscale",
        )}
        fallback={
          <InitialsAvatar
            name={member.name}
            className={cn(
              "size-11 text-sm",
              dropped && "bg-muted text-muted-foreground",
            )}
          />
        }
      />
      <div className="min-w-0 space-y-1">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <p
            className={cn(
              "truncate font-medium",
              dropped ? "text-muted-foreground" : "text-foreground",
            )}
          >
            {member.name}
          </p>
          <StatusBadge
            size="sm"
            iconOnly
            tone={member.classRole === "supervisor" ? "violet" : "sky"}
            icon={<RoleIcon className="size-3" aria-hidden />}
            label={ENROLLMENT_CLASS_ROLE_LABELS[member.classRole]}
          />
          {dropped && (
            <StatusBadge
              size="sm"
              tone="rose"
              icon={<UserRoundX className="size-3" aria-hidden />}
              label="منسحب"
            />
          )}
          {isViewer && <Badge variant="muted">أنت</Badge>}
        </div>
        {whatsapp ? (
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`مراسلة ${member.name} على واتساب (يفتح في نافذة جديدة)`}
            className="inline-flex items-center gap-1.5 rounded-md text-sm text-muted-foreground transition-colors hover:text-emerald-700 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <SocialIcon
              label="whatsapp"
              title="واتساب"
              className="size-3.5 shrink-0"
            />
            <span dir="ltr" className="tabular-nums">
              {member.phone}
            </span>
          </a>
        ) : (
          <p className="text-sm text-muted-foreground">
            {member.phone ? (
              <span dir="ltr" className="tabular-nums">
                {member.phone}
              </span>
            ) : (
              "لا رقم هاتف"
            )}
          </p>
        )}
      </div>
    </div>
  );

  const meters = (
    <div className="grid grid-cols-2 gap-4 sm:gap-6">
      <ProgressMeter icon={BookOpen} label="الدروس" value={member.lessons} />
      <ProgressMeter
        icon={ListTodo}
        label="المهام"
        value={member.tasks}
        unavailable={tasksUnavailable}
      />
    </div>
  );

  const toggle = (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-expanded={open}
      aria-controls={panelId}
      aria-label={`مسار الدروس: ${member.name}`}
      title="مسار الدروس"
      onClick={onToggle}
      className={cn(
        "[&_svg]:size-4",
        open && "border-primary/40 bg-primary/10 text-primary",
      )}
    >
      <Route aria-hidden />
    </Button>
  );

  const panel = open && (
    <div
      id={panelId}
      className="border-t border-border/60 bg-muted/20 px-4 py-4 sm:px-6"
    >
      <LessonJourney steps={member.journey} />
    </div>
  );

  return (
    <li
      className={cn(
        "border-b border-border/60 last:border-b-0",
        isViewer && "bg-primary/5",
        dropped && "bg-muted/30",
      )}
    >
      <div className="relative flex flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:gap-8">
        <div className="min-w-0 pe-12 lg:flex-1 lg:pe-0">{identity}</div>
        <div className="lg:w-80 lg:shrink-0">{meters}</div>
        {/* Top corner on small screens, end of the row on large ones. */}
        <div className="absolute end-4 top-4 sm:end-6 lg:static lg:shrink-0">
          {toggle}
        </div>
      </div>
      {panel}
    </li>
  );
}

const STEP_STYLE: Record<
  JourneyStep["state"],
  { icon: LucideIcon; tile: string }
> = {
  completed: { icon: CheckCircle2, tile: "bg-emerald-50 text-emerald-700" },
  pending_review: { icon: Hourglass, tile: "bg-amber-50 text-amber-700" },
  open: { icon: CircleDot, tile: "bg-sky-50 text-sky-700" },
  locked: { icon: Lock, tile: "bg-muted text-muted-foreground" },
};

const STATE_LABEL: Record<JourneyStep["state"], string> = {
  completed: "مكتمل",
  pending_review: "بانتظار التصحيح",
  open: "مفتوح",
  locked: "مقفل",
};

/** The line under a step's title: dates, exam result or what unlocks it. */
function stepNote(step: JourneyStep): string | null {
  const exam = step.type === "exam";
  const on = step.at ? formatClassDate(step.at) : null;
  switch (step.state) {
    case "completed":
      if (exam) {
        const score =
          step.examScore != null ? `النتيجة ${step.examScore}%` : "صُحّح";
        return on ? `${score}، سُلّم ${on}` : score;
      }
      return on ? `أكمله ${on}` : null;
    case "pending_review":
      return on ? `بانتظار التصحيح، سُلّم ${on}` : "بانتظار التصحيح";
    case "open":
      return exam ? "التقويم متاح ولم يُسلّمه بعد" : "متاح ولم يكمله بعد";
    case "locked":
      return step.opensOn
        ? `يفتح ${formatClassDate(step.opensOn)}`
        : "يفتح بعد إكمال الدرس السابق";
  }
}

function LessonJourney({ steps }: { steps: JourneyStep[] }) {
  if (steps.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        لا دروس في هذه الدفعة بعد.
      </p>
    );
  }
  const done = steps.filter((step) => step.state === "completed").length;
  const pending = steps.filter(
    (step) => step.state === "pending_review",
  ).length;

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        أكمل {done} من {steps.length}
        {pending > 0 ? `، و${pending} بانتظار التصحيح` : ""}
      </p>
      <ol className="space-y-2">
        {steps.map((step, index) => {
          const { icon: StateIcon, tile } = STEP_STYLE[step.state];
          const TypeIcon = CONTENT_TYPE_ICON[step.type];
          const note = stepNote(step);
          return (
            <li
              key={step.contentId}
              className="flex items-start gap-3 rounded-2xl border border-border/70 bg-background px-3 py-2.5"
            >
              <span
                className={cn(
                  "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl",
                  tile,
                )}
              >
                <StateIcon className="size-4" aria-hidden />
                <span className="sr-only">{STATE_LABEL[step.state]}</span>
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p
                  className={cn(
                    "flex items-center gap-1.5 text-sm leading-6",
                    step.state === "locked"
                      ? "text-muted-foreground"
                      : "text-foreground",
                  )}
                >
                  <span className="font-kufam text-xs text-muted-foreground tabular-nums">
                    {index + 1}
                  </span>
                  <TypeIcon
                    className="size-3.5 shrink-0 text-primary"
                    aria-hidden
                  />
                  <span className="min-w-0 break-words">{step.title}</span>
                </p>
                {note && (
                  <p className="text-xs text-muted-foreground">{note}</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Soft bar colour by how far along: gold from 75%, then blue, orange, red. */
function progressTone(percent: number) {
  if (percent >= 75) return "bg-gold-500";
  if (percent >= 50) return "bg-sky-300";
  if (percent >= 25) return "bg-orange-300";
  return "bg-rose-300";
}

function ProgressMeter({
  icon: Icon,
  label,
  value,
  unavailable = false,
}: {
  icon: LucideIcon;
  label: string;
  value: TaskProgress;
  unavailable?: boolean;
}) {
  const percent = progressPercent(value);
  const empty = unavailable || value.due === 0;
  return (
    <div className="min-w-0 space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <Icon className="size-3.5 shrink-0 text-primary" aria-hidden />
          {label}
        </span>
        <span className="font-medium text-foreground tabular-nums">
          {unavailable
            ? "—"
            : value.due === 0
              ? "لا شيء بعد"
              : `${Math.min(value.done, value.due)} من ${value.due}`}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={empty ? undefined : percent}
        aria-valuetext={
          empty ? "لا بيانات" : `${percent}% (${value.done} من ${value.due})`
        }
        className="h-1.5 overflow-hidden rounded-full bg-muted"
      >
        {!empty && (
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none",
              progressTone(percent),
            )}
            style={{ width: `${percent}%` }}
          />
        )}
      </div>
    </div>
  );
}
