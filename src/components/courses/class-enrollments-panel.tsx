"use client";

import { StarRating } from "@/components/courses/course-ui";
import {
  EnrollmentEditDialog,
  WHATSAPP_STATUS_STYLE,
  WhatsappStatusBadge,
} from "@/components/courses/enrollment-edit-dialog";
import { LessonJourneyDialog } from "@/components/courses/lesson-journey";
import { ListRowActions } from "@/components/dashboard/list-row-actions";
import {
  SearchFilterBar,
  matchesSelection,
} from "@/components/dashboard/search-filter-bar";
import {
  StatusBadge,
  type BadgeTone,
} from "@/components/dashboard/status-badge";
import { RemoteAvatar } from "@/components/remote-avatar";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatInstant } from "@/lib/course-schedule";
import {
  ENROLLMENT_CLASS_ROLE_LABELS,
  ENROLLMENT_WHATSAPP_STATUSES,
  ENROLLMENT_WHATSAPP_STATUS_LABELS,
  type CourseContent,
  type CourseEnrollmentWithMember,
  type EnrollmentClassRole,
  type EnrollmentWhatsappStatus,
} from "@/lib/course-types";
import {
  buildLessonJourney,
  type ContentCompletionRow,
  type JourneyStep,
} from "@/lib/lesson-journey";
import { MEMBER_GENDER_LABELS, type MemberGender } from "@/lib/profile-fields";
import { cn } from "@/lib/utils";
import {
  ArrowDownAZ,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  BookOpen,
  CalendarClock,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  Check,
  CheckCircle2,
  CircleDashed,
  Copy,
  Mars,
  Pencil,
  Route,
  ShieldCheck,
  UserPlus,
  UserRound,
  UserRoundX,
  Users,
  Venus,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

type SortKey = "name" | "progress" | "enrolled";
type ProgressState = "not_started" | "in_progress" | "completed" | "dropped";
type SortDir = "asc" | "desc";

const SORT_OPTIONS: Record<SortKey, { label: string; icon: LucideIcon }> = {
  name: { label: "الاسم", icon: ArrowDownAZ },
  progress: { label: "التقدّم", icon: ChartNoAxesColumnIncreasing },
  enrolled: { label: "تاريخ الالتحاق", icon: CalendarDays },
};

const GENDER_ICON: Record<MemberGender, { icon: LucideIcon; className: string }> =
  {
    male: { icon: Mars, className: "text-sky-600" },
    female: { icon: Venus, className: "text-rose-600" },
  };

/** Direction picked when switching to a sort key. */
const DEFAULT_DIR: Record<SortKey, SortDir> = {
  name: "asc",
  progress: "desc",
  enrolled: "desc",
};

function compareEnrollments(
  a: CourseEnrollmentWithMember,
  b: CourseEnrollmentWithMember,
  key: SortKey,
) {
  if (key === "progress") return a.progress_percentage - b.progress_percentage;
  if (key === "enrolled") return a.created_at.localeCompare(b.created_at);
  return a.member.name.localeCompare(b.member.name, "ar");
}

const PROGRESS_STATE: Record<
  ProgressState,
  { label: string; tone: BadgeTone; icon: LucideIcon }
> = {
  not_started: { label: "لم يبدأ", tone: "slate", icon: CircleDashed },
  in_progress: { label: "قيد التعلم", tone: "sky", icon: BookOpen },
  completed: { label: "مكتمل", tone: "emerald", icon: CheckCircle2 },
  dropped: { label: "منسحب", tone: "rose", icon: UserRoundX },
};

const PROGRESS_STATES = Object.keys(PROGRESS_STATE) as ProgressState[];

function progressState(enrollment: CourseEnrollmentWithMember): ProgressState {
  if (enrollment.status === "dropped") return "dropped";
  if (
    enrollment.status === "completed" ||
    enrollment.progress_percentage >= 100
  ) {
    return "completed";
  }
  return enrollment.progress_percentage > 0 ? "in_progress" : "not_started";
}

function phoneMatches(phone: string | null, digits: string) {
  return digits.length > 0 && (phone ?? "").replace(/\D/g, "").includes(digits);
}

/** "الملتحقون" section of the dashboard course page, for the selected class. */
export function ClassEnrollmentsPanel({
  courseId,
  enrollments,
  contents,
  completionRowsByEnrollment,
  today,
  ratingsByMember,
  pending,
  canEnroll,
  onEnroll,
}: {
  courseId: number;
  enrollments: CourseEnrollmentWithMember[];
  /** The selected class's lessons and exams, in course order. */
  contents: CourseContent[];
  completionRowsByEnrollment: Record<number, ContentCompletionRow[]>;
  /** YYYY-MM-DD in Casablanca: which lessons have opened. */
  today: string;
  ratingsByMember: Record<number, number>;
  pending: boolean;
  canEnroll: boolean;
  onEnroll: () => void;
}) {
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<EnrollmentClassRole[]>([]);
  const [genderFilter, setGenderFilter] = useState<MemberGender[]>([]);
  const [stateFilter, setStateFilter] = useState<ProgressState[]>([]);
  const [sort, setSort] = useState<SortKey>("name");
  const [dir, setDir] = useState<SortDir>(DEFAULT_DIR.name);
  const [whatsappFilter, setWhatsappFilter] = useState<
    EnrollmentWhatsappStatus[]
  >([]);
  const [journeyId, setJourneyId] = useState<number | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [menuId, setMenuId] = useState<number | null>(null);

  const journeys = useMemo(() => {
    const map = new Map<number, JourneyStep[]>();
    for (const item of enrollments) {
      map.set(
        item.id,
        buildLessonJourney(
          contents,
          completionRowsByEnrollment[item.id] ?? [],
          today,
        ),
      );
    }
    return map;
  }, [enrollments, contents, completionRowsByEnrollment, today]);

  const journeyEnrollment =
    journeyId == null
      ? null
      : (enrollments.find((item) => item.id === journeyId) ?? null);
  const editEnrollment =
    editId == null
      ? null
      : (enrollments.find((item) => item.id === editId) ?? null);

  const hasGender = enrollments.some((item) => item.member.gender != null);
  // Only offer the states someone in this class is actually in.
  const presentStates = useMemo(() => {
    const present = new Set(enrollments.map(progressState));
    return PROGRESS_STATES.filter((state) => present.has(state));
  }, [enrollments]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const digits = needle.replace(/\D/g, "");
    const filtered = enrollments.filter((item) => {
      const role = item.class_role ?? "participant";
      if (!matchesSelection(roleFilter, role)) return false;
      if (!matchesSelection(stateFilter, progressState(item))) return false;
      if (!matchesSelection(whatsappFilter, item.whatsapp_status)) return false;
      if (
        genderFilter.length > 0 &&
        (item.member.gender == null ||
          !genderFilter.includes(item.member.gender))
      ) {
        return false;
      }
      if (!needle) return true;
      return (
        item.member.name.toLowerCase().includes(needle) ||
        phoneMatches(item.member.phone, digits)
      );
    });
    const sign = dir === "asc" ? 1 : -1;
    return filtered.sort(
      (a, b) =>
        sign * compareEnrollments(a, b, sort) ||
        a.member.name.localeCompare(b.member.name, "ar"),
    );
  }, [
    enrollments,
    query,
    roleFilter,
    genderFilter,
    stateFilter,
    whatsappFilter,
    sort,
    dir,
  ]);

  const filtering =
    query.trim() !== "" ||
    roleFilter.length > 0 ||
    genderFilter.length > 0 ||
    stateFilter.length > 0 ||
    whatsappFilter.length > 0;

  function resetFilters() {
    setRoleFilter([]);
    setGenderFilter([]);
    setStateFilter([]);
    setWhatsappFilter([]);
  }

  function clearFilters() {
    setQuery("");
    resetFilters();
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-kufam text-xl font-semibold text-foreground">
            الملتحقون
          </h3>
          <p className="text-sm text-muted-foreground">
            من انضم لهذه الدفعة، مع إمكانية الإضافة اليدوية.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground tabular-nums">
            {enrollments.length} ملتحق
          </span>
          <Button
            type="button"
            size="sm"
            className="gap-1.5"
            disabled={!canEnroll || pending}
            onClick={onEnroll}
          >
            <UserPlus className="size-3.5" />
            إضافة ملتحق
          </Button>
        </div>
      </div>

      {enrollments.length > 0 && (
        <SearchFilterBar
          query={query}
          onQueryChange={setQuery}
          searchPlaceholder="ابحث بالاسم أو رقم الهاتف…"
          menuTitle="تصفية الملتحقين"
          onReset={resetFilters}
          extra={
            <>
              {filtering && (
                <p
                  className="text-sm whitespace-nowrap text-muted-foreground tabular-nums"
                  aria-live="polite"
                >
                  {visible.length} من {enrollments.length}
                </p>
              )}
              <Select
                value={sort}
                onValueChange={(value) => {
                  const key = value as SortKey;
                  setSort(key);
                  setDir(DEFAULT_DIR[key]);
                }}
              >
                <SelectTrigger aria-label="ترتيب حسب" className="w-auto gap-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(SORT_OPTIONS) as SortKey[]).map((key) => {
                    const { label, icon: Icon } = SORT_OPTIONS[key];
                    return (
                      <SelectItem key={key} value={key}>
                        <span className="flex items-center gap-2">
                          <Icon
                            className="size-3.5 shrink-0 text-muted-foreground"
                            aria-hidden
                          />
                          {label}
                        </span>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setDir((d) => (d === "asc" ? "desc" : "asc"))}
                aria-label={dir === "asc" ? "تصاعدي، اعكس الترتيب" : "تنازلي، اعكس الترتيب"}
                title={dir === "asc" ? "تصاعدي" : "تنازلي"}
              >
                {dir === "asc" ? (
                  <ArrowUpNarrowWide className="size-4" />
                ) : (
                  <ArrowDownWideNarrow className="size-4" />
                )}
              </Button>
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
                  label: ENROLLMENT_CLASS_ROLE_LABELS.participant,
                  tone: "emerald",
                  icon: <UserRound className="size-3.5" />,
                },
                {
                  key: "supervisor",
                  label: ENROLLMENT_CLASS_ROLE_LABELS.supervisor,
                  tone: "amber",
                  icon: <ShieldCheck className="size-3.5" />,
                },
              ],
            },
            {
              title: "الحالة",
              selected: stateFilter,
              onChange: (next) => setStateFilter(next as ProgressState[]),
              options:
                presentStates.length > 1
                  ? presentStates.map((state) => {
                      const { label, tone, icon: Icon } = PROGRESS_STATE[state];
                      return {
                        key: state,
                        label,
                        tone,
                        icon: <Icon className="size-3.5" />,
                      };
                    })
                  : [],
            },
            {
              title: "مجموعة واتساب",
              selected: whatsappFilter,
              onChange: (next) =>
                setWhatsappFilter(next as EnrollmentWhatsappStatus[]),
              options: ENROLLMENT_WHATSAPP_STATUSES.map((status) => {
                const { tone, icon: Icon } = WHATSAPP_STATUS_STYLE[status];
                return {
                  key: status,
                  label: ENROLLMENT_WHATSAPP_STATUS_LABELS[status],
                  tone,
                  icon: <Icon className="size-3.5" />,
                };
              }),
            },
            {
              title: "الجنس",
              selected: genderFilter,
              onChange: (next) => setGenderFilter(next as MemberGender[]),
              options: hasGender
                ? [
                    {
                      key: "male",
                      label: MEMBER_GENDER_LABELS.male,
                      tone: "sky",
                      icon: <Mars className="size-3.5" />,
                    },
                    {
                      key: "female",
                      label: MEMBER_GENDER_LABELS.female,
                      tone: "rose",
                      icon: <Venus className="size-3.5" />,
                    },
                  ]
                : [],
            },
          ]}
        />
      )}

      {visible.length > 0 ? (
        // The outer box owns the border and corners and clips; the inner one
        // scrolls, so the scrollbar stays inside the rounded frame.
        <div className="overflow-hidden rounded-3xl border border-border/70 bg-background/70 shadow-[0_4px_24px_-18px_color-mix(in_oklch,var(--foreground)_12%,transparent)]">
          <div
            role="region"
            aria-label="قائمة الملتحقين"
            tabIndex={0}
            className="scrollbar-soft max-h-[40rem] overflow-y-auto overscroll-contain focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
          >
            <ul>
              {visible.map((enrollment) => (
                <EnrollmentItem
                  key={enrollment.id}
                  enrollment={enrollment}
                  journey={journeys.get(enrollment.id) ?? []}
                  rating={ratingsByMember[enrollment.member_id]}
                  menuOpen={menuId === enrollment.id}
                  onToggleMenu={() =>
                    setMenuId((current) =>
                      current === enrollment.id ? null : enrollment.id,
                    )
                  }
                  onCloseMenu={() => setMenuId(null)}
                  onEdit={() => setEditId(enrollment.id)}
                  onOpenJourney={() => setJourneyId(enrollment.id)}
                />
              ))}
            </ul>
          </div>
        </div>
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

      {journeyEnrollment && (
        <LessonJourneyDialog
          name={journeyEnrollment.member.name}
          steps={journeys.get(journeyEnrollment.id) ?? []}
          onClose={() => setJourneyId(null)}
        />
      )}

      {editEnrollment && (
        <EnrollmentEditDialog
          key={editEnrollment.id}
          courseId={courseId}
          enrollmentId={editEnrollment.id}
          name={editEnrollment.member.name}
          classRole={editEnrollment.class_role ?? "participant"}
          whatsappStatus={editEnrollment.whatsapp_status}
          canEditRole
          onClose={() => setEditId(null)}
        />
      )}
    </section>
  );
}

