"use client";

import { StarRating } from "@/components/courses/course-ui";
import { InitialsAvatar } from "@/components/courses/initials-avatar";
import { EmptyState } from "@/components/empty-state";
import { RemoteAvatar } from "@/components/remote-avatar";
import { Button } from "@/components/ui/button";
import {
  RATING_STARS,
  summarizeRatings,
  type CourseRating,
} from "@/lib/course-ratings";
import { formatInstant } from "@/lib/course-schedule";
import type { CourseEnrollmentWithMember } from "@/lib/course-types";
import { cn } from "@/lib/utils";
import { Star } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

/** "التقييمات" section of the course page: what the selected class gave it. */
export function ClassRatingsPanel({
  enrollments,
  ratings,
}: {
  /** The selected class. */
  enrollments: CourseEnrollmentWithMember[];
  /** Everyone who rated the course. */
  ratings: CourseRating[];
}) {
  const [stars, setStars] = useState<number | null>(null);

  const rated = useMemo(() => {
    const members = new Map(
      enrollments.map((item) => [item.member_id, item.member]),
    );
    return ratings
      .flatMap((rating) => {
        const member = members.get(rating.memberId);
        return member ? [{ ...rating, member }] : [];
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [enrollments, ratings]);

  const summary = useMemo(() => summarizeRatings(rated), [rated]);
  const visible =
    stars == null ? rated : rated.filter((item) => item.rating === stars);

  return (
    <section className="space-y-4">
      <div>
        <h3 className="font-kufam text-xl font-semibold text-foreground">
          التقييمات
        </h3>
        <p className="text-sm text-muted-foreground">
          تقييم ملتحقي هذه الدفعة للدورة. يقيّم كل ملتحق مرة واحدة.
        </p>
      </div>

      {rated.length === 0 ? (
        <EmptyState
          icon={<Star />}
          title="لا تقييمات بعد"
          description="تظهر هنا عندما يقيّم ملتحقو هذه الدفعة الدورة من صفحة التعلم."
        />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
          <div className="space-y-4 rounded-3xl border border-border/70 bg-background/70 p-5">
            <div className="flex items-center gap-4">
              <p className="font-kufam text-4xl font-semibold text-foreground tabular-nums">
                {summary.average.toFixed(1)}
              </p>
              <div className="space-y-1">
                <Stars value={summary.average} />
                <p className="text-xs text-muted-foreground">
                  قيّمها {summary.count} من {enrollments.length}
                </p>
              </div>
            </div>
            <div role="group" aria-label="تصفية حسب عدد النجوم">
              {RATING_STARS.map((value) => {
                const count = summary.byStars[value];
                const percent = (count / summary.count) * 100;
                const selected = stars === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    aria-label={`${value} من 5 نجوم: ${count}`}
                    disabled={count === 0}
                    onClick={() => setStars(selected ? null : value)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none enabled:cursor-pointer enabled:hover:bg-muted/50",
                      selected && "bg-primary/10 enabled:hover:bg-primary/10",
                    )}
                  >
                    <span className="flex w-7 shrink-0 items-center gap-1 text-foreground tabular-nums">
                      {value}
                      <Star
                        className="size-3 fill-primary text-primary"
                        aria-hidden
                      />
                    </span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full rounded-full bg-primary"
                        style={{ width: `${percent}%` }}
                      />
                    </span>
                    <span className="w-6 shrink-0 text-end text-muted-foreground tabular-nums">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="min-w-0 space-y-3">
            {stars != null && (
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground" aria-live="polite">
                  {visible.length} من {rated.length}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setStars(null)}
                >
                  كل التقييمات
                </Button>
              </div>
            )}
            <ul className="overflow-hidden rounded-3xl border border-border/70 bg-background/70">
              {visible.map((item) => (
                <li
                  key={item.memberId}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border/60 px-4 py-3 last:border-b-0 sm:px-5"
                >
                  <RemoteAvatar
                    src={item.member.avatar}
                    alt=""
                    className="size-10 shrink-0 rounded-xl object-cover"
                    fallback={
                      <InitialsAvatar
                        name={item.member.name}
                        className="size-10 rounded-xl text-sm"
                      />
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/dashboard/members/${item.memberId}`}
                      className="font-medium break-words text-foreground transition-colors hover:text-primary"
                    >
                      {item.member.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {formatInstant(item.createdAt)}
                    </p>
                  </div>
                  <Stars value={item.rating} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex" title={`${value} من 5`}>
      <span className="sr-only">{value} من 5</span>
      <span aria-hidden className="[&>span>span:last-child]:hidden">
        <StarRating value={value} />
      </span>
    </span>
  );
}
