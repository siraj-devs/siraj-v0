"use client";

import { StarRating } from "@/components/courses/course-ui";
import { EnrollmentEditDialog } from "@/components/courses/enrollment-edit-dialog";
import { LessonJourneyDialog } from "@/components/courses/lesson-journey";
import {
  CopyButton,
  PhoneNumber,
} from "@/components/courses/participant-contact";
import {
  LEARNING_STATE_STYLE,
  ParticipantSortControls,
  learningStateFilterGroup,
} from "@/components/courses/participant-list-controls";
import {
  SelectAllRow,
  SelectParticipant,
  WhatsappSelectionBar,
  WhatsappStatusSelect,
  useWhatsappReminder,
  whatsappFilterGroup,
} from "@/components/courses/whatsapp-tracking";
import { ListRowActions } from "@/components/dashboard/list-row-actions";
import {
  SearchFilterBar,
  matchesSelection,
  toggleInList,
} from "@/components/dashboard/search-filter-bar";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { RemoteAvatar } from "@/components/remote-avatar";
import { Button } from "@/components/ui/button";
import { formatInstant } from "@/lib/course-schedule";
import {
  ENROLLMENT_CLASS_ROLE_LABELS,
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
import {
  DEFAULT_SORT_DIR,
  learningState,
  sortParticipants,
  type LearningState,
  type ParticipantSortKey,
  type SortDir,
} from "@/lib/participant-list";
import { phoneMatches } from "@/lib/phone";
import { MEMBER_GENDER_LABELS, type MemberGender } from "@/lib/profile-fields";
import { cn } from "@/lib/utils";
import {
  BellRing,
  CalendarClock,
  Mars,
  Pencil,
  Route,
  ShieldCheck,
  UserPlus,
  UserRound,
  Users,
  Venus,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

const GENDER_ICON: Record<
  MemberGender,
  { icon: LucideIcon; className: string }
> = {
  male: { icon: Mars, className: "text-sky-600" },
  female: { icon: Venus, className: "text-rose-600" },
};

/** Learning state from the enrollment, the same rule as the supervisor page. */
function enrollmentState(enrollment: CourseEnrollmentWithMember) {
  return learningState({
    status: enrollment.status,
    progress: enrollment.progress_percentage,
  });
}

/** "الملتحقون" section of the dashboard course page, for the selected class. */
export function ClassEnrollmentsPanel({
  courseId,
  courseTitle,
  groupGenders,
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
  courseTitle: string;
  /** Genders whose WhatsApp group link is set for this class. */
  groupGenders: MemberGender[];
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
  const [stateFilter, setStateFilter] = useState<LearningState[]>([]);
  const [sort, setSort] = useState<ParticipantSortKey>("name");
  const [dir, setDir] = useState<SortDir>(DEFAULT_SORT_DIR.name);
  const [whatsappFilter, setWhatsappFilter] = useState<
    EnrollmentWhatsappStatus[]
  >([]);
  const [picked, setPicked] = useState<number[]>([]);
  const reminderFor = useWhatsappReminder({ courseId, courseTitle });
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
  const presentStates = useMemo(
    () => new Set(enrollments.map(enrollmentState)),
    [enrollments],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = enrollments.filter((item) => {
      if (!matchesSelection(whatsappFilter, item.whatsapp_status)) return false;
      const role = item.class_role ?? "participant";
      if (!matchesSelection(roleFilter, role)) return false;
      if (!matchesSelection(stateFilter, enrollmentState(item))) return false;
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
        phoneMatches(item.member.phone, needle)
      );
    });
    return sortParticipants(filtered, sort, dir, (item) => ({
      name: item.member.name,
      progress: item.progress_percentage,
      enrolledAt: item.created_at,
    }));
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

  const visibleIds = visible.map((item) => item.id);
  const selectedIds = visibleIds.filter((id) => picked.includes(id));

  const filtering =
    whatsappFilter.length > 0 ||
    query.trim() !== "" ||
    roleFilter.length > 0 ||
    genderFilter.length > 0 ||
    stateFilter.length > 0;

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
              <ParticipantSortControls
                sort={sort}
                dir={dir}
                onChange={(nextSort, nextDir) => {
                  setSort(nextSort);
                  setDir(nextDir);
                }}
              />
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
            learningStateFilterGroup(
              presentStates,
              stateFilter,
              setStateFilter,
            ),
            whatsappFilterGroup(whatsappFilter, setWhatsappFilter),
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
          <SelectAllRow
            visibleIds={visibleIds}
            selectedIds={selectedIds}
            onSelect={setPicked}
          />
          <div
            role="region"
            aria-label="قائمة الملتحقين"
            tabIndex={0}
            className="scrollbar-soft max-h-[40rem] overflow-y-auto focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
          >
            <ul>
              {visible.map((enrollment) => (
                <EnrollmentItem
                  key={enrollment.id}
                  courseId={courseId}
                  enrollment={enrollment}
                  selected={selectedIds.includes(enrollment.id)}
                  onSelect={() =>
                    setPicked(toggleInList(selectedIds, enrollment.id))
                  }
                  onRemind={reminderFor({
                    enrollmentId: enrollment.id,
                    classId: enrollment.class_id,
                    name: enrollment.member.name,
                    phone: enrollment.member.phone,
                    status: enrollment.status,
                    whatsappStatus: enrollment.whatsapp_status,
                    hasGroup:
                      enrollment.member.gender != null &&
                      groupGenders.includes(enrollment.member.gender),
                  })}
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
              ? "لا أحد يطابق البحث والفلاتر الحالية."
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
              عرض الجميع
            </Button>
          )}
        </div>
      )}

      <WhatsappSelectionBar
        courseId={courseId}
        selectedIds={selectedIds}
        onSelect={setPicked}
      />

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
          onClose={() => setEditId(null)}
        />
      )}
    </section>
  );
}

