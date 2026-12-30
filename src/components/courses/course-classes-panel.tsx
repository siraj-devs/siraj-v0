"use client";

import {
  createCourseClass,
  deleteCourseClass,
  updateCourseClass,
} from "@/app/actions/courses";
import { ConfirmDeleteModal } from "@/components/confirm-delete-modal";
import { ClassPhaseBadges } from "@/components/courses/class-phase-badge";
import { FormDialog } from "@/components/dashboard/form-dialog";
import { FormSection } from "@/components/dashboard/form-section";
import { KebabMenu } from "@/components/dashboard/kebab-menu";
import { SectionHeader } from "@/components/dashboard/section-header";
import { EmptyState } from "@/components/empty-state";
import { SocialIcon } from "@/components/social-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, REQUIRED_MARK } from "@/components/ui/label";
import { arabicCount } from "@/lib/arabic-count";
import {
  describeLearningPeriod,
  formatRegistrationWindow,
  type CourseClass,
} from "@/lib/course-schedule";
import { cn } from "@/lib/utils";
import {
  EMPTY_WHATSAPP_LINKS,
  type ClassWhatsappLinks,
} from "@/lib/whatsapp-group-link";
import {
  Book,
  CalendarRange,
  CircleHelp,
  GraduationCap,
  Mars,
  Pencil,
  Plus,
  Trash2,
  Users,
  Venus,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";

const WHATSAPP_FIELDS = [
  {
    gender: "male",
    label: "رابط مجموعة الرجال",
    icon: Mars,
    iconClassName: "text-sky-600",
  },
  {
    gender: "female",
    label: "رابط مجموعة النساء",
    icon: Venus,
    iconClassName: "text-rose-600",
  },
] as const;

type ClassSummary = { lessons: number; exams: number; participants: number };

export function CourseClassesPanel({
  courseId,
  classes,
  selectedId,
  onSelect,
  summaries = {},
  whatsappLinks,
  today,
}: {
  courseId: number;
  classes: CourseClass[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  summaries?: Record<number, ClassSummary>;
  whatsappLinks: Record<number, ClassWhatsappLinks>;
  /** YYYY-MM-DD in Casablanca, from the server. */
  today: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState<CourseClass | null>(null);
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState<CourseClass | null>(null);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [links, setLinks] = useState(EMPTY_WHATSAPP_LINKS);
  const [registrationOpensOn, setRegistrationOpensOn] = useState("");
  const [registrationClosesOn, setRegistrationClosesOn] = useState("");
  const [learningStartsAt, setLearningStartsAt] = useState("");
  const [learningEndsOn, setLearningEndsOn] = useState("");

  function openCreate() {
    setEditing(null);
    setRegistrationOpensOn("");
    setRegistrationClosesOn("");
    setLearningStartsAt("");
    setLearningEndsOn("");
    setLinks(EMPTY_WHATSAPP_LINKS);
    setOpen(true);
  }

  function openEdit(courseClass: CourseClass) {
    setEditing(courseClass);
    setRegistrationOpensOn(courseClass.registration_opens_on.slice(0, 10));
    setRegistrationClosesOn(courseClass.registration_closes_on.slice(0, 10));
    setLearningStartsAt(courseClass.learning_starts_at.slice(0, 10));
    setLearningEndsOn(courseClass.learning_ends_on?.slice(0, 10) ?? "");
    setLinks(whatsappLinks[courseClass.id] ?? EMPTY_WHATSAPP_LINKS);
    setOpen(true);
  }

  function closeForm() {
    if (pending) return;
    setOpen(false);
    setEditing(null);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      if (editing) {
        const result = await updateCourseClass({
          id: editing.id,
          course_id: courseId,
          registration_opens_on: registrationOpensOn,
          registration_closes_on: registrationClosesOn,
          learning_starts_at: learningStartsAt,
          learning_ends_on: learningEndsOn,
          whatsapp_links: links,
        });
        if (!result.success) {
          toast.error(result.error);
          return;
        }
      } else {
        const result = await createCourseClass({
          course_id: courseId,
          registration_opens_on: registrationOpensOn,
          registration_closes_on: registrationClosesOn,
          learning_starts_at: learningStartsAt,
          learning_ends_on: learningEndsOn,
          whatsapp_links: links,
        });
        if (!result.success) {
          toast.error(result.error);
          return;
        }
        onSelect(result.id);
      }
      toast.success(editing ? "تم تعديل الدفعة" : "تم فتح الدفعة");
      setOpen(false);
      setEditing(null);
      router.refresh();
    });
  }

  function onDelete() {
    if (!deleting) return;
    startTransition(async () => {
      const result = await deleteCourseClass(deleting.id, courseId);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("تم حذف الدفعة");
      setDeleting(null);
      router.refresh();
    });
  }

  return (
    <section className="space-y-4">
      <SectionHeader
        as="h2"
        title="الدفعات"
        description="اختر دفعة لعرض دروسها ومهامها وملتحقيها."
        action={
          <Button onClick={openCreate}>
            <Plus />
            دفعة جديدة
          </Button>
        }
      />

      {classes.length > 0 ? (
        <ol className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
          {classes
            .map((courseClass, index) => ({ courseClass, number: index + 1 }))
            .reverse()
            .map(({ courseClass, number }) => (
              <ClassCard
                key={courseClass.id}
                courseClass={courseClass}
                number={number}
                today={today}
                selected={courseClass.id === selectedId}
                onSelect={() => onSelect(courseClass.id)}
                summary={summaries[courseClass.id]}
                links={whatsappLinks[courseClass.id]}
                menuOpen={openMenuId === courseClass.id}
                onToggleMenu={() =>
                  setOpenMenuId((current) =>
                    current === courseClass.id ? null : courseClass.id,
                  )
                }
                onCloseMenu={() => setOpenMenuId(null)}
                onEdit={() => openEdit(courseClass)}
                onDelete={() => setDeleting(courseClass)}
              />
            ))}
        </ol>
      ) : (
        <EmptyState
          icon={<CalendarRange />}
          title="لا دفعات بعد"
          description="لن يتمكن أحد من الالتحاق قبل فتح دفعة. بعد فتحها تضيف دروسها ومهامها."
        />
      )}

      {open && (
        <FormDialog
          title={editing ? "تعديل الدفعة" : "دفعة جديدة"}
          description="حدد فترتي التسجيل والتعلم ومجموعتي واتساب."
          onClose={closeForm}
          onSubmit={onSubmit}
          pending={pending}
          submitLabel={editing ? "حفظ" : "فتح الدفعة"}
        >
          <FormSection icon={<CalendarRange />} title="المواعيد">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label
                  htmlFor="class-registration-opens"
                  className={REQUIRED_MARK}
                >
                  فتح التسجيل
                </Label>
                <Input
                  id="class-registration-opens"
                  type="date"
                  required
                  className="bg-background"
                  value={registrationOpensOn}
                  onChange={(event) => {
                    const value = event.target.value;
                    setRegistrationOpensOn(value);
                    if (!registrationClosesOn || registrationClosesOn < value) {
                      setRegistrationClosesOn(value);
                    }
                  }}
                />
              </div>
              <div className="grid gap-2">
                <Label
                  htmlFor="class-registration-closes"
                  className={REQUIRED_MARK}
                >
                  إغلاق التسجيل
                </Label>
                <Input
                  id="class-registration-closes"
                  type="date"
                  required
                  className="bg-background"
                  value={registrationClosesOn}
                  min={registrationOpensOn || undefined}
                  onChange={(event) =>
                    setRegistrationClosesOn(event.target.value)
                  }
                />
              </div>
              <div className="grid content-start gap-2">
                <Label htmlFor="class-start" className={REQUIRED_MARK}>
                  بداية التعلم
                </Label>
                <Input
                  id="class-start"
                  type="date"
                  required
                  className="bg-background"
                  value={learningStartsAt}
                  onChange={(event) => setLearningStartsAt(event.target.value)}
                />
              </div>
              <div className="grid content-start gap-2">
                <Label htmlFor="class-end">نهاية التعلم</Label>
                <Input
                  id="class-end"
                  type="date"
                  className="bg-background"
                  value={learningEndsOn}
                  min={learningStartsAt || undefined}
                  onChange={(event) => setLearningEndsOn(event.target.value)}
                  aria-describedby="class-end-hint"
                />
                <p
                  id="class-end-hint"
                  className="text-xs text-muted-foreground"
                >
                  اختياري. تبقى الدروس متاحة بعده.
                </p>
              </div>
            </div>
          </FormSection>
          <FormSection
            icon={
              <span aria-hidden>
                <SocialIcon label="whatsapp" title="" />
              </span>
            }
            title="مجموعتا واتساب"
            hint="اختياري. يظهر لكل ملتحق زر مجموعته فقط."
          >
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-6 text-amber-900">
              فعّل «الموافقة على الأعضاء الجدد» في إعدادات كل مجموعة، حتى لا
              ينضم أحد بالرابط وحده إن تسرّب.
            </p>
            {WHATSAPP_FIELDS.map(
              ({ gender, label, icon: Icon, iconClassName }) => (
                <div key={gender} className="grid gap-2">
                  <Label
                    htmlFor={`class-whatsapp-${gender}`}
                    className="flex items-center gap-1.5"
                  >
                    <Icon className={`size-4 ${iconClassName}`} aria-hidden />
                    {label}
                  </Label>
                  <Input
                    id={`class-whatsapp-${gender}`}
                    inputMode="url"
                    dir="ltr"
                    autoComplete="off"
                    placeholder="https://chat.whatsapp.com/…"
                    className="bg-background"
                    value={links[gender]}
                    onChange={(event) =>
                      setLinks((current) => ({
                        ...current,
                        [gender]: event.target.value,
                      }))
                    }
                  />
                </div>
              ),
            )}
          </FormSection>
        </FormDialog>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleting)}
        title="حذف الدفعة"
        description="سيُحذف ملتحقو هذه الدفعة ودروسها."
        pending={pending}
        onCancel={() => {
          if (!pending) setDeleting(null);
        }}
        onConfirm={onDelete}
      />
    </section>
  );
}

function ClassFact({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-2">
      <Icon
        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
        aria-hidden
      />
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="text-sm text-foreground">{children}</dd>
      </div>
    </div>
  );
}

function ClassCount({
  icon: Icon,
  children,
}: {
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {children}
    </span>
  );
}

/** One class. The whole card selects it; its menu edits or deletes it. */
function ClassCard({
  courseClass,
  number,
  today,
  selected,
  onSelect,
  summary = { lessons: 0, exams: 0, participants: 0 },
  links = EMPTY_WHATSAPP_LINKS,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
  onEdit,
  onDelete,
}: {
  courseClass: CourseClass;
  number: number;
  today: string;
  selected: boolean;
  onSelect: () => void;
  summary?: ClassSummary;
  links?: ClassWhatsappLinks;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const linkCount = [links.male, links.female].filter(Boolean).length;
  const learning = describeLearningPeriod(courseClass);
  return (
    <li
      className={cn(
        "relative flex flex-col rounded-3xl border p-5 transition-all duration-300",
        selected
          ? "border-primary/50 bg-primary/5 shadow-sm"
          : "border-border/70 bg-background/80 shadow-[0_4px_24px_-16px_color-mix(in_oklch,var(--foreground)_10%,transparent)] hover:border-primary/35 hover:shadow-[0_22px_60px_-30px_color-mix(in_oklch,var(--primary)_35%,transparent)] motion-safe:hover:-translate-y-1",
      )}
    >
      <div className="flex items-center gap-3 pe-9">
        <span
          aria-hidden
          className={cn(
            "flex size-12 shrink-0 items-center justify-center rounded-2xl font-kufam text-lg tabular-nums transition-colors",
            selected
              ? "bg-primary text-primary-foreground"
              : "bg-primary/10 text-gold-800",
          )}
        >
          {number}
        </span>
        <div className="min-w-0 space-y-1">
          <button
            type="button"
            aria-pressed={selected}
            onClick={onSelect}
            className="block cursor-pointer font-kufam text-xl leading-7 font-medium text-foreground after:absolute after:inset-0 after:rounded-3xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            الدفعة {number}
          </button>
          <ClassPhaseBadges courseClass={courseClass} today={today} />
        </div>
      </div>

      <dl className="mt-5 mb-5 space-y-3">
        <ClassFact icon={CalendarRange} label="التسجيل">
          {formatRegistrationWindow(courseClass)}
        </ClassFact>
        <ClassFact icon={GraduationCap} label={learning.label}>
          {learning.dates}
        </ClassFact>
      </dl>

      <div className="mt-auto flex flex-wrap gap-x-4 gap-y-2 border-t border-border/60 pt-4 text-xs text-muted-foreground">
        <ClassCount icon={Users}>
          {arabicCount(summary.participants, {
            zero: "لا ملتحقين",
            one: "ملتحق واحد",
            two: "ملتحقان",
            few: "ملتحقين",
            many: "ملتحقاً",
            other: "ملتحق",
          })}
        </ClassCount>
        <ClassCount icon={Book}>
          {arabicCount(summary.lessons, {
            zero: "لا دروس",
            one: "درس واحد",
            two: "درسان",
            few: "دروس",
            many: "درساً",
            other: "درس",
          })}
        </ClassCount>
        <ClassCount icon={CircleHelp}>
          {arabicCount(summary.exams, {
            zero: "لا تقويمات",
            one: "تقويم واحد",
            two: "تقويمان",
            few: "تقويمات",
            many: "تقويماً",
            other: "تقويم",
          })}
        </ClassCount>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden>
            <SocialIcon
              label="whatsapp"
              title=""
              className="size-3.5 shrink-0"
            />
          </span>
          روابط واتساب {linkCount} من 2
        </span>
      </div>

      <div className="absolute end-3 top-3 z-10">
        <KebabMenu
          items={[
            {
              key: "edit",
              label: "تعديل",
              icon: <Pencil className="size-3.5" />,
              onClick: onEdit,
            },
            {
              key: "delete",
              label: "حذف",
              icon: <Trash2 className="size-3.5" />,
              variant: "destructive",
              onClick: onDelete,
            },
          ]}
          open={menuOpen}
          onToggle={onToggleMenu}
          onClose={onCloseMenu}
          ariaLabel={`خيارات الدفعة ${number}`}
        />
      </div>
    </li>
  );
}
