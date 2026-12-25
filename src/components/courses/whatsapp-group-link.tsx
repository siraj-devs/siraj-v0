import { SocialIcon } from "@/components/social-icon";
import { buttonVariants } from "@/components/ui/button";
import type { EnrollmentWhatsappStatus } from "@/lib/course-types";
import { classWhatsappGroupPath } from "@/lib/learning-paths";
import { cn } from "@/lib/utils";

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
}: GroupLinkProps & { className?: string }) {
  return (
    <a
      href={classWhatsappGroupPath(courseId, classId)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(buttonVariants({ variant: "outline" }), className)}
    >
      <span aria-hidden className="text-emerald-600">
        <SocialIcon label="whatsapp" title="" className="size-4" />
      </span>
      {status === "joined" ? "فتح مجموعة واتساب" : "انضم لمجموعة واتساب"}
    </a>
  );
}

/** How to join, shown until the member opens the link. */
export function WhatsappGroupHint({
  status,
  className,
}: {
  status: EnrollmentWhatsappStatus;
  className?: string;
}) {
  if (status === "link_opened" || status === "joined") return null;
  return (
    <p className={cn("text-xs leading-5 text-muted-foreground", className)}>
      أرسل طلب الانضمام من رقمك المسجّل، وسيقبله المشرف.
    </p>
  );
}
