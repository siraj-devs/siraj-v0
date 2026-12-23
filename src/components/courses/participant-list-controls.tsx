"use client";

import type { FilterGroup } from "@/components/dashboard/search-filter-bar";
import type { BadgeTone } from "@/components/dashboard/status-badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DEFAULT_SORT_DIR,
  LEARNING_STATES,
  PARTICIPANT_SORT_KEYS,
  type LearningState,
  type ParticipantSortKey,
  type SortDir,
} from "@/lib/participant-list";
import {
  ArrowDownAZ,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  BookOpen,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  CheckCircle2,
  CircleDashed,
  UserRoundX,
  type LucideIcon,
} from "lucide-react";

const SORT_OPTIONS: Record<
  ParticipantSortKey,
  { label: string; icon: LucideIcon }
> = {
  name: { label: "الاسم", icon: ArrowDownAZ },
  progress: { label: "التقدّم", icon: ChartNoAxesColumnIncreasing },
  enrolled: { label: "تاريخ الالتحاق", icon: CalendarDays },
};

export const LEARNING_STATE_STYLE: Record<
  LearningState,
  { label: string; tone: BadgeTone; icon: LucideIcon }
> = {
  not_started: { label: "لم يبدأ", tone: "slate", icon: CircleDashed },
  in_progress: { label: "قيد التعلم", tone: "sky", icon: BookOpen },
  completed: { label: "مكتمل", tone: "emerald", icon: CheckCircle2 },
  dropped: { label: "منسحب", tone: "rose", icon: UserRoundX },
};

/** Sort key dropdown (with icons) and the ascending/descending toggle. */
export function ParticipantSortControls({
  sort,
  dir,
  onChange,
}: {
  sort: ParticipantSortKey;
  dir: SortDir;
  onChange: (sort: ParticipantSortKey, dir: SortDir) => void;
}) {
  return (
    <>
      <Select
        value={sort}
        onValueChange={(value) => {
          const key = value as ParticipantSortKey;
          onChange(key, DEFAULT_SORT_DIR[key]);
        }}
      >
        <SelectTrigger aria-label="ترتيب حسب" className="w-auto gap-2">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {PARTICIPANT_SORT_KEYS.map((key) => {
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
        onClick={() => onChange(sort, dir === "asc" ? "desc" : "asc")}
        aria-label={
          dir === "asc" ? "تصاعدي، اعكس الترتيب" : "تنازلي، اعكس الترتيب"
        }
        title={dir === "asc" ? "تصاعدي" : "تنازلي"}
      >
        {dir === "asc" ? (
          <ArrowUpNarrowWide className="size-4" />
        ) : (
          <ArrowDownWideNarrow className="size-4" />
        )}
      </Button>
    </>
  );
}

/**
 * "الحالة" filter group for the learning state. Only offers states someone in
 * the list is in, and hides itself when everyone is in the same one.
 */
export function learningStateFilterGroup(
  present: ReadonlySet<LearningState>,
  selected: LearningState[],
  onChange: (next: LearningState[]) => void,
): FilterGroup {
  const states = LEARNING_STATES.filter((state) => present.has(state));
  return {
    title: "الحالة",
    selected,
    onChange: (next) => onChange(next as LearningState[]),
    options:
      states.length > 1
        ? states.map((state) => {
            const { label, tone, icon: Icon } = LEARNING_STATE_STYLE[state];
            return {
              key: state,
              label,
              tone,
              icon: <Icon className="size-3.5" />,
            };
          })
        : [],
  };
}
