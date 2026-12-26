"use client";

import type { ListProfileCard } from "@/app/actions/lists";
import { InitialsAvatar } from "@/components/courses/initials-avatar";
import { FormDialog } from "@/components/dashboard/form-dialog";
import { RemoteAvatar } from "@/components/remote-avatar";
import { Badge } from "@/components/ui/badge";
import { campusLabelAr } from "@/lib/network-labels";
import { Calendar, MapPin } from "lucide-react";
import type { FormEvent } from "react";

const COPY = {
  confirm: {
    title: "إضافة إلى اللائحة",
    description: "هذا الحساب موجود في 42 وغير موجود في اللائحة.",
    panel: "bg-muted/40",
  },
  added: {
    title: "تمت الإضافة",
    description: "أُضيف هذا الحساب إلى اللائحة.",
    panel: "bg-emerald-50",
  },
  already: {
    title: "موجود في اللائحة",
    description: "هذا الحساب مضاف مسبقاً إلى هذه اللائحة.",
    panel: "bg-amber-50",
  },
} as const;

/** The 42 account found by a search: confirm adding it, or see the outcome. */
export function ProfileResultModal({
  open,
  status,
  profile,
  pending = false,
  onClose,
  onConfirm,
}: {
  open: boolean;
  status: keyof typeof COPY;
  profile: ListProfileCard | null;
  pending?: boolean;
  onClose: () => void;
  onConfirm?: () => void;
}) {
  if (!open || !profile) return null;

  const copy = COPY[status];
  const confirming = status === "confirm";
  const year =
    profile.pool_year != null ? String(profile.pool_year) : "غير معروف";
  const campus = campusLabelAr(profile.campus) ?? "غير معروف";

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    onConfirm?.();
  }

  return (
    <FormDialog
      title={copy.title}
      description={copy.description}
      onClose={onClose}
      onSubmit={confirming ? onSubmit : undefined}
      submitLabel={confirming ? "إضافة" : undefined}
      pendingLabel="جاري الإضافة…"
      cancelLabel={confirming ? "إلغاء" : "إغلاق"}
      pending={pending}
    >
      <div
        className={`flex flex-col items-center rounded-2xl px-5 py-6 text-center ${copy.panel}`}
      >
        <RemoteAvatar
          src={profile.avatar}
          alt=""
          className="size-32 rounded-3xl object-cover"
          fallback={
            <InitialsAvatar
              name={profile.name}
              className="size-32 rounded-3xl text-4xl"
            />
          }
        />
        <p className="mt-5 font-kufam text-xl text-foreground">
          {profile.name}
        </p>
        <bdi className="mt-1 text-sm text-muted-foreground">
          @{profile.login}
        </bdi>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Badge variant="outline" className="bg-background">
            <Calendar />
            {year}
          </Badge>
          <Badge variant="outline" className="bg-background">
            <MapPin />
            {campus}
          </Badge>
        </div>
      </div>
    </FormDialog>
  );
}
