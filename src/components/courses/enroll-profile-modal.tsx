"use client";

import { enrollInCourse } from "@/app/actions/courses";
import type { PhoneVerificationState } from "@/app/actions/phone-verification";
import { saveMyProfile } from "@/app/actions/profiles";
import { PhoneVerification } from "@/components/courses/phone-verification";
import { FormDialog } from "@/components/dashboard/form-dialog";
import { MemberGenderField } from "@/components/member-gender-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { classLearningPath } from "@/lib/learning-paths";
import { INVALID_PHONE_MESSAGE, isValidPhone } from "@/lib/phone";
import {
  isArabicNamePart,
  isMemberGender,
  type MemberGender,
} from "@/lib/profile-fields";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useState, useTransition } from "react";
import { toast } from "sonner";

/**
 * What is missing before enrolling: the profile, then the phone verification.
 * Enrolls on its own once both are done.
 */
export function EnrollProfileModal({
  open,
  courseId,
  hasCompleteProfile,
  phoneVerification,
  initialFirstName = "",
  initialLastName = "",
  initialPhone = "",
  initialGender = "",
  learningStarted,
  onClose,
}: {
  open: boolean;
  courseId: number;
  hasCompleteProfile: boolean;
  phoneVerification: PhoneVerificationState | null;
  initialFirstName?: string;
  initialLastName?: string;
  initialPhone?: string;
  initialGender?: MemberGender | "";
  learningStarted: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [firstName, setFirstName] = useState(initialFirstName);
  const [lastName, setLastName] = useState(initialLastName);
  const [phone, setPhone] = useState(initialPhone);
  const [gender, setGender] = useState<MemberGender | "">(initialGender);

  const [step, setStep] = useState<"profile" | "verify">(
    hasCompleteProfile ? "verify" : "profile",
  );
  const [verification, setVerification] = useState<PhoneVerificationState>(
    phoneVerification ?? { status: "none" },
  );

  const enroll = useCallback(async () => {
    const enrolled = await enrollInCourse(courseId);
    if (!enrolled.success) {
      if (enrolled.code === "unverified_phone") {
        setVerification({ status: "none" });
        setStep("verify");
        return;
      }
      toast.error(enrolled.error);
      if (enrolled.code === "unauthenticated") {
        router.push(`/login?next=/courses/${courseId}`);
        return;
      }
      // Nothing left to fix here; the page shows what is still possible.
      onClose();
      router.refresh();
      return;
    }

    toast.success("تم الالتحاق بالدورة");
    onClose();
    if (learningStarted && enrolled.enrollment.class_id) {
      router.push(classLearningPath(courseId, enrolled.enrollment.class_id));
      return;
    }
    router.refresh();
  }, [courseId, learningStarted, onClose, router]);

  const onVerified = useCallback(() => {
    startTransition(enroll);
  }, [enroll]);

  if (!open) return null;

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    if (!isArabicNamePart(firstName)) {
      toast.error("الاسم الأول يجب أن يكون بالعربية");
      return;
    }
    if (!isArabicNamePart(lastName)) {
      toast.error("اسم العائلة يجب أن يكون بالعربية");
      return;
    }
    if (!isValidPhone(phone)) {
      toast.error(INVALID_PHONE_MESSAGE);
      return;
    }
    if (!isMemberGender(gender)) {
      toast.error("اختر الجنس");
      return;
    }

    startTransition(async () => {
      const saved = await saveMyProfile({
        first_name: firstName,
        last_name: lastName,
        phone,
        gender,
      });
      if (!saved.success) {
        toast.error(saved.error);
        return;
      }

      await enroll();
    });
  }

  if (step === "verify") {
    return (
      <FormDialog
        title="وثّق رقمك ثم التحق"
        description="نتأكد أن الرقم لك قبل إضافتك إلى الدفعة ومجموعة واتساب. تلتحق تلقائياً بعد التوثيق."
        onClose={onClose}
        pending={pending}
        cancelLabel="إغلاق"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            رقمك:{" "}
            <span
              dir="ltr"
              className="font-medium text-foreground tabular-nums"
            >
              {phone}
            </span>
          </p>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => setStep("profile")}
          >
            تغيير الرقم
          </Button>
        </div>
        {pending ? (
          <p role="status" className="text-sm text-muted-foreground">
            جاري الالتحاق…
          </p>
        ) : (
          <PhoneVerification
            initialState={verification}
            verifiedPhone={null}
            formPhone={phone}
            blocked={isValidPhone(phone) ? null : "invalid"}
            onVerified={onVerified}
          />
        )}
      </FormDialog>
    );
  }

  return (
    <FormDialog
      title="أكمل ملفك ثم التحق"
      description="أدخل اسمك بالعربية وجنسك ورقم هاتفك للالتحاق بالدورة مباشرة."
      onClose={onClose}
      onSubmit={onSubmit}
      pending={pending}
      submitLabel="حفظ والالتحاق"
      pendingLabel="جاري الحفظ…"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="enroll-profile-first-name">
            الاسم الأول{" "}
            <span className="text-destructive" aria-hidden>
              *
            </span>
          </Label>
          <Input
            id="enroll-profile-first-name"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            required
            disabled={pending}
            autoFocus
            placeholder="مثال: أحمد"
            dir="rtl"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="enroll-profile-last-name">
            اسم العائلة{" "}
            <span className="text-destructive" aria-hidden>
              *
            </span>
          </Label>
          <Input
            id="enroll-profile-last-name"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            required
            disabled={pending}
            placeholder="مثال: العلوي"
            dir="rtl"
          />
        </div>
      </div>
      <MemberGenderField
        value={gender}
        onChange={setGender}
        disabled={pending}
      />
      <div className="space-y-2">
        <Label htmlFor="enroll-profile-phone">
          رقم الهاتف{" "}
          <span className="text-destructive" aria-hidden>
            *
          </span>
        </Label>
        <Input
          id="enroll-profile-phone"
          type="tel"
          dir="rtl"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required
          minLength={8}
          disabled={pending}
        />
      </div>
    </FormDialog>
  );
}
