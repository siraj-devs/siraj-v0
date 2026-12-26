"use client";

import {
  createProposedProgram,
  deleteProposedProgram,
  updateProposedProgram,
  type ProgramLinks,
  type ProposedProgram,
} from "@/app/actions/content";
import { ConfirmDeleteModal } from "@/components/confirm-delete-modal";
import { FormDialog } from "@/components/dashboard/form-dialog";
import {
  KebabMenu,
  type KebabMenuItem,
} from "@/components/dashboard/kebab-menu";
import { ListRowActions } from "@/components/dashboard/list-row-actions";
import { FormSection } from "@/components/dashboard/form-section";
import { SearchFilterBar, matchesSelection } from "@/components/dashboard/search-filter-bar";
import { SegmentedChoiceField } from "@/components/dashboard/segmented-choice-field";
import { PublishBadge } from "@/components/dashboard/status-badge";
import { ThumbnailField } from "@/components/dashboard/thumbnail-field";
import { EmptyState } from "@/components/empty-state";
import { Rosette } from "@/components/islamic-motif";
import type { ViewLayout } from "@/components/layout-toggle";
import { SocialIcon } from "@/components/social-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Eye, EyeOff, FileText, Globe, Link2, Pencil, Plus, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

type FormState = {
  name: string;
  description: string;
  order: string;
  is_published: boolean;
  telegram: string;
  website: string;
  facebook: string;
  twitter: string;
  instagram: string;
  whatsapp: string;
  youtube: string;
};

const emptyForm = (): FormState => ({
  name: "",
  description: "",
  order: "0",
  is_published: true,
  telegram: "",
  website: "",
  facebook: "",
  twitter: "",
  instagram: "",
  whatsapp: "",
  youtube: "",
});

function linksFromProgram(links: ProgramLinks): Pick<
  FormState,
  | "telegram"
  | "website"
  | "facebook"
  | "twitter"
  | "instagram"
  | "whatsapp"
  | "youtube"
> {
  return {
    telegram: links.telegram ?? "",
    website: links.website ?? "",
    facebook: links.facebook ?? "",
    twitter: links.twitter ?? "",
    instagram: links.instagram ?? "",
    whatsapp: links.whatsapp ?? "",
    youtube: links.youtube ?? "",
  };
}

const LINK_FIELDS = [
  { key: "telegram" as const, label: "تيليجرام", icon: "telegram" as const },
  { key: "website" as const, label: "الموقع", icon: "website" as const },
  { key: "facebook" as const, label: "فيسبوك", icon: "facebook" as const },
  { key: "twitter" as const, label: "X / تويتر", icon: "x" as const },
  { key: "instagram" as const, label: "إنستغرام", icon: "instagram" as const },
  { key: "whatsapp" as const, label: "واتساب", icon: "whatsapp" as const },
  { key: "youtube" as const, label: "يوتيوب", icon: "youtube" as const },
];

