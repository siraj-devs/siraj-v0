"use client";

import {
  createClubList,
  deleteClubList,
  updateClubList,
  type ClubList,
} from "@/app/actions/lists";
import { ConfirmDeleteModal } from "@/components/confirm-delete-modal";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { DashboardToolbar } from "@/components/dashboard/dashboard-toolbar";
import { FormDialog } from "@/components/dashboard/form-dialog";
import {
  KebabMenu,
  type KebabMenuItem,
} from "@/components/dashboard/kebab-menu";
import { ListRowActions } from "@/components/dashboard/list-row-actions";
import { EmptyState } from "@/components/empty-state";
import type { ViewLayout } from "@/components/layout-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, REQUIRED_MARK } from "@/components/ui/label";
import { formatInstant } from "@/lib/course-schedule";
import { accountCountLabel } from "@/lib/list-entry";
import { cn } from "@/lib/utils";
import {
  CalendarDays,
  ListChecks,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

const CARD =
  "relative border border-border/70 bg-background/80 shadow-[0_4px_24px_-16px_color-mix(in_oklch,var(--foreground)_10%,transparent)] transition-all duration-300 hover:border-primary/35 hover:shadow-[0_22px_60px_-30px_color-mix(in_oklch,var(--primary)_35%,transparent)] motion-safe:hover:-translate-y-1";

function ListTile() {
  return (
    <span
      aria-hidden
      className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"
    >
      <ListChecks className="size-5" />
    </span>
  );
}

function ListMeta({ list }: { list: ClubList }) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        <Users className="size-3.5 shrink-0" aria-hidden />
        {accountCountLabel(list.entry_count)}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <CalendarDays className="size-3.5 shrink-0" aria-hidden />
        {formatInstant(list.created_at)}
      </span>
    </span>
  );
}

