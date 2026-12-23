"use client";

import {
  KebabMenu,
  type KebabMenuItem,
} from "@/components/dashboard/kebab-menu";
import { ListRowActions } from "@/components/dashboard/list-row-actions";
import { StatusBadge } from "@/components/dashboard/status-badge";
import type { ViewLayout } from "@/components/layout-toggle";
import { Button } from "@/components/ui/button";
import {
  stockStatus,
  type InventoryItem,
  type MovementKind,
} from "@/lib/inventory";
import { cn } from "@/lib/utils";
import { Minus, Package, PackageX, Plus } from "lucide-react";
import Image from "next/image";

function ItemImage({
  url,
  sizes,
  className,
  iconClassName,
}: {
  url: string | null;
  sizes: string;
  className?: string;
  iconClassName?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-linear-to-b from-primary/8 to-primary/3",
        className,
      )}
    >
      {url ? (
        // The name is printed next to it, so the picture stays decorative.
        <Image src={url} alt="" fill sizes={sizes} className="object-cover" />
      ) : (
        <Package className={cn("text-primary/35", iconClassName)} aria-hidden />
      )}
    </div>
  );
}

function Quantity({ value, className }: { value: number; className?: string }) {
  return (
    <p className={cn("flex items-baseline gap-1.5", className)}>
      <span className="text-xs text-muted-foreground">الكمية</span>
      <span
        className={cn(
          "font-kufam text-2xl font-semibold tabular-nums",
          value > 0 ? "text-foreground" : "text-rose-700",
        )}
      >
        {value}
      </span>
    </p>
  );
}

function OutBadge() {
  return (
    <StatusBadge
      tone="rose"
      icon={<PackageX className="size-3" />}
      label="نفد"
      size="sm"
    />
  );
}

/** One storage item, as a grid card or a list row. Must sit inside a `<ul>`. */
export function InventoryItemCard({
  item,
  layout,
  onMove,
  actions,
  menuOpen,
  onMenuToggle,
  onMenuClose,
}: {
  item: InventoryItem;
  layout: ViewLayout;
  /** Omit when the quantity can't be changed (view access, archived item). */
  onMove?: (kind: MovementKind) => void;
  actions: KebabMenuItem[];
  menuOpen: boolean;
  onMenuToggle: () => void;
  onMenuClose: () => void;
}) {
  const isOut = stockStatus(item.quantity) === "out";

  // List rows are compact: their buttons drop the text and keep the label.
  const iconOnly = layout === "list";

  const moveButtons = onMove && (
    <>
      <Button
        type="button"
        size={iconOnly ? "icon" : "sm"}
        variant="outline"
        className={iconOnly ? undefined : "flex-1"}
        aria-label={`إضافة كمية إلى ${item.name}`}
        title="إضافة كمية"
        onClick={() => onMove("add")}
      >
        <Plus />
        {!iconOnly && "إضافة"}
      </Button>
      <Button
        type="button"
        size={iconOnly ? "icon" : "sm"}
        variant="outline"
        className={iconOnly ? undefined : "flex-1"}
        aria-label={`سحب كمية من ${item.name}`}
        title="سحب كمية"
        disabled={isOut}
        onClick={() => onMove("remove")}
      >
        <Minus />
        {!iconOnly && "سحب"}
      </Button>
    </>
  );

  if (layout === "list") {
    return (
      <li className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-background/80 p-3 transition-colors hover:border-primary/35 sm:flex-row sm:items-center sm:gap-4">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <ItemImage
            url={item.image_url}
            sizes="56px"
            className="size-14 rounded-xl"
            iconClassName="size-6"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-kufam text-base font-medium break-words text-foreground">
                {item.name}
              </h2>
              {isOut && <OutBadge />}
            </div>
            {item.description && (
              <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">
                {item.description}
              </p>
            )}
          </div>
          <Quantity value={item.quantity} className="shrink-0" />
        </div>
        <div className="flex items-center justify-end gap-2">
          {moveButtons}
          <ListRowActions
            items={actions}
            open={menuOpen}
            onToggle={onMenuToggle}
            onClose={onMenuClose}
            ariaLabel={`خيارات ${item.name}`}
          />
        </div>
      </li>
    );
  }

  return (
    <li className="flex flex-col rounded-3xl border border-border/70 bg-background/80 p-3 shadow-[0_4px_24px_-16px_color-mix(in_oklch,var(--foreground)_10%,transparent)] transition-colors hover:border-primary/35">
      <div className="relative">
        <ItemImage
          url={item.image_url}
          sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
          className="aspect-video w-full"
          iconClassName="size-12"
        />
        {isOut && (
          <div className="absolute end-3 top-3">
            <OutBadge />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col px-2 pt-4 pb-1">
        <div className="flex items-start justify-between gap-2">
          <h2 className="min-w-0 font-kufam text-xl leading-8 font-medium break-words text-foreground">
            {item.name}
          </h2>
          <KebabMenu
            items={actions}
            open={menuOpen}
            onToggle={onMenuToggle}
            onClose={onMenuClose}
            ariaLabel={`خيارات ${item.name}`}
          />
        </div>
        {item.description && (
          <p className="mt-1 line-clamp-2 text-sm leading-7 text-foreground/65">
            {item.description}
          </p>
        )}
        <Quantity value={item.quantity} className="mt-auto pt-4" />
        {moveButtons && <div className="mt-3 flex gap-2">{moveButtons}</div>}
      </div>
    </li>
  );
}
