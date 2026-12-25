"use client";

import { SocialIcon } from "@/components/social-icon";
import { buttonVariants } from "@/components/ui/button";
import type { EnrollmentWhatsappStatus } from "@/lib/course-types";
import { classWhatsappGroupPath } from "@/lib/learning-paths";
import { cn } from "@/lib/utils";
import { useState } from "react";

type GroupLinkProps = {
  courseId: number;
  classId: number;
  status: EnrollmentWhatsappStatus;
};

/**
 * Opens the class's WhatsApp group through the app, which checks enrollment.
 * A plain <a>, not <Link>: prefetching would record a click nobody made.
 */
export function WhatsappGroupButton({
  courseId,
  classId,
  status,
  className,
  onOpen,
}: GroupLinkProps & { className?: string; onOpen?: () => void }) {
  return (
    <a
      href={classWhatsappGroupPath(courseId, classId)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onOpen}
      className={cn(buttonVariants({ variant: "outline" }), className)}
    >
      <span aria-hidden className="text-emerald-600">
        <SocialIcon label="whatsapp" title="" className="size-4" />
      </span>
      {status === "joined" ? "فتح مجموعة واتساب" : "انضم لمجموعة واتساب"}
    </a>
  );
}

/** Join button with the next step under it, for the course page headers. */
export function WhatsappGroupJoin({
  courseId,
  classId,
  status,
  className,
}: GroupLinkProps & { className?: string }) {
  const [opened, setOpened] = useState(false);
  const waiting = status === "link_opened" || opened;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <WhatsappGroupButton
        courseId={courseId}
        classId={classId}
        status={status}
        onOpen={() => setOpened(true)}
      />
      {status !== "joined" && (
        <p
          className="max-w-xs text-xs leading-5 text-muted-foreground"
          aria-live="polite"
        >
          {waiting
            ? "إن أرسلت طلب الانضمام فانتظر قبول المشرف."
            : "أرسل طلب الانضمام من رقمك المسجّل، وسيقبله المشرف."}
        </p>
      )}
    </div>
  );
}
