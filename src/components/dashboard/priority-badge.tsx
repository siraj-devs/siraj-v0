import {
  StatusBadge,
  type BadgeTone,
} from "@/components/dashboard/status-badge";
import {
  LIST_ENTRY_PRIORITY_LABELS,
  type ListEntryPriority,
} from "@/lib/list-entry";
import {
  SealIcon,
  StarFourIcon,
  StarIcon,
  type Icon,
} from "@phosphor-icons/react";
import { Flag } from "lucide-react";

export const PRIORITY_TONE: Record<
  Exclude<ListEntryPriority, "none">,
  BadgeTone
> = {
  high: "rose",
  medium: "amber",
  low: "sky",
};

const PRIORITY_ICON: Record<Exclude<ListEntryPriority, "none">, Icon> = {
  high: SealIcon,
  medium: StarIcon,
  low: StarFourIcon,
};

/** The mark of a priority, the same in badges, filters and stats. */
export function PriorityIcon({
  priority,
  className,
}: {
  priority: ListEntryPriority;
  className?: string;
}) {
  if (priority === "none") return <Flag className={className} aria-hidden />;
  const Icon = PRIORITY_ICON[priority];
  return <Icon className={className} weight="fill" aria-hidden />;
}

export function PriorityBadge({
  priority,
  size = "md",
}: {
  priority: ListEntryPriority;
  size?: "sm" | "md";
}) {
  if (priority === "none") return null;
  const iconSize = size === "sm" ? "size-3" : "size-3.5";
  return (
    <StatusBadge
      tone={PRIORITY_TONE[priority]}
      icon={<PriorityIcon priority={priority} className={iconSize} />}
      label={LIST_ENTRY_PRIORITY_LABELS[priority]}
      size={size}
      iconOnly
    />
  );
}
