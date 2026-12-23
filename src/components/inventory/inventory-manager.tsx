"use client";

import {
  deleteInventoryItem,
  setInventoryItemArchived,
} from "@/app/actions/inventory";
import { ConfirmDeleteModal } from "@/components/confirm-delete-modal";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import type { KebabMenuItem } from "@/components/dashboard/kebab-menu";
import {
  matchesSelection,
  SearchFilterBar,
} from "@/components/dashboard/search-filter-bar";
import {
  InventoryHistoryDialog,
  InventoryItemDialog,
  InventoryMovementDialog,
} from "@/components/inventory/inventory-dialogs";
import { InventoryItemCard } from "@/components/inventory/inventory-item-card";
import type { ViewLayout } from "@/components/layout-toggle";
import { Button } from "@/components/ui/button";
import {
  stockStatus,
  type InventoryItem,
  type MovementKind,
  type StockStatus,
} from "@/lib/inventory";
import {
  Archive,
  ArchiveRestore,
  History,
  Package,
  PackageCheck,
  PackageX,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

type Dialog =
  | { type: "create" }
  | { type: "edit"; item: InventoryItem }
  | { type: "move"; item: InventoryItem; kind: MovementKind }
  | { type: "history"; item: InventoryItem };

type Confirming = { type: "archive" | "delete"; item: InventoryItem };

export function InventoryManager({
  items,
  archivedItems,
  canManage,
  canDelete,
}: {
  items: InventoryItem[];
  /** Empty unless the member may edit. */
  archivedItems: InventoryItem[];
  canManage: boolean;
  /** Permanent delete: owner only. */
  canDelete: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StockStatus[]>([]);
  const [showArchive, setShowArchive] = useState(false);
  const archiveRef = useRef<HTMLElement>(null);
  const [layout, setLayout] = useState<ViewLayout>("grid");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [confirming, setConfirming] = useState<Confirming | null>(null);

  const availableCount = useMemo(
    () =>
      items.filter((item) => stockStatus(item.quantity) === "available").length,
    [items],
  );

  const [filtered, filteredArchived] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = (item: InventoryItem) =>
      matchesSelection(statusFilter, stockStatus(item.quantity)) &&
      (!q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q));
    return [items.filter(matches), archivedItems.filter(matches)];
  }, [items, archivedItems, query, statusFilter]);

  function toggleArchive() {
    setShowArchive(!showArchive);
    if (showArchive) return;
    // The section opens below the items, often off screen: bring it into view.
    requestAnimationFrame(() =>
      archiveRef.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      }),
    );
  }

  function clearFilters() {
    setQuery("");
    setStatusFilter([]);
  }

  function run(
    action: () => Promise<
      { success: true } | { success: false; error: string }
    >,
    message: string,
  ) {
    startTransition(async () => {
      const result = await action();
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(message);
      setConfirming(null);
      router.refresh();
    });
  }

  function onConfirm() {
    if (!confirming) return;
    const { type, item } = confirming;
    if (type === "archive") {
      run(() => setInventoryItemArchived(item.id, true), "تمت أرشفة العنصر");
    } else {
      run(() => deleteInventoryItem(item.id), "تم حذف العنصر نهائياً");
    }
  }

  function itemActions(item: InventoryItem): KebabMenuItem[] {
    const actions: KebabMenuItem[] = [
      {
        key: "history",
        label: "سجل الكمية",
        icon: <History className="size-4" />,
        onClick: () => setDialog({ type: "history", item }),
      },
    ];
    if (canManage && item.archived_at) {
      actions.push({
        key: "restore",
        label: "استعادة",
        icon: <ArchiveRestore className="size-4" />,
        disabled: pending,
        onClick: () =>
          run(
            () => setInventoryItemArchived(item.id, false),
            "تمت استعادة العنصر",
          ),
      });
    } else if (canManage) {
      actions.push(
        {
          key: "edit",
          label: "تعديل",
          icon: <Pencil className="size-4" />,
          onClick: () => setDialog({ type: "edit", item }),
        },
        {
          key: "archive",
          label: "أرشفة",
          icon: <Archive className="size-4" />,
          onClick: () => setConfirming({ type: "archive", item }),
        },
      );
    }
    if (canDelete) {
      actions.push({
        key: "delete",
        label: "حذف نهائي",
        icon: <Trash2 className="size-4" />,
        variant: "destructive",
        onClick: () => setConfirming({ type: "delete", item }),
      });
    }
    return actions;
  }

  function renderItems(list: InventoryItem[]) {
    return (
      <ul
        className={
          layout === "grid"
            ? "grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
            : "space-y-3"
        }
      >
        {list.map((item) => (
          <InventoryItemCard
            key={item.id}
            item={item}
            layout={layout}
            onMove={
              canManage && !item.archived_at
                ? (kind) => setDialog({ type: "move", item, kind })
                : undefined
            }
            actions={itemActions(item)}
            menuOpen={openMenuId === item.id}
            onMenuToggle={() =>
              setOpenMenuId((id) => (id === item.id ? null : item.id))
            }
            onMenuClose={() => setOpenMenuId(null)}
          />
        ))}
      </ul>
    );
  }

  const closeDialog = () => setDialog(null);
  const hasFilters = Boolean(query.trim()) || statusFilter.length > 0;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 pb-16 md:gap-10">
      <DashboardHeader
        eyebrow="ممتلكات النادي"
        title="المخزن"
        description="ما يملكه النادي من أدوات ومستلزمات، وكم بقي من كل عنصر."
        action={
          canManage ? (
            <Button
              onClick={() => setDialog({ type: "create" })}
              className="gap-2"
            >
              <Plus className="size-4" />
              عنصر جديد
            </Button>
          ) : undefined
        }
        stats={[
          {
            key: "all",
            label: "العناصر",
            value: items.length,
            icon: <Package />,
          },
          {
            key: "available",
            label: "متوفر",
            value: availableCount,
            icon: <PackageCheck />,
          },
          {
            key: "out",
            label: "نفد",
            value: items.length - availableCount,
            icon: <PackageX />,
          },
          ...(canManage
            ? [
                {
                  key: "archived" as const,
                  label: "مؤرشف",
                  value: archivedItems.length,
                  icon: <Archive />,
                },
              ]
            : []),
        ]}
        activeStats={[
          ...(statusFilter.length > 0 ? statusFilter : (["all"] as const)),
          ...(showArchive ? (["archived"] as const) : []),
        ]}
        onStatClick={(key) => {
          if (key === "archived") toggleArchive();
          else setStatusFilter(key === "all" ? [] : [key]);
        }}
        statsClassName={
          canManage ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"
        }
      />

      <SearchFilterBar
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder="ابحث بالاسم أو الوصف…"
        menuTitle="تصفية المخزن"
        onReset={() => setStatusFilter([])}
        layout={layout}
        onLayoutChange={setLayout}
        extra={
          canManage ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={toggleArchive}
              className={
                showArchive ? "border-primary/40 bg-primary/10" : undefined
              }
            >
              <Archive />
              {showArchive ? "إخفاء الأرشيف" : "عرض الأرشيف"}
            </Button>
          ) : undefined
        }
        groups={[
          {
            title: "التوفر",
            selected: statusFilter,
            onChange: (next) => setStatusFilter(next as StockStatus[]),
            options: [
              {
                key: "available",
                label: "متوفر",
                tone: "emerald",
                icon: <PackageCheck />,
              },
              { key: "out", label: "نفد", tone: "rose", icon: <PackageX /> },
            ],
          },
        ]}
      />

      {filtered.length > 0 ? (
        renderItems(filtered)
      ) : (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-border px-6 py-16 text-center">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Package className="size-5" />
          </span>
          <p className="mt-4 font-kufam text-lg text-foreground">
            {hasFilters ? "لا نتائج" : "المخزن فارغ"}
          </p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {hasFilters
              ? "لا يوجد عنصر يطابق البحث أو التصفية."
              : canManage
                ? "أضف عنصراً مع كميته الحالية."
                : "تظهر العناصر هنا فور إضافتها."}
          </p>
          {hasFilters ? (
            <Button
              size="sm"
              variant="outline"
              className="mt-5"
              onClick={clearFilters}
            >
              مسح الفلاتر
            </Button>
          ) : (
            canManage && (
              <Button
                size="sm"
                className="mt-5"
                onClick={() => setDialog({ type: "create" })}
              >
                <Plus />
                عنصر جديد
              </Button>
            )
          )}
        </div>
      )}

      {canManage && showArchive && (
        <section
          ref={archiveRef}
          aria-labelledby="inventory-archive-title"
          className="scroll-mt-24 space-y-6 border-t border-border/70 pt-8"
        >
          <div className="space-y-1">
            <h2
              id="inventory-archive-title"
              className="font-kufam text-2xl font-semibold text-foreground"
            >
              الأرشيف
            </h2>
            <p className="text-sm text-muted-foreground">
              استعد العنصر لتغيير كميته أو تعديله.
            </p>
          </div>
          {filteredArchived.length > 0 ? (
            renderItems(filteredArchived)
          ) : (
            <p className="rounded-2xl border border-dashed border-border px-6 py-10 text-center text-sm text-muted-foreground">
              {archivedItems.length > 0
                ? "لا يوجد عنصر مؤرشف يطابق البحث أو التصفية."
                : "لا توجد عناصر مؤرشفة."}
            </p>
          )}
        </section>
      )}

      {dialog?.type === "create" && (
        <InventoryItemDialog item={null} onClose={closeDialog} />
      )}
      {dialog?.type === "edit" && (
        <InventoryItemDialog item={dialog.item} onClose={closeDialog} />
      )}
      {dialog?.type === "move" && (
        <InventoryMovementDialog
          item={dialog.item}
          kind={dialog.kind}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === "history" && (
        <InventoryHistoryDialog item={dialog.item} onClose={closeDialog} />
      )}

      <ConfirmDeleteModal
        open={confirming !== null}
        title={confirming?.type === "delete" ? "حذف نهائي" : "أرشفة العنصر"}
        description={
          confirming?.type === "delete"
            ? `سيُحذف «${confirming.item.name}» مع صورته وسجل كميته، ولا يمكن التراجع عن ذلك.`
            : confirming
              ? `سيختفي «${confirming.item.name}» من المخزن ويبقى سجله محفوظاً. يمكنك استعادته من الأرشيف.`
              : ""
        }
        confirmLabel={confirming?.type === "delete" ? "حذف نهائي" : "أرشفة"}
        confirmVariant={
          confirming?.type === "delete" ? "destructive" : "default"
        }
        pending={pending}
        onCancel={() => {
          if (!pending) setConfirming(null);
        }}
        onConfirm={onConfirm}
      />
    </div>
  );
}