function EnrollmentItem({
  courseId,
  selected,
  onSelect,
  onRemind,
  enrollment,
  journey,
  rating,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
  onEdit,
  onOpenJourney,
}: {
  courseId: number;
  selected: boolean;
  onSelect: () => void;
  /** Null when there is nothing to remind them about. */
  onRemind: (() => void) | null;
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
  const stateKey = enrollmentState(enrollment);
  const state = LEARNING_STATE_STYLE[stateKey];
  const StateIcon = state.icon;
  const classRole = enrollment.class_role ?? "participant";
  const profileHref = `/dashboard/members/${member.id}`;
  const gender = member.gender ? GENDER_ICON[member.gender] : null;
  const GenderIcon = gender?.icon;

  const completed = journey.filter((step) => step.state === "completed");
  const examCount = completed.filter((step) => step.type === "exam").length;
  const lessonCount = completed.length - examCount;

  return (
    <li
      className={cn(
        "border-b border-border/60 px-4 py-4 last:border-b-0 sm:px-6",
        selected && "bg-primary/5",
      )}
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-4">
        <div className="flex min-w-0 items-center gap-3 lg:flex-1">
          <SelectParticipant
            name={member.name}
            checked={selected}
            onChange={onSelect}
          />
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
                className="min-w-0 font-kufam text-lg leading-snug break-words text-foreground transition-colors hover:text-primary"
              >
                {member.name}
              </Link>
              <CopyButton
                value={member.name}
                label={`نسخ اسم ${member.name}`}
                successMessage="تم نسخ الاسم"
              />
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
          {/* Fixed columns, so rows line up with or without a reminder. */}
          <div className="flex lg:w-32 lg:shrink-0 lg:justify-end">
            <WhatsappStatusSelect
              courseId={courseId}
              enrollmentId={enrollment.id}
              name={member.name}
              status={enrollment.whatsapp_status}
            />
          </div>
          <div className="flex lg:w-32 lg:shrink-0 lg:justify-end">
            <ListRowActions
              ariaLabel={`خيارات ${member.name}`}
              menuPlacement="down"
              open={menuOpen}
              onToggle={onToggleMenu}
              onClose={onCloseMenu}
              items={[
                ...(onRemind
                  ? [
                      {
                        key: "remind",
                        label: "تذكير واتساب",
                        icon: <BellRing className="size-3.5" />,
                        onClick: onRemind,
                      },
                    ]
                  : []),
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
      </div>
    </li>
  );
}
