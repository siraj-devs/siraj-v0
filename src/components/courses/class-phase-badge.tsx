import {
  StatusBadge,
  type BadgeTone,
} from "@/components/dashboard/status-badge";
import {
  classPhases,
  type ClassPhase,
  type CourseClass,
} from "@/lib/course-schedule";
import {
  CalendarClock,
  CircleCheckBig,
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
  ended: { label: "انتهى التعلم", tone: "slate", icon: CircleCheckBig },
};

/** Where the class is. Two chips when it is learning and still registering. */
export function ClassPhaseBadges({
  courseClass,
  today,
}: {
  courseClass: CourseClass;
  /** YYYY-MM-DD in Casablanca, from the server. */
  today: string;
}) {
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {classPhases(courseClass, today).map((phase) => {
        const { label, tone, icon: Icon } = PHASES[phase];
        return (
          <StatusBadge
            key={phase}
            size="sm"
            tone={tone}
            icon={<Icon className="size-3" aria-hidden />}
            label={label}
          />
        );
      })}
    </span>
  );
}
