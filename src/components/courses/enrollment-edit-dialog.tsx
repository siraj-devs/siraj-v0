"use client";

import { updateEnrollmentDetails } from "@/app/actions/courses";
import { WHATSAPP_STATUS_STYLE } from "@/components/courses/whatsapp-tracking";
import { FormDialog } from "@/components/dashboard/form-dialog";
import { FormSection } from "@/components/dashboard/form-section";
import { SegmentedChoiceField } from "@/components/dashboard/segmented-choice-field";
import { SocialIcon } from "@/components/social-icon";
import {
  ENROLLMENT_CLASS_ROLE_LABELS,
  ENROLLMENT_WHATSAPP_STATUSES,
  ENROLLMENT_WHATSAPP_STATUS_LABELS,
  type EnrollmentClassRole,
  type EnrollmentWhatsappStatus,
} from "@/lib/course-types";
import { ShieldCheck, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";

/** Edit one participant's class role and WhatsApp status (course managers). */
export function EnrollmentEditDialog({
  courseId,
  enrollmentId,
  name,
  classRole,
  whatsappStatus,
  onClose,
}: {
  courseId: number;
  enrollmentId: number;
  name: string;
  classRole: EnrollmentClassRole;
  whatsappStatus: EnrollmentWhatsappStatus;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [role, setRole] = useState(classRole);
  const [whatsapp, setWhatsapp] = useState(whatsappStatus);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const roleChanged = role !== classRole;
    const whatsappChanged = whatsapp !== whatsappStatus;
    if (!roleChanged && !whatsappChanged) {
      onClose();
      return;
    }
    startTransition(async () => {
      const result = await updateEnrollmentDetails({
        course_id: courseId,
        enrollment_id: enrollmentId,
        ...(roleChanged && { class_role: role }),
        ...(whatsappChanged && { whatsapp_status: whatsapp }),
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("تم حفظ بيانات الملتحق");
      onClose();
      router.refresh();
    });
  }

  return (
    <FormDialog
      title="تعديل الملتحق"
      description={name}
      onClose={onClose}
      onSubmit={onSubmit}
      pending={pending}
      submitLabel="حفظ"
    >
      <FormSection icon={<ShieldCheck />} title="الدور في الدفعة">
        <SegmentedChoiceField<EnrollmentClassRole>
          legend="الدور"
          name="class_role"
          value={role}
          onChange={setRole}
          options={[
            {
              value: "participant",
              label: ENROLLMENT_CLASS_ROLE_LABELS.participant,
              icon: <UserRound />,
              activeClassName:
                "border-emerald-300 bg-emerald-50 text-emerald-900",
            },
            {
              value: "supervisor",
              label: ENROLLMENT_CLASS_ROLE_LABELS.supervisor,
              icon: <ShieldCheck />,
              activeClassName: "border-amber-300 bg-amber-50 text-amber-900",
            },
          ]}
        />
      </FormSection>

      <FormSection
        icon={<SocialIcon label="whatsapp" title="واتساب" />}
        title="مجموعة واتساب"
        hint="هل أُضيف الملتحق إلى مجموعة الدفعة؟"
      >
        <SegmentedChoiceField<EnrollmentWhatsappStatus>
          legend="الحالة"
          name="whatsapp_status"
          value={whatsapp}
          onChange={setWhatsapp}
          options={ENROLLMENT_WHATSAPP_STATUSES.map((status) => {
            const { icon: Icon, active } = WHATSAPP_STATUS_STYLE[status];
            return {
              value: status,
              label: ENROLLMENT_WHATSAPP_STATUS_LABELS[status],
              icon: <Icon />,
              activeClassName: active,
            };
          })}
        />
      </FormSection>
    </FormDialog>
  );
}