function ProgramCardLinks({
  links,
  centered,
}: {
  links: ProgramLinks;
  centered?: boolean;
}) {
  const items = LINK_FIELDS.flatMap((field) => {
    const href = links[field.key]?.trim();
    if (!href) return [];
    return [{ ...field, href }];
  });

  if (items.length === 0) return null;

  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 pt-1 ${
        centered ? "justify-center" : ""
      }`}
    >
      {items.map((field) => (
        <Link
          key={field.key}
          href={field.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={field.label}
          title={field.label}
          className="flex size-8 items-center justify-center rounded-full border border-border/80 text-muted-foreground transition hover:border-primary/40 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          onClick={(e) => e.stopPropagation()}
        >
          {field.icon === "website" ? (
            <Globe className="size-3.5" aria-hidden />
          ) : (
            <SocialIcon
              label={field.icon}
              title={field.label}
              className="size-3.5"
            />
          )}
        </Link>
      ))}
    </div>
  );
}

export function ContentManager({
  programs,
  canManage,
}: {
  programs: ProposedProgram[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [visibility, setVisibility] = useState<string[]>([]);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [modal, setModal] = useState<"create" | "edit" | null>(null);
  const [deleting, setDeleting] = useState<ProposedProgram | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [layout, setLayout] = useState<ViewLayout>("list");

  useEffect(() => {
    if (!openMenuId && !modal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpenMenuId(null);
      closeModal();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openMenuId, modal]);

  useEffect(() => {
    if (!imageFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return programs.filter((program) => {
      if (
        !matchesSelection(
          visibility,
          program.is_published ? "published" : "hidden",
        )
      ) {
        return false;
      }
      if (!q) return true;
      return (
        program.name.toLowerCase().includes(q) ||
        program.description.toLowerCase().includes(q)
      );
    });
  }, [programs, query, visibility]);

  const editing = programs.find((p) => p.id === editingId) ?? null;

  function openCreate() {
    if (!canManage) return;
    setForm({
      ...emptyForm(),
      order: String(programs.length),
    });
    setEditingId(null);
    setImageFile(null);
    setModal("create");
    setOpenMenuId(null);
  }

  function openEdit(program: ProposedProgram) {
    if (!canManage) return;
    setForm({
      name: program.name,
      description: program.description,
      order: String(program.order),
      is_published: program.is_published,
      ...linksFromProgram(program.links),
    });
    setEditingId(program.id);
    setImageFile(null);
    setModal("edit");
    setOpenMenuId(null);
  }

  function openDelete(program: ProposedProgram) {
    if (!canManage) return;
    setOpenMenuId(null);
    setDeleting(program);
  }

  function closeModal() {
    setModal(null);
    setEditingId(null);
    setForm(emptyForm());
    setImageFile(null);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canManage) return;

    const formData = new FormData();
    formData.set("name", form.name);
    formData.set("description", form.description);
    formData.set("order", form.order);
    formData.set("is_published", form.is_published ? "true" : "false");
    formData.set("telegram", form.telegram);
    formData.set("website", form.website);
    formData.set("facebook", form.facebook);
    formData.set("twitter", form.twitter);
    formData.set("instagram", form.instagram);
    formData.set("whatsapp", form.whatsapp);
    formData.set("youtube", form.youtube);
    if (imageFile) formData.set("image", imageFile);
    if (modal === "edit" && editingId) formData.set("id", String(editingId));

    startTransition(async () => {
      const result =
        modal === "edit"
          ? await updateProposedProgram(formData)
          : await createProposedProgram(formData);

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(modal === "edit" ? "تم تحديث البرنامج" : "تم إضافة البرنامج");
      closeModal();
      router.refresh();
    });
  }

  function onConfirmDelete() {
    if (!canManage || !deleting) return;

    startTransition(async () => {
      const result = await deleteProposedProgram(deleting.id);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("تم حذف البرنامج");
      setDeleting(null);
      router.refresh();
    });
  }

  const currentImage = previewUrl ?? editing?.image ?? null;

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2 className="font-kufam text-2xl font-semibold text-foreground">
            البرامج المقترحة
          </h2>
          <p className="max-w-xl text-sm text-foreground/65">
            تظهر في الصفحة الرئيسية بالترتيب المحدد. غير المنشور لا يظهر
            للزوار.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {canManage && (
            <Button onClick={openCreate} className="gap-2">
              <Plus className="size-4" />
              برنامج جديد
            </Button>
          )}
        </div>
      </div>

      <SearchFilterBar
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder="ابحث بالاسم أو الوصف…"
        menuTitle="تصفية البرامج"
        onReset={() => setVisibility([])}
        layout={layout}
        onLayoutChange={setLayout}
        groups={[
          {
            title: "الظهور",
            selected: visibility,
            onChange: setVisibility,
            options: [
              { key: "published", label: "منشور", tone: "emerald", icon: <Eye /> },
              { key: "hidden", label: "مخفي", tone: "amber", icon: <EyeOff /> },
            ],
          },
        ]}
      />

      {filtered.length > 0 ? (
        <ul
          className={
            layout === "grid"
              ? "grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7"
              : "space-y-3"
          }
        >
          {filtered.map((program) => (
            <li
              key={program.id}
              className={`border border-border/70 bg-background/80 p-4 ${
                openMenuId === program.id ? "z-50" : "z-0"
              } ${
                !program.is_published ? "opacity-75" : ""
              } ${
                layout === "grid"
                  ? "relative flex flex-col gap-4 rounded-3xl pt-8"
                  : "relative flex flex-col gap-4 rounded-2xl sm:flex-row sm:items-center sm:justify-between sm:px-5"
              }`}
            >
              <div
                className={`flex min-w-0 items-center gap-4 ${
                  layout === "grid" ? "flex-col text-center sm:items-center" : ""
                }`}
              >
                {program.image ? (
                  <Image
                    src={program.image}
                    alt={program.name}
                    width={layout === "grid" ? 96 : 64}
                    height={layout === "grid" ? 96 : 64}
                    className={`shrink-0 rounded-xl object-cover ${
                      layout === "grid" ? "size-24" : "size-16"
                    }`}
                  />
                ) : (
                  <div
                    className={`flex shrink-0 items-center justify-center rounded-xl bg-linear-to-b from-primary/5 to-primary/2 text-primary/35 ${
                      layout === "grid" ? "size-24" : "size-16"
                    }`}
                  >
                    <Rosette className="size-8" />
                  </div>
                )}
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
                    <h3 className="truncate font-kufam text-lg text-foreground">
                      {program.name}
                    </h3>
                    <PublishBadge published={program.is_published} size="sm" />
                    <Badge variant="muted">الترتيب {program.order}</Badge>
                  </div>
                  <p
                    className={`text-sm text-foreground/70 ${
                      layout === "grid" ? "line-clamp-3" : "line-clamp-2"
                    }`}
                  >
                    {program.description}
                  </p>
                  <ProgramCardLinks
                    links={program.links}
                    centered={layout === "grid"}
                  />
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
                        onClick: () => openEdit(program),
                      },
                      {
                        key: "delete",
                        label: "حذف",
                        icon: <Trash2 className="size-3.5" />,
                        variant: "destructive",
                        disabled: pending,
                        onClick: () => openDelete(program),
                      },
                    ];
                    return layout === "list" ? (
                      <ListRowActions
                        items={items}
                        open={openMenuId === program.id}
                        onToggle={() =>
                          setOpenMenuId(
                            openMenuId === program.id ? null : program.id,
                          )
                        }
                        onClose={() => setOpenMenuId(null)}
                        menuPlacement="up"
                        ariaLabel="خيارات البرنامج"
                      />
                    ) : (
                      <KebabMenu
                        items={items}
                        open={openMenuId === program.id}
                        onToggle={() =>
                          setOpenMenuId(
                            openMenuId === program.id ? null : program.id,
                          )
                        }
                        onClose={() => setOpenMenuId(null)}
                        placement="down"
                        ariaLabel="خيارات البرنامج"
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
          icon={<Globe />}
          title={programs.length === 0 ? "لا برامج بعد" : "لا نتائج"}
          description={
            programs.length === 0
              ? "تظهر البرامج المقترحة هنا فور إضافتها."
              : "لا يوجد برنامج يطابق البحث أو التصفية."
          }
          action={
            programs.length === 0 ? (
              canManage && (
                <Button size="sm" onClick={openCreate}>
                  <Plus />
                  برنامج جديد
                </Button>
              )
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setQuery("");
                  setVisibility([]);
                }}
              >
                مسح الفلاتر
              </Button>
            )
          }
        />
      )}

      <ConfirmDeleteModal
        open={Boolean(deleting)}
        title="حذف البرنامج"
        description={
          deleting
            ? `هل أنت متأكد من حذف «${deleting.name}»؟ لا يمكن التراجع عن هذا الإجراء.`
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
          title={modal === "create" ? "برنامج جديد" : "تعديل البرنامج"}
          description="تظهر هذه المعلومات في الصفحة الرئيسية."
          onClose={closeModal}
          onSubmit={onSubmit}
          pending={pending}
          submitLabel="حفظ"
          maxWidthClassName="max-w-lg"
        >
          <FormSection icon={<FileText />} title="تفاصيل البرنامج">
            <div className="space-y-2">
              <Label htmlFor="program-name">الاسم</Label>
              <Input
                id="program-name"
                required
                autoFocus
                value={form.name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, name: e.target.value }))
                }
                className="bg-background"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="program-desc">الوصف</Label>
              <Textarea
                id="program-desc"
                required
                rows={4}
                value={form.description}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
                className="bg-background"
              />
            </div>

            <ThumbnailField
              label="الصورة"
              shape="circle"
              hint="JPEG، PNG، WebP، SVG — صورة مربّعة"
              imageUrl={currentImage}
              onChange={setImageFile}
              removable={imageFile !== null}
            />
          </FormSection>

          <FormSection icon={<Eye />} title="الظهور في الموقع">
            <SegmentedChoiceField
              legend="الحالة"
              name="program-form-publish"
              value={form.is_published ? "published" : "hidden"}
              onChange={(value) =>
                setForm((prev) => ({
                  ...prev,
                  is_published: value === "published",
                }))
              }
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
            <div className="space-y-2">
              <Label htmlFor="program-order">الترتيب</Label>
              <Input
                id="program-order"
                type="number"
                inputMode="numeric"
                required
                value={form.order}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, order: e.target.value }))
                }
                className="bg-background"
              />
              <p className="text-xs text-muted-foreground">
                الرقم الأصغر يظهر أولاً.
              </p>
            </div>
          </FormSection>

          <FormSection
            icon={<Link2 />}
            title="الروابط"
            hint="كلها اختيارية."
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {LINK_FIELDS.map((field) => (
                <div key={field.key} className="space-y-2">
                  <Label
                    htmlFor={`link-${field.key}`}
                    className="flex items-center gap-2"
                  >
                    <span className="flex size-5 shrink-0 items-center justify-center text-muted-foreground">
                      {field.icon === "website" ? (
                        <Globe className="size-4" aria-hidden />
                      ) : (
                        <SocialIcon
                          label={field.icon}
                          title={field.label}
                          className="size-4"
                        />
                      )}
                    </span>
                    {field.label}
                  </Label>
                  <Input
                    id={`link-${field.key}`}
                    type="url"
                    dir="ltr"
                    placeholder="https://"
                    className="bg-background"
                    value={form[field.key]}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        [field.key]: e.target.value,
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          </FormSection>
        </FormDialog>
      )}
    </section>
  );
}
