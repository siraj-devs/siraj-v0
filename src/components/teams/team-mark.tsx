import { BADGE_TONE_CLASSES } from "@/components/dashboard/status-badge";
import type { TeamIconKey, TeamRef, TeamTone } from "@/lib/teams/types";
import { cn } from "@/lib/utils";
import {
  BookOpen,
  CalendarDays,
  Camera,
  Code,
  Globe,
  GraduationCap,
  Heart,
  type LucideIcon,
  Megaphone,
  Mic,
  MoonStar,
  Package,
  Palette,
  PenLine,
  Trophy,
  UsersRound,
  Wallet,
} from "lucide-react";

export const TEAM_ICON_OPTIONS: Record<
  TeamIconKey,
  { icon: LucideIcon; label: string }
> = {
  users: { icon: UsersRound, label: "أشخاص" },
  palette: { icon: Palette, label: "تصميم" },
  moon: { icon: MoonStar, label: "أمسيات" },
  calendar: { icon: CalendarDays, label: "أنشطة" },
  code: { icon: Code, label: "تطوير" },
  megaphone: { icon: Megaphone, label: "إعلام" },
  camera: { icon: Camera, label: "تصوير" },
  mic: { icon: Mic, label: "تقديم" },
  pen: { icon: PenLine, label: "كتابة" },
  book: { icon: BookOpen, label: "تعليم" },
  graduation: { icon: GraduationCap, label: "دورات" },
  heart: { icon: Heart, label: "عمل خيري" },
  globe: { icon: Globe, label: "علاقات" },
  package: { icon: Package, label: "لوجستيك" },
  wallet: { icon: Wallet, label: "مالية" },
  trophy: { icon: Trophy, label: "مسابقات" },
};

export const TEAM_TONE_LABELS: Record<TeamTone, string> = {
  amber: "ذهبي",
  emerald: "أخضر",
  sky: "أزرق",
  violet: "بنفسجي",
  rose: "وردي",
  slate: "رمادي",
};

/** The team's icon in its color. */
export function TeamTile({
  icon,
  tone,
  className = "size-12 rounded-2xl [&_svg]:size-5",
}: Pick<TeamRef, "icon" | "tone"> & { className?: string }) {
  const Icon = TEAM_ICON_OPTIONS[icon].icon;
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center ring-1 ring-inset",
        BADGE_TONE_CLASSES[tone],
        className,
      )}
    >
      <Icon />
    </span>
  );
}

/** Small pill with the team's icon and name. */
export function TeamChip({ team }: { team: TeamRef }) {
  const Icon = TEAM_ICON_OPTIONS[team.icon].icon;
  return (
    <span
      className={cn(
        "inline-flex max-w-full min-w-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
        BADGE_TONE_CLASSES[team.tone],
      )}
    >
      <Icon className="size-3 shrink-0" aria-hidden />
      <span className="truncate">{team.name}</span>
    </span>
  );
}
