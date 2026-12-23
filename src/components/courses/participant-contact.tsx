"use client";

import { SocialIcon } from "@/components/social-icon";
import { whatsappUrl } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

const ICON_BUTTON =
  "inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

/** Small icon button that copies `value`, then shows a ✓ for 2 seconds. */
export function CopyButton({
  value,
  label,
  successMessage,
  className,
}: {
  value: string;
  /** Accessible name, e.g. "نسخ رقم فلان". */
  label: string;
  successMessage: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        event.preventDefault();
        void navigator.clipboard.writeText(value).then(
          () => {
            setCopied(true);
            toast.success(successMessage);
          },
          () => toast.error("تعذر النسخ"),
        );
      }}
      aria-label={label}
      title={label}
      className={cn(ICON_BUTTON, className)}
    >
      {copied ? (
        <Check className="size-3.5 text-emerald-600" aria-hidden />
      ) : (
        <Copy className="size-3.5" aria-hidden />
      )}
    </button>
  );
}

/** Phone number as text, then copy and (when valid) WhatsApp chat icons. */
export function PhoneNumber({
  phone,
  name,
  className,
}: {
  phone: string | null;
  name: string;
  className?: string;
}) {
  if (!phone) {
    return <span className={className}>لا رقم هاتف</span>;
  }
  const whatsapp = whatsappUrl(phone);

  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      <span dir="ltr" className="tabular-nums text-foreground/80">
        {phone}
      </span>
      <CopyButton
        value={phone}
        label={`نسخ رقم ${name}`}
        successMessage="تم نسخ الرقم"
      />
      {whatsapp && (
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`مراسلة ${name} على واتساب (يفتح في نافذة جديدة)`}
          title="مراسلة على واتساب"
          className={cn(ICON_BUTTON, "hover:bg-emerald-50 hover:text-emerald-700")}
        >
          <SocialIcon label="whatsapp" title="واتساب" className="size-3.5" />
        </a>
      )}
    </span>
  );
}
