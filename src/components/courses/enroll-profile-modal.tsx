"use client";

import { enrollInCourse } from "@/app/actions/courses";
import { saveMyProfile } from "@/app/actions/profiles";
import { FormDialog } from "@/components/dashboard/form-dialog";
import { MemberGenderField } from "@/components/member-gender-field";
import { INVALID_PHONE_MESSAGE, isValidPhone } from "@/lib/phone";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { classLearningPath } from "@/lib/learning-paths";
import {
  isArabicNamePart,
  isMemberGender,
  type MemberGender,
} from "@/lib/profile-fields";
import { useRouter } from "next/navigation";
import { FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";

export function EnrollProfileModal({
  open,
  courseId,
  initialFirstName = "",
  initialLastName = "",
  initialPhone = "",
  initialGender = "",
  learningStarted,
  onClose,
}: {
  open: boolean;
  courseId: number;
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

      const enrolled = await enrollInCourse(courseId);
      if (!enrolled.success) {
        toast.error(enrolled.error);
        if (enrolled.code === "unauthenticated") {
          router.push(`/login?next=/courses/${courseId}`);
        }
        return;
      }

      toast.success("تم حفظ الملف والالتحاق بالدورة");
      onClose();
      if (learningStarted && enrolled.enrollment.class_id) {
        router.push(classLearningPath(courseId, enrolled.enrollment.class_id));
        return;
      }
      router.refresh();
    });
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
      <MemberGenderField value={gender} onChange={setGender} disabled={pending} />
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
