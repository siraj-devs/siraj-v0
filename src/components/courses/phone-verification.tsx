"use client";

import {
  cancelPhoneVerification,
  confirmReceivedPhone,
  getMyPhoneVerification,
  startPhoneVerification,
  type PhoneVerificationState,
} from "@/app/actions/phone-verification";
import { CopyButton } from "@/components/courses/participant-contact";
import { SocialIcon } from "@/components/social-icon";
import { Button, buttonVariants } from "@/components/ui/button";
import { samePhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { LoaderCircle } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

const POLL_MS = 3000;

type Started = {
  url: string;
  message: string;
  clubNumber: string;
  expiresAt: number;
};

function PhoneText({ phone }: { phone: string }) {
  return (
    <span dir="ltr" className="font-medium text-foreground tabular-nums">
      {phone}
    </span>
  );
}

function Waiting({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-sm text-muted-foreground">
      <LoaderCircle
        className="size-4 shrink-0 motion-safe:animate-spin"
        aria-hidden
      />
      {children}
    </p>
  );
}

/** A verified member with nothing in progress starts from the beginning. */
function inProgress(state: PhoneVerificationState): PhoneVerificationState {
  return state.status === "verified" ? { status: "none" } : state;
}

/**
 * Proves the phone number is theirs: they send a ready-made code from it to
 * the club's WhatsApp. The result arrives through Meta's webhook, so the page
 * checks for it until they come back. A verified number stays in the profile
 * until the one replacing it is verified.
 */
export function PhoneVerification({
  initialState,
  verifiedPhone,
  formPhone,
  blocked,
  onVerified,
  onKeepCurrent,
}: {
  initialState: PhoneVerificationState;
  /** The verified number being replaced; null for a first verification. */
  verifiedPhone: string | null;
  /** The number in the form. */
  formPhone: string;
  /** Why that number can't be verified yet. */
  blocked: "invalid" | "unsaved" | null;
  /** Keep it stable: a new function restarts the wait. */
  onVerified: (phone: string) => void;
  /** Only while replacing a verified number. */
  onKeepCurrent?: () => void;
}) {
  const [current, setState] = useState(() => inProgress(initialState));
  const [started, setStarted] = useState<Started | null>(null);
  const [pending, startTransition] = useTransition();
  // Another number typed meanwhile needs its own request.
  const state: PhoneVerificationState =
    "newPhone" in current &&
    current.newPhone != null &&
    !samePhone(current.newPhone, formPhone)
      ? { status: "none" }
      : current;
  const waiting =
    state.status === "pending" || state.status === "needs_contact";

  useEffect(() => {
    if (!waiting) return;
    let stopped = false;
    async function check() {
      if (document.visibilityState !== "visible") return;
      // A failed check is not a result; the next one tries again.
      const next = await getMyPhoneVerification().catch(() => null);
      if (stopped || !next) return;
      // Still the old number: the request expired without a message.
      if (next.status === "verified" && next.phone !== verifiedPhone) {
        onVerified(next.phone);
      }
      setState(inProgress(next));
    }
    const timer = window.setInterval(check, POLL_MS);
    // Right away when they come back from WhatsApp.
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [waiting, onVerified, verifiedPhone]);

  function start() {
    startTransition(async () => {
      const result = await startPhoneVerification(
        verifiedPhone ? formPhone : undefined,
      );
      if (!result.success) {
        // Verified meanwhile, from another tab or by a manager.
        const now = await getMyPhoneVerification().catch(() => null);
        if (now?.status === "verified" && now.phone !== verifiedPhone) {
          onVerified(now.phone);
          return;
        }
        toast.error(result.error);
        return;
      }
      setStarted(result);
      setState({
        status: "pending",
        newPhone: verifiedPhone ? formPhone : null,
      });
    });
  }

  function acceptNewNumber() {
    startTransition(async () => {
      const result = await confirmReceivedPhone();
      if (!result.success) {
        toast.error(result.error);
        setState(inProgress(await getMyPhoneVerification()));
        return;
      }
      onVerified(result.phone);
      setState({ status: "none" });
    });
  }

  function keepCurrent() {
    startTransition(async () => {
      const result = await cancelPhoneVerification();
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      setStarted(null);
      setState({ status: "none" });
      onKeepCurrent?.();
    });
  }

  const expired = started != null && current.status === "none";

  const newCodeButton = (label: string) => (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      disabled={pending}
      onClick={start}
    >
      {label}
    </Button>
  );

  return (
    <div
      role="group"
      aria-label="توثيق رقم الهاتف"
      className="space-y-4 rounded-2xl border border-border/70 bg-muted/15 p-4 sm:p-5"
    >
      {/* First, not last: space-y would leave a gap under the visible part. */}
      <p className="sr-only" role="status">
        {state.status === "needs_contact" && "مطلوب مشاركة رقمك في واتساب"}
        {state.status === "mismatch" && "وصلت الرسالة من رقم مختلف"}
        {state.status === "taken" && "الرقم موثّق في حساب آخر"}
      </p>

      {state.status === "none" && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm leading-7 text-muted-foreground">
            {blocked === "invalid"
              ? "رقمك غير صالح. غيّره لتتمكن من توثيقه."
              : blocked === "unsaved"
                ? "احفظ رقمك الجديد أولاً، ثم وثّقه."
                : expired
                  ? "انتهت مدة الرمز قبل أن تصلنا رسالتك."
                  : verifiedPhone
                    ? "أرسل رسالة جاهزة من رقمك الجديد إلى سراج لتأكيد أنه لك."
                    : "أرسل رسالة جاهزة من رقمك إلى سراج لتأكيد أنه لك."}
          </p>
          <Button
            type="button"
            variant="outline"
            className="shrink-0"
            disabled={pending || blocked != null}
            onClick={start}
          >
            <span aria-hidden className="text-emerald-600">
              <SocialIcon label="whatsapp" title="" className="size-4" />
            </span>
            {pending
              ? "جاري التحضير…"
              : expired
                ? "رمز جديد"
                : verifiedPhone
                  ? "توثيق الرقم الجديد"
                  : "توثيق عبر واتساب"}
          </Button>
        </div>
      )}

      {state.status === "pending" && (
        <>
          {started && (
            <>
              <ol className="list-decimal space-y-1 ps-5 text-sm leading-7 text-foreground">
                <li>افتح واتساب، وستجد الرسالة جاهزة.</li>
                <li>
                  أرسلها كما هي من{" "}
                  {verifiedPhone ? "رقمك الجديد" : "الرقم المسجّل في ملفك"}.
                </li>
                <li>ارجع إلى هذه الصفحة، وسيكتمل التوثيق تلقائياً.</li>
              </ol>
              <a
                href={started.url}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonVariants(), "w-full sm:w-auto")}
              >
                <SocialIcon label="whatsapp" title="" className="size-4" />
                فتح واتساب
              </a>
              <details className="text-sm text-muted-foreground">
                <summary className="w-fit cursor-pointer rounded-md py-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                  واتساب على جهاز آخر؟
                </summary>
                <div className="mt-2 space-y-2 leading-7">
                  <p className="flex flex-wrap items-center gap-1">
                    أرسل هذه الرسالة إلى{" "}
                    <PhoneText phone={started.clubNumber} />
                    <CopyButton
                      value={started.clubNumber}
                      label="نسخ رقم سراج"
                      successMessage="تم نسخ الرقم"
                    />
                  </p>
                  <div className="flex items-start justify-between gap-2 rounded-xl border border-border/70 bg-background px-3 py-2">
                    <p className="whitespace-pre-line text-foreground">
                      {started.message}
                    </p>
                    <CopyButton
                      value={started.message}
                      label="نسخ الرسالة"
                      successMessage="تم نسخ الرسالة"
                    />
                  </div>
                </div>
              </details>
            </>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Waiting>بانتظار رسالتك…</Waiting>
            {newCodeButton("رمز جديد")}
          </div>
        </>
      )}

      {state.status === "needs_contact" && (
        <div className="space-y-2">
          <p className="text-sm leading-7 text-foreground">
            وصلتنا رسالتك، لكن واتساب يخفي رقمك عنا. ارجع إلى المحادثة واضغط زر
            مشاركة رقمك.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Waiting>بانتظار مشاركة رقمك…</Waiting>
            {newCodeButton("البدء من جديد")}
          </div>
        </div>
      )}

      {state.status === "mismatch" && samePhone(state.phone, verifiedPhone) && (
        <div className="space-y-2">
          <p className="text-sm leading-7 text-foreground">
            وصلتنا الرسالة من رقمك الحالي. افتح واتساب بالرقم الجديد وأرسلها
            منه.
          </p>
          {newCodeButton("المحاولة من جديد")}
        </div>
      )}

      {state.status === "mismatch" &&
        !samePhone(state.phone, verifiedPhone) && (
          <div className="space-y-3">
            <p className="text-sm leading-7 text-foreground">
              وصلتنا الرسالة من <PhoneText phone={state.phone} />، وهو مختلف عن{" "}
              {verifiedPhone ? "الرقم الذي كتبته" : "الرقم المسجّل في ملفك"}. هل
              تريد استخدام هذا الرقم؟
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                disabled={pending}
                onClick={acceptNewNumber}
              >
                {pending ? "جاري الحفظ…" : "استخدام هذا الرقم"}
              </Button>
              {newCodeButton("لا، المحاولة من جديد")}
            </div>
          </div>
        )}

      {state.status === "taken" && (
        <div className="space-y-2">
          <p className="text-sm leading-7 text-foreground">
            الرقم الذي أرسلت منه موثّق في حساب آخر. إن كان رقمك، تواصل مع إدارة
            النادي.
          </p>
          {newCodeButton("المحاولة من رقم آخر")}
        </div>
      )}

      {verifiedPhone && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
          <p className="text-sm leading-7 text-muted-foreground">
            يبقى <PhoneText phone={verifiedPhone} /> رقمك حتى توثّق الجديد.
          </p>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={keepCurrent}
          >
            الإبقاء على الرقم الحالي
          </Button>
        </div>
      )}
    </div>
  );
}
