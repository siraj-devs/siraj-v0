import { StatusBadge } from "@/components/dashboard/status-badge";

/** Whether a member's phone number was verified through WhatsApp or by a manager. */
export function PhoneStatusBadge({ verified }: { verified: boolean }) {
  return (
    <StatusBadge
      tone={verified ? "emerald" : "amber"}
      label={verified ? "موثّق" : "غير موثّق"}
      size="sm"
    />
  );
}
