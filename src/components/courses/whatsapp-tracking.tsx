"use client";

import { updateWhatsappStatuses } from "@/app/actions/courses";
import type { FilterGroup } from "@/components/dashboard/search-filter-bar";
import {
  BADGE_TONE_CLASSES,
  type BadgeTone,
} from "@/components/dashboard/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import {
  ENROLLMENT_WHATSAPP_STATUSES,
  ENROLLMENT_WHATSAPP_STATUS_LABELS,
  type EnrollmentStatus,
  type EnrollmentWhatsappStatus,
} from "@/lib/course-types";
import { classWhatsappGroupPath } from "@/lib/learning-paths";
import { whatsappUrl } from "@/lib/phone";
import { cn } from "@/lib/utils";
import {
  ExternalLink,
  Send,
  UserRound,
  UserRoundCheck,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

/** WhatsApp group tracking shared by the supervisor and dashboard lists. */

export const WHATSAPP_STATUS_STYLE: Record<
  EnrollmentWhatsappStatus,
  { tone: BadgeTone; icon: LucideIcon; active: string }
> = {
  not_invited: {
    tone: "slate",
    icon: UserRound,
    active: "border-slate-300 bg-slate-50 text-slate-800",
  },
  invited: {
    tone: "amber",
    icon: Send,
    active: "border-amber-300 bg-amber-50 text-amber-900",
  },
  link_opened: {
    tone: "sky",
    icon: ExternalLink,
    active: "border-sky-300 bg-sky-50 text-sky-900",
  },
  joined: {
    tone: "emerald",
    icon: UserRoundCheck,
    active: "border-emerald-300 bg-emerald-50 text-emerald-900",
  },
};

/** WhatsApp status group for the list's filter menu. */
export function whatsappFilterGroup(
  selected: EnrollmentWhatsappStatus[],
  onChange: (next: EnrollmentWhatsappStatus[]) => void,
): FilterGroup {
  return {
    title: "مجموعة واتساب",
    selected,
    onChange: (next) => onChange(next as EnrollmentWhatsappStatus[]),
    options: ENROLLMENT_WHATSAPP_STATUSES.map((status) => {
      const { tone, icon: Icon } = WHATSAPP_STATUS_STYLE[status];
      return {
        key: status,
        label: ENROLLMENT_WHATSAPP_STATUS_LABELS[status],
        tone,
        icon: <Icon className="size-3.5" />,
      };
    }),
  };
}

function StatusOptions() {
  return ENROLLMENT_WHATSAPP_STATUSES.map((status) => {
    const { icon: Icon } = WHATSAPP_STATUS_STYLE[status];
    return (
      <SelectItem key={status} value={status}>
        <span className="flex items-center gap-2">
          <Icon className="size-3.5 shrink-0" aria-hidden />
          {ENROLLMENT_WHATSAPP_STATUS_LABELS[status]}
        </span>
      </SelectItem>
    );
  });
}

/** The WhatsApp status chip; tapping it changes the status in place. */
export function WhatsappStatusSelect({
  courseId,
  enrollmentId,
  name,
  status,
}: {
  courseId: number;
  enrollmentId: number;
  name: string;
  status: EnrollmentWhatsappStatus;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(status);
  const { tone, icon: Icon } = WHATSAPP_STATUS_STYLE[shown];

  function onChange(next: string) {
    const nextStatus = next as EnrollmentWhatsappStatus;
    startTransition(async () => {
      setShown(nextStatus);
      const result = await updateWhatsappStatuses({
        course_id: courseId,
        enrollment_ids: [enrollmentId],
        whatsapp_status: nextStatus,
      });
      if (!result.success) toast.error(result.error);
      router.refresh();
    });
  }

  return (
    <Select value={shown} onValueChange={onChange} disabled={pending}>
      <SelectTrigger
        aria-label={`مجموعة واتساب، ${name}: ${ENROLLMENT_WHATSAPP_STATUS_LABELS[shown]}`}
        title="تغيير حالة مجموعة واتساب"
        className={cn(
          "h-9 w-auto shrink-0 cursor-pointer gap-1.5 rounded-full border-0 px-3 py-0 text-xs font-medium shadow-none ring-1 transition-shadow ring-inset hover:ring-2 focus-visible:ring-2 disabled:cursor-wait lg:h-8 [&>svg]:size-3",
          BADGE_TONE_CLASSES[tone],
        )}
      >
        {/* SelectTrigger clamps its direct span, so the row needs its own. */}
        <span>
          <span className="flex items-center gap-1.5">
            <Icon className="size-3.5 shrink-0" aria-hidden />
            {ENROLLMENT_WHATSAPP_STATUS_LABELS[shown]}
          </span>
        </span>
      </SelectTrigger>
      <SelectContent>
        <StatusOptions />
      </SelectContent>
    </Select>
  );
}

/** Row checkbox for changing several participants at once. */
export function SelectParticipant({
  name,
  checked,
  onChange,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="-m-3 flex shrink-0 cursor-pointer p-3">
      <Checkbox
        aria-label={`تحديد ${name}`}
        checked={checked}
        onChange={onChange}
      />
    </label>
  );
}

/** First row of the list: select everyone shown. */
export function SelectAllRow({
  visibleIds,
  selectedIds,
  onSelect,
}: {
  visibleIds: number[];
  selectedIds: number[];
  onSelect: (ids: number[]) => void;
}) {
  const count = selectedIds.length;
  const allSelected = count > 0 && count === visibleIds.length;
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-border/60 bg-muted/30 px-4 text-sm text-muted-foreground sm:px-6">
      <Checkbox
        checked={allSelected}
        indeterminate={count > 0 && !allSelected}
        onChange={() => onSelect(allSelected ? [] : visibleIds)}
      />
      <span className="tabular-nums" aria-live="polite">
        {count > 0
          ? `حُدّد ${count} من ${visibleIds.length}`
          : `تحديد الكل (${visibleIds.length})`}
      </span>
    </label>
  );
}

/**
 * Status change for the selected rows. Sticks to the bottom of the screen so
 * it stays in reach in a long list. Pass only visible rows as selected, so a
 * filter never leaves hidden people selected.
 */
export function WhatsappSelectionBar({
  courseId,
  selectedIds,
  onSelect,
}: {
  courseId: number;
  selectedIds: number[];
  onSelect: (ids: number[]) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const count = selectedIds.length;
  if (count === 0) return null;

  function apply(status: EnrollmentWhatsappStatus) {
    startTransition(async () => {
      const result = await updateWhatsappStatuses({
        course_id: courseId,
        enrollment_ids: selectedIds,
        whatsapp_status: status,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(
        `تم التحديث إلى «${ENROLLMENT_WHATSAPP_STATUS_LABELS[status]}» (${count})`,
      );
      onSelect([]);
      router.refresh();
    });
  }

  return (
    <div
      role="region"
      aria-label="تغيير حالة واتساب للمحدّدين"
      className="sticky bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 mx-auto flex w-full max-w-xl flex-col gap-3 rounded-2xl border border-border bg-background p-3 shadow-xl motion-safe:animate-[fade-up_0.18s_ease-out] sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-center justify-between gap-2 sm:justify-start">
        <p className="ps-1 text-sm text-foreground tabular-nums">
          المحدّدون: <span className="font-kufam text-base">{count}</span>
        </p>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="px-2.5 text-muted-foreground"
          disabled={pending}
          onClick={() => onSelect([])}
        >
          إلغاء التحديد
        </Button>
      </div>
      <div className="flex items-center gap-2">
        <Select
          value=""
          disabled={pending}
          onValueChange={(next) => apply(next as EnrollmentWhatsappStatus)}
        >
          <SelectTrigger
            aria-label="اختيار حالة أخرى للمحدّدين"
            className="h-10 flex-1 gap-2 rounded-lg text-foreground data-[placeholder]:text-foreground sm:w-auto sm:flex-none"
          >
            <span>حالة أخرى</span>
          </SelectTrigger>
          <SelectContent>
            <StatusOptions />
          </SelectContent>
        </Select>
        <Button
          type="button"
          size="sm"
          className="h-10 flex-1 rounded-lg sm:flex-none"
          disabled={pending}
          onClick={() => apply("joined")}
        >
          <UserRoundCheck aria-hidden />
          {pending ? "جاري الحفظ…" : "تسجيل الانضمام"}
        </Button>
      </div>
    </div>
  );
}

/**
 * Opens a chat with a reminder ready to send. The link goes through the app,
 * which checks login and enrollment, so it is safe if forwarded.
 * Returns null when there is nothing to remind about or no usable number.
 */
export function useWhatsappReminder({
  courseId,
  courseTitle,
}: {
  courseId: number;
  courseTitle: string;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  return function reminderFor(person: {
    enrollmentId: number;
    classId: number | null;
    name: string;
    phone: string | null;
    status: EnrollmentStatus;
    whatsappStatus: EnrollmentWhatsappStatus;
    /** Their class has a group for their gender. */
    hasGroup: boolean;
  }): (() => void) | null {
    const { classId } = person;
    if (
      !person.hasGroup ||
      classId == null ||
      person.status === "dropped" ||
      person.whatsappStatus === "joined" ||
      !whatsappUrl(person.phone)
    ) {
      return null;
    }

    return () => {
      const link = `${window.location.origin}${classWhatsappGroupPath(courseId, classId)}`;
      const url = whatsappUrl(
        person.phone,
        `السلام عليكم ${person.name}،\nهذا رابط الانضمام إلى مجموعة واتساب لدورة «${courseTitle}»:\n${link}`,
      );
      if (!url) return;
      window.open(url, "_blank", "noopener,noreferrer");

      if (person.whatsappStatus !== "not_invited") return;
      startTransition(async () => {
        const result = await updateWhatsappStatuses({
          course_id: courseId,
          enrollment_ids: [person.enrollmentId],
          whatsapp_status: "invited",
          only_from: "not_invited",
        });
        if (!result.success) toast.error(result.error);
        router.refresh();
      });
    };
  };
}
