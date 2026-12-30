import {
  StatusBadge,
  type BadgeTone,
} from "@/components/dashboard/status-badge";
import {
  classPhase,
  type ClassPhase,
  type CourseClass,
} from "@/lib/course-schedule";
import {
  CalendarClock,
  DoorClosed,
  DoorOpen,
  GraduationCap,
  type LucideIcon,
} from "lucide-react";

const PHASES: Record<
  ClassPhase,
  { label: string; tone: BadgeTone; icon: LucideIcon }
> = {
  upcoming: { label: "التسجيل قريباً", tone: "slate", icon: CalendarClock },
  open: { label: "التسجيل مفتوح", tone: "sky", icon: DoorOpen },
  closed: { label: "أُغلق التسجيل", tone: "amber", icon: DoorClosed },
  learning: { label: "بدأ التعلم", tone: "emerald", icon: GraduationCap },
};

/** Where the class is: registration, waiting to start, or learning. */
export function ClassPhaseBadge({
  courseClass,
  today,
}: {
  courseClass: CourseClass;
  /** YYYY-MM-DD in Casablanca, from the server. */
  today: string;
}) {
  const { label, tone, icon: Icon } = PHASES[classPhase(courseClass, today)];
  return (
    <StatusBadge
      size="sm"
      tone={tone}
      icon={<Icon className="size-3" aria-hidden />}
      label={label}
    />
  );
}
