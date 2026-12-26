import {
  CalendarDays,
  CircleQuestionMark,
  Code,
  type LucideIcon,
  MoonStar,
  Palette,
  Users,
} from "lucide-react";

/** Same keys as `SUBMISSION_TEAM_LABELS`. */
const TEAM_ICONS: Record<string, LucideIcon> = {
  design: Palette,
  evenings: MoonStar,
  activities: CalendarDays,
  development: Code,
  undecided: CircleQuestionMark,
};

export function TeamIcon({
  team,
  className = "size-4 shrink-0",
}: {
  team: string;
  className?: string;
}) {
  const Icon = TEAM_ICONS[team] ?? Users;
  return <Icon className={className} aria-hidden />;
}