function EnrollmentItem({
  enrollment,
  journey,
  rating,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
  onEdit,
  onOpenJourney,
}: {
  enrollment: CourseEnrollmentWithMember;
  journey: JourneyStep[];
  rating: number | undefined;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onEdit: () => void;
  onOpenJourney: () => void;
}) {
  const { member } = enrollment;
  const stateKey = progressState(enrollment);
  const state = PROGRESS_STATE[stateKey];
  const StateIcon = state.icon;
  const classRole = enrollment.class_role ?? "participant";
  const profileHref = `/dashboard/members/${member.id}`;
  const gender = member.gender ? GENDER_ICON[member.gender] : null;
  const GenderIcon = gender?.icon;

  const completed = journey.filter((step) => step.state === "completed");
  const examCount = completed.filter((step) => step.type === "exam").length;
  const lessonCount = completed.length - examCount;

  return (
    <li className="border-b border-border/60 px-4 py-4 last:border-b-0 sm:px-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-4">
        <div className="flex min-w-0 items-center gap-3 lg:flex-1">
          <Link
            href={profileHref}
            tabIndex={-1}
            aria-hidden
            className="shrink-0 transition hover:opacity-90"
          >
            <RemoteAvatar
              src={member.avatar}
              alt=""
              className="size-11 shrink-0 rounded-2xl object-cover"
              fallback={
                <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/8 font-kufam text-sm text-primary">
                  {member.name.trim().charAt(0) || "؟"}
                </div>
              }
            />
          </Link>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <Link
                href={profileHref}
                className="min-w-0 break-words font-kufam text-lg leading-snug text-foreground transition-colors hover:text-primary"
              >
                {member.name}
              </Link>
              {gender && GenderIcon && member.gender && (
                <span
                  title={MEMBER_GENDER_LABELS[member.gender]}
                  className={cn("shrink-0", gender.className)}
                >
                  <GenderIcon className="size-4" aria-hidden />
                  <span className="sr-only">
                    {MEMBER_GENDER_LABELS[member.gender]}
                  </span>
                </span>
              )}
              {classRole === "supervisor" && (
                <span
                  title={ENROLLMENT_CLASS_ROLE_LABELS.supervisor}
                  className="shrink-0 text-amber-600"
                >
                  <ShieldCheck className="size-4" aria-hidden />
                  <span className="sr-only">
                    {ENROLLMENT_CLASS_ROLE_LABELS.supervisor}
                  </span>
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <PhoneNumber phone={member.phone} name={member.name} />
              <span className="inline-flex items-center gap-1">
                <CalendarClock className="size-3.5 shrink-0" aria-hidden />
                التحق {formatInstant(enrollment.created_at, { time: true })}
              </span>
              {completed.length > 0 && (
                <span>
                  أكمل {lessonCount} درس
                  {examCount > 0 ? ` · ${examCount} تقويم` : ""}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:justify-end">
          <WhatsappStatusBadge status={enrollment.whatsapp_status} />
          {rating && <StarRating value={rating} />}
          {stateKey === "in_progress" && (
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground tabular-nums">
              {Math.round(enrollment.progress_percentage)}%
            </span>
          )}
          <StatusBadge
            tone={state.tone}
            iconOnly
            icon={<StateIcon className="size-4" aria-hidden />}
            label={state.label}
          />
          <ListRowActions
            ariaLabel={`خيارات ${member.name}`}
            menuPlacement="down"
            open={menuOpen}
            onToggle={onToggleMenu}
            onClose={onCloseMenu}
            items={[
              {
                key: "edit",
                label: "تعديل",
                icon: <Pencil className="size-3.5" />,
                onClick: onEdit,
              },
              {
                key: "journey",
                label: "مسار الدروس",
                icon: <Route className="size-3.5" />,
                onClick: onOpenJourney,
              },
            ]}
          />
        </div>
      </div>
    </li>
  );
}

function PhoneNumber({ phone, name }: { phone: string | null; name: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (!phone) return <span>لا رقم هاتف</span>;

  return (
    <span className="inline-flex items-center gap-1">
      <span dir="ltr" className="tabular-nums text-foreground/80">
        {phone}
      </span>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          event.preventDefault();
          void navigator.clipboard.writeText(phone).then(
            () => {
              setCopied(true);
              toast.success("تم نسخ الرقم");
            },
            () => toast.error("تعذر نسخ الرقم"),
          );
        }}
        aria-label={`نسخ رقم ${name}`}
        title="نسخ الرقم"
        className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {copied ? (
          <Check className="size-3.5 text-emerald-600" aria-hidden />
        ) : (
          <Copy className="size-3.5" aria-hidden />
        )}
      </button>
    </span>
  );
}
