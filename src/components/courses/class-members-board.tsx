"use client";

import { InitialsAvatar } from "@/components/courses/initials-avatar";
import {
  EnrollmentEditDialog,
  WHATSAPP_STATUS_STYLE,
  WhatsappStatusBadge,
} from "@/components/courses/enrollment-edit-dialog";
import { LessonJourneyDialog } from "@/components/courses/lesson-journey";
import { ListRowActions } from "@/components/dashboard/list-row-actions";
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
import {
  ENROLLMENT_CLASS_ROLE_LABELS,
  ENROLLMENT_WHATSAPP_STATUSES,
  ENROLLMENT_WHATSAPP_STATUS_LABELS,
  type EnrollmentClassRole,
  type EnrollmentWhatsappStatus,
} from "@/lib/course-types";
import { whatsappUrl } from "@/lib/phone";
import { progressPercent, type TaskProgress } from "@/lib/tasks/progress";
import { cn } from "@/lib/utils";
import {
  ArrowDownAZ,
  BookOpen,
  ChartNoAxesColumnDecreasing,
  ChartNoAxesColumnIncreasing,
  GraduationCap,
  ListTodo,
  Pencil,
  Route,
  ShieldCheck,
  UserRound,
  UserRoundX,
  Users,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";

type SortKey = "name" | "behind" | "ahead";
type StateFilter = "enrolled" | "dropped";

const SORT_OPTIONS: Record<SortKey, { label: string; icon: LucideIcon }> = {
  name: { label: "الاسم", icon: ArrowDownAZ },
  behind: { label: "الأقل تقدّمًا أولًا", icon: ChartNoAxesColumnIncreasing },
  ahead: { label: "الأكثر تقدّمًا أولًا", icon: ChartNoAxesColumnDecreasing },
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
  courseId,
  courseTitle,
  thumbnailUrl,
  startsOn,
  learningHref,
  viewerId,
  board,
}: {
  courseId: number;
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
  const [whatsappFilter, setWhatsappFilter] = useState<
    EnrollmentWhatsappStatus[]
  >([]);
  const [openId, setOpenId] = useState<number | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [menuId, setMenuId] = useState<number | null>(null);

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
      if (!matchesSelection(whatsappFilter, member.whatsappStatus)) return false;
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
  }, [board.members, query, roleFilter, stateFilter, whatsappFilter, sort]);

  const journeyMember =
    openId == null
      ? null
      : (board.members.find((member) => member.enrollmentId === openId) ??
        null);

  const editMember =
    editId == null
      ? null
      : (board.members.find((member) => member.enrollmentId === editId) ??
        null);

  const filtering =
    query.trim() !== "" ||
    roleFilter.length > 0 ||
    stateFilter.length > 0 ||
    whatsappFilter.length > 0;

  function clearFilters() {
    setQuery("");
    setRoleFilter([]);
    setStateFilter([]);
    setWhatsappFilter([]);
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
            setWhatsappFilter([]);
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
                onOpenJourney={() => setOpenId(member.enrollmentId)}
                onEdit={() => setEditId(member.enrollmentId)}
                menuOpen={menuId === member.enrollmentId}
                onToggleMenu={() =>
                  setMenuId((current) =>
                    current === member.enrollmentId
                      ? null
                      : member.enrollmentId,
                  )
                }
                onCloseMenu={() => setMenuId(null)}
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

      {journeyMember && (
        <LessonJourneyDialog
          name={journeyMember.name}
          steps={journeyMember.journey}
          onClose={() => setOpenId(null)}
        />
      )}

      {editMember && (
        <EnrollmentEditDialog
          key={editMember.enrollmentId}
          courseId={courseId}
          enrollmentId={editMember.enrollmentId}
          name={editMember.name}
          classRole={editMember.classRole}
          whatsappStatus={editMember.whatsappStatus}
          canEditRole={false}
          onClose={() => setEditId(null)}
        />
      )}
    </div>
  );
}

function MemberItem({
  member,
  isViewer,
  tasksUnavailable,
  onOpenJourney,
  onEdit,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
}: {
  member: SupervisedMember;
  isViewer: boolean;
  tasksUnavailable: boolean;
  onOpenJourney: () => void;
  onEdit: () => void;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
}) {
  const dropped = isDropped(member);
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
{member.classRole === "supervisor" && (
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
          {dropped && (
            <StatusBadge
              size="sm"
              tone="rose"
              icon={<UserRoundX className="size-3" aria-hidden />}
              label="منسحب"
            />
          )}
          <WhatsappStatusBadge status={member.whatsappStatus} />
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

  // Inline icon buttons on large screens, a ⋯ menu below `lg`.
  const actions = (
    <ListRowActions
      ariaLabel={`خيارات ${member.name}`}
      menuPlacement="down"
      open={menuOpen}
      onToggle={onToggleMenu}
      onClose={onCloseMenu}
      items={[
        {
          key: "edit",
          label: "تعديل حالة واتساب",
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
          {actions}
        </div>
      </div>
    </li>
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
