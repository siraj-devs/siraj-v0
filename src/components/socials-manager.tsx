"use client";

import {
  deleteSocialLink,
  upsertSocialLink,
} from "@/app/actions/socials";
import { ConfirmDeleteModal } from "@/components/confirm-delete-modal";
import { FormDialog } from "@/components/dashboard/form-dialog";
import {
  KebabMenu,
  type KebabMenuItem,
} from "@/components/dashboard/kebab-menu";
import { ListRowActions } from "@/components/dashboard/list-row-actions";
import { SegmentedChoiceField } from "@/components/dashboard/segmented-choice-field";
import { PublishBadge } from "@/components/dashboard/status-badge";
import { EmptyState } from "@/components/empty-state";
import { LayoutToggle, type ViewLayout } from "@/components/layout-toggle";
import { SocialIcon } from "@/components/social-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getSocialDisplayName,
  SOCIAL_PLATFORM_OPTIONS,
  type SocialLabel,
  type SocialLink,
} from "@/lib/social-platforms";
import { Eye, EyeOff, Link2, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

export function SocialsManager({
  socials,
  canManage,
}: {
  socials: SocialLink[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [modal, setModal] = useState<"create" | "edit" | null>(null);
  const [editingLabel, setEditingLabel] = useState<string | null>(null);
  const [label, setLabel] = useState<SocialLabel>("instagram");
  const [link, setLink] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  const [openMenuLabel, setOpenMenuLabel] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<SocialLink | null>(null);
  const [layout, setLayout] = useState<ViewLayout>("list");

  const usedLabels = useMemo(
    () => new Set(socials.map((social) => social.label)),
    [socials],
  );

  const availableLabels = useMemo(
    () =>
      SOCIAL_PLATFORM_OPTIONS.filter(
        (option) =>
          !usedLabels.has(option.label) || option.label === editingLabel,
      ),
    [usedLabels, editingLabel],
  );

  useEffect(() => {
    if (!modal && !openMenuLabel) return;
    const onKey = (e: KeyboardEvent) => {
      // An open select closes itself first and marks the event as handled.
      if (e.key !== "Escape" || e.defaultPrevented) return;
      setOpenMenuLabel(null);
      if (!pending) closeModal();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [modal, openMenuLabel, pending]);

  function openCreate() {
    if (!canManage) return;
    const first = availableLabels[0];
    if (!first) {
      toast.error("جميع المنصات مضافة مسبقاً");
      return;
    }
    setEditingLabel(null);
    setLabel(first.label);
    setLink("");
    setIsPublished(true);
    setOpenMenuLabel(null);
    setModal("create");
  }

  function openEdit(social: SocialLink) {
    if (!canManage) return;
    setEditingLabel(social.label);
    setLabel(social.label as SocialLabel);
    setLink(social.link);
    setIsPublished(social.is_published);
    setOpenMenuLabel(null);
    setModal("edit");
  }

  function closeModal() {
    setModal(null);
    setEditingLabel(null);
    setLink("");
    setIsPublished(true);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canManage) return;

    startTransition(async () => {
      const result = await upsertSocialLink({
        label,
        link,
        is_published: isPublished,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(modal === "edit" ? "تم تحديث الرابط" : "تم إضافة الرابط");
      closeModal();
      router.refresh();
    });
  }

  function onConfirmDelete() {
    if (!canManage || !deleting) return;

    startTransition(async () => {
      const result = await deleteSocialLink(deleting.label);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("تم حذف الرابط");
      setDeleting(null);
      router.refresh();
    });
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2 className="font-kufam text-2xl font-semibold text-foreground">
            روابط التواصل
          </h2>
          <p className="max-w-xl text-sm text-foreground/65">
            الروابط الظاهرة في تذييل الموقع. غير المنشور لا يظهر للزوار.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <LayoutToggle value={layout} onChange={setLayout} />
          {canManage && (
            <Button
              onClick={openCreate}
              className="gap-2"
              disabled={availableLabels.length === 0}
            >
              <Plus className="size-4" />
              رابط جديد
            </Button>
          )}
        </div>
      </div>

      {socials.length > 0 ? (
        <ul
          className={
            layout === "grid"
              ? "grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7"
              : "space-y-3"
          }
        >
          {socials.map((social) => (
            <li
              key={social.label}
              className={`border border-border/70 bg-background/80 p-4 ${
                openMenuLabel === social.label ? "z-50" : "z-0"
              } ${
                !social.is_published ? "opacity-75" : ""
              } ${
                layout === "grid"
                  ? "relative flex flex-col gap-4 rounded-3xl pt-8"
                  : "relative flex flex-col gap-4 rounded-2xl sm:flex-row sm:items-center sm:justify-between sm:px-5"
              }`}
            >
              <div
                className={`flex min-w-0 items-center gap-3 ${
                  layout === "grid" ? "flex-col text-center" : ""
                }`}
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
                  <SocialIcon
                    label={social.label}
                    title={getSocialDisplayName(social.label)}
                  />
                </div>
                <div
                  className={`min-w-0 space-y-1 ${
                    layout === "grid" ? "w-full" : ""
                  }`}
                >
                  <div
                    className={`flex flex-wrap items-center gap-2 ${
                      layout === "grid" ? "justify-center" : ""
                    }`}
                  >
                    <p className="font-kufam text-lg text-foreground">
                      {getSocialDisplayName(social.label)}
                    </p>
                    <PublishBadge published={social.is_published} size="sm" />
                  </div>
                  <Link
                    href={social.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block truncate font-mono text-sm text-muted-foreground transition hover:text-primary hover:underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <bdi dir="ltr">{social.link}</bdi>
                  </Link>
                </div>
              </div>

              {canManage && (
                <div
                  className={
                    layout === "grid"
                      ? "absolute end-3 top-3 z-20"
                      : "relative shrink-0 self-end sm:self-center"
                  }
                >
                  {(() => {
                    const items: KebabMenuItem[] = [
                      {
                        key: "edit",
                        label: "تعديل",
                        icon: <Pencil className="size-3.5" />,
                        onClick: () => openEdit(social),
                      },
                      {
                        key: "delete",
                        label: "حذف",
                        icon: <Trash2 className="size-3.5" />,
                        variant: "destructive",
                        disabled: pending,
                        onClick: () => setDeleting(social),
                      },
                    ];
                    return layout === "list" ? (
                      <ListRowActions
                        items={items}
                        open={openMenuLabel === social.label}
                        onToggle={() =>
                          setOpenMenuLabel(
                            openMenuLabel === social.label
                              ? null
                              : social.label,
                          )
                        }
                        onClose={() => setOpenMenuLabel(null)}
                        menuPlacement="up"
                        ariaLabel="خيارات الرابط"
                      />
                    ) : (
                      <KebabMenu
                        items={items}
                        open={openMenuLabel === social.label}
                        onToggle={() =>
                          setOpenMenuLabel(
                            openMenuLabel === social.label
                              ? null
                              : social.label,
                          )
                        }
                        onClose={() => setOpenMenuLabel(null)}
                        placement="down"
                        ariaLabel="خيارات الرابط"
                      />
                    );
                  })()}
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          size="page"
          icon={<Link2 />}
          title="لا روابط بعد"
          description="أضف روابط منصات التواصل لتظهر في تذييل الموقع."
          action={
            canManage && (
              <Button size="sm" onClick={openCreate}>
                <Plus />
                رابط جديد
              </Button>
            )
          }
        />
      )}

      <ConfirmDeleteModal
        open={Boolean(deleting)}
        title="حذف الرابط"
        description={
          deleting
            ? `هل تريد حذف رابط «${getSocialDisplayName(deleting.label)}» من الموقع؟`
            : ""
        }
        confirmLabel="حذف"
        pending={pending}
        onCancel={() => {
          if (!pending) setDeleting(null);
        }}
        onConfirm={onConfirmDelete}
      />

      {canManage && modal && (
        <FormDialog
          title={modal === "create" ? "رابط جديد" : "تعديل الرابط"}
          description="اختر المنصة وأدخل الرابط الكامل."
          onClose={closeModal}
          onSubmit={onSubmit}
          pending={pending}
          submitLabel="حفظ"
        >
          <div className="space-y-2">
            <Label htmlFor="social-label">المنصة</Label>
            <Select
              value={label}
              disabled={modal === "edit"}
              onValueChange={(value) => setLabel(value as SocialLabel)}
            >
              <SelectTrigger id="social-label">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(modal === "edit"
                  ? SOCIAL_PLATFORM_OPTIONS.filter((o) => o.label === label)
                  : availableLabels
                ).map((option) => (
                  <SelectItem key={option.label} value={option.label}>
                    {option.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="social-link">الرابط</Label>
            <Input
              id="social-link"
              dir="ltr"
              type="url"
              placeholder="https://"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              required
              autoFocus
            />
          </div>
          <SegmentedChoiceField
            legend="الظهور في الموقع"
            name="social-form-publish"
            value={isPublished ? "published" : "hidden"}
            onChange={(value) => setIsPublished(value === "published")}
            options={[
              {
                value: "published",
                label: "منشور",
                icon: <Eye />,
                activeClassName: "border-emerald-400/50 bg-emerald-50 text-emerald-900",
              },
              {
                value: "hidden",
                label: "مخفي",
                icon: <EyeOff />,
                activeClassName: "border-amber-400/50 bg-amber-50 text-amber-900",
              },
            ]}
          />
        </FormDialog>
      )}
    </section>
  );
}