export function ListsManager({
  lists,
  canManage,
}: {
  lists: ClubList[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [modal, setModal] = useState<"create" | "edit" | null>(null);
  const [editing, setEditing] = useState<ClubList | null>(null);
  const [name, setName] = useState("");
  const [deleting, setDeleting] = useState<ClubList | null>(null);
  const [query, setQuery] = useState("");
  const [layout, setLayout] = useState<ViewLayout>("grid");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return lists;
    return lists.filter((list) => list.name.toLowerCase().includes(needle));
  }, [lists, query]);

  function menuFor(list: ClubList) {
    return {
      items: [
        {
          key: "edit",
          label: "تعديل الاسم",
          icon: <Pencil className="size-3.5" />,
          onClick: () => openEdit(list),
        },
        {
          key: "delete",
          label: "حذف",
          icon: <Trash2 className="size-3.5" />,
          variant: "destructive",
          onClick: () => setDeleting(list),
        },
      ] satisfies KebabMenuItem[],
      open: openMenuId === list.id,
      onToggle: () => setOpenMenuId(openMenuId === list.id ? null : list.id),
      onClose: () => setOpenMenuId(null),
      ariaLabel: `خيارات ${list.name}`,
    };
  }

  function openCreate() {
    setEditing(null);
    setName("");
    setModal("create");
  }

  function openEdit(list: ClubList) {
    setEditing(list);
    setName(list.name);
    setModal("edit");
  }

  function closeModal() {
    if (pending) return;
    setModal(null);
    setEditing(null);
    setName("");
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      if (modal === "edit" && editing) {
        const result = await updateClubList(editing.id, name);
        if (!result.success) {
          toast.error(result.error);
          return;
        }
        toast.success("تم تعديل اسم اللائحة");
        setModal(null);
        setEditing(null);
        setName("");
        router.refresh();
        return;
      }

      const result = await createClubList(name);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("تم إنشاء اللائحة");
      setModal(null);
      setName("");
      router.push(`/dashboard/lists/${result.id}`);
      router.refresh();
    });
  }

  function onDelete() {
    if (!deleting) return;
    startTransition(async () => {
      const result = await deleteClubList(deleting.id);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("تم حذف اللائحة");
      setDeleting(null);
      router.refresh();
    });
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 pb-16 md:gap-10">
      <DashboardHeader
        eyebrow="إدارة المجتمع"
        title="اللوائح"
        description="اجمع حسابات 42 في لوائح، مثل المرشحين للانضمام، وتابعها مع الفريق."
        action={
          canManage ? (
            <Button onClick={openCreate} className="gap-2">
              <Plus className="size-4" />
              لائحة جديدة
            </Button>
          ) : undefined
        }
        stats={[
          {
            key: "all",
            label: "اللوائح",
            value: lists.length,
            icon: <ListChecks />,
          },
          {
            key: "people",
            label: "الحسابات",
            value: lists.reduce((sum, list) => sum + list.entry_count, 0),
            icon: <Users />,
          },
        ]}
        statsClassName="grid-cols-2"
      />

      {lists.length > 0 && (
        <DashboardToolbar
          query={query}
          onQueryChange={setQuery}
          searchPlaceholder="ابحث باسم اللائحة…"
          menuTitle="تصفية اللوائح"
          groups={[]}
          onReset={() => {}}
          layout={layout}
          onLayoutChange={setLayout}
        />
      )}

      {filtered.length === 0 ? (
        <EmptyState
          size="page"
          icon={<ListChecks />}
          title={lists.length === 0 ? "لا لوائح بعد" : "لا نتائج"}
          description={
            lists.length === 0
              ? "أنشئ لائحة لتجمع فيها حسابات 42."
              : "لا توجد لائحة بهذا الاسم."
          }
          action={
            lists.length > 0 ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setQuery("")}
              >
                مسح البحث
              </Button>
            ) : (
              canManage && (
                <Button size="sm" onClick={openCreate}>
                  <Plus />
                  لائحة جديدة
                </Button>
              )
            )
          }
        />
      ) : layout === "list" ? (
        <ul className="space-y-3">
          {filtered.map((list) => (
            <li
              key={list.id}
              className={cn(
                CARD,
                "flex items-center gap-4 rounded-2xl p-4 sm:px-5",
              )}
            >
              <Link
                href={`/dashboard/lists/${list.id}`}
                className="flex min-w-0 flex-1 items-center gap-4 rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <ListTile />
                <span className="min-w-0 space-y-1.5">
                  <h2 className="truncate font-kufam text-lg text-foreground">
                    {list.name}
                  </h2>
                  <ListMeta list={list} />
                </span>
              </Link>
              {canManage && (
                <div className="shrink-0">
                  <ListRowActions {...menuFor(list)} menuPlacement="down" />
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
          {filtered.map((list) => (
            <li key={list.id} className={cn(CARD, "rounded-3xl")}>
              <Link
                href={`/dashboard/lists/${list.id}`}
                className="flex h-full flex-col rounded-3xl p-5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <ListTile />
                <h2 className="mt-4 mb-3 font-kufam text-xl leading-8 font-medium break-words text-foreground">
                  {list.name}
                </h2>
                <span className="mt-auto">
                  <ListMeta list={list} />
                </span>
              </Link>
              {canManage && (
                <div className="absolute end-3 top-3">
                  <KebabMenu {...menuFor(list)} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {modal && (
        <FormDialog
          title={modal === "edit" ? "تعديل اللائحة" : "لائحة جديدة"}
          description={
            modal === "edit"
              ? "غيّر الاسم الظاهر لهذه اللائحة."
              : "بعد إنشائها تضيف إليها حسابات 42."
          }
          onClose={closeModal}
          onSubmit={onSubmit}
          pending={pending}
          submitLabel={modal === "edit" ? "حفظ" : "إنشاء"}
        >
          <div className="grid gap-2">
            <Label htmlFor="list-name" className={REQUIRED_MARK}>
              اسم اللائحة
            </Label>
            <Input
              id="list-name"
              required
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="مثلاً: المرشحون للانضمام"
            />
          </div>
        </FormDialog>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleting)}
        title="حذف اللائحة"
        description={deleting ? `هل تريد حذف لائحة «${deleting.name}»؟` : ""}
        pending={pending}
        onCancel={() => {
          if (!pending) setDeleting(null);
        }}
        onConfirm={onDelete}
      />
    </div>
  );
}
