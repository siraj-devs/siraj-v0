"use client";

import type { ClubSession } from "@/app/actions/sessions";
import {
  KebabMenu,
  type KebabMenuItem,
} from "@/components/dashboard/kebab-menu";
import { ListRowActions } from "@/components/dashboard/list-row-actions";
import { PublishBadge } from "@/components/dashboard/status-badge";
import { EmptyState } from "@/components/empty-state";
import { Rosette } from "@/components/islamic-motif";
import type { ViewLayout } from "@/components/layout-toggle";
import { Button } from "@/components/ui/button";
import { formatSessionDueDate } from "@/lib/session-date";
import { YoutubeLogoIcon } from "@phosphor-icons/react/dist/ssr";
import { Pencil, Plus, Trash2, Clapperboard } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { SessionPeopleSummary } from "./session-people";

function SessionThumb({
  session,
  className,
}: {
  session: ClubSession;
  className?: string;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-muted/12 ${className ?? "aspect-video"}`}
    >
      {session.thumbnail ? (
        <Image
          src={session.thumbnail}
          alt={session.title}
          fill
          sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <div className="flex size-full items-center justify-center bg-linear-to-b from-primary/5 to-primary/2 text-primary/35">
          <Rosette className="size-14" />
        </div>
      )}
    </div>
  );
}

function YoutubeLink({
  href,
  className,
}: {
  href: string;
  className?: string;
}) {
  // A button, not an anchor: it sits inside the card's link to the detail page.
  return (
    <button
      type="button"
      aria-label="فتح على يوتيوب"
      title="يوتيوب"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        window.open(href, "_blank", "noopener,noreferrer");
      }}
      className={
        className ??
        "inline-flex items-center justify-center text-[#FF0000] transition hover:scale-110"
      }
    >
      <YoutubeLogoIcon weight="fill" size={24} />
    </button>
  );
}

export function SessionList({
  sessions,
  allSessionsCount,
  layout,
  canManage,
  openMenuId,
  onToggleMenu,
  onCloseMenu,
  onEdit,
  onDelete,
  onCreate,
  onClearFilters,
}: {
  sessions: ClubSession[];
  allSessionsCount: number;
  layout: ViewLayout;
  canManage: boolean;
  openMenuId: string | null;
  onToggleMenu: (id: string) => void;
  onCloseMenu: () => void;
  onEdit: (session: ClubSession) => void;
  onDelete: (session: ClubSession) => void;
  onCreate: () => void;
  onClearFilters: () => void;
}) {
  if (sessions.length === 0) {
    return (
      <EmptyState
        size="page"
        icon={<Clapperboard />}
        title={allSessionsCount === 0 ? "لا أمسيات بعد" : "لا نتائج"}
        description={
          allSessionsCount === 0
            ? "أنشئ أول أمسية لتظهر هنا، وللأعضاء عند نشرها."
            : "لا توجد أمسية تطابق البحث أو التصفية."
        }
        action={
          allSessionsCount === 0 ? (
            canManage && (
              <Button size="sm" onClick={onCreate}>
                <Plus />
                أمسية جديدة
              </Button>
            )
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onClearFilters}
            >
              مسح الفلاتر
            </Button>
          )
        }
      />
    );
  }

  function itemsFor(session: ClubSession): KebabMenuItem[] {
    if (!canManage) return [];
    return [
      {
        key: "edit",
        label: "تعديل",
        icon: <Pencil className="size-3.5" />,
        onClick: () => onEdit(session),
      },
      {
        key: "delete",
        label: "حذف",
        icon: <Trash2 className="size-3.5" />,
        variant: "destructive",
        onClick: () => onDelete(session),
      },
    ];
  }

  if (layout === "list") {
    return (
      <ul className="space-y-3">
        {sessions.map((session) => (
          <li
            key={session.id}
            className={`relative flex flex-col gap-4 rounded-2xl border border-border/80 bg-background/70 p-4 shadow-[0_4px_24px_-16px_color-mix(in_oklch,var(--foreground)_8%,transparent)] transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
              openMenuId === session.id ? "z-50" : "z-0"
            } ${!session.is_published ? "opacity-75" : ""}`}
          >
            <Link
              href={`/dashboard/sessions/${session.id}`}
              className="flex min-w-0 flex-1 items-center gap-4"
            >
              <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-xl border border-border/70 bg-muted">
                {session.thumbnail ? (
                  <Image
                    src={session.thumbnail}
                    alt=""
                    fill
                    className="object-cover"
                    sizes="112px"
                  />
                ) : (
                  <div className="flex size-full items-center justify-center bg-linear-to-b from-primary/5 to-primary/2 text-primary/35">
                    <Rosette className="size-8" />
                  </div>
                )}
              </div>
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate font-kufam text-lg text-foreground">
                    {session.title}
                  </h3>
                  <PublishBadge
                    published={session.is_published}
                    size="sm"
                    iconOnly
                  />
                  {session.series && (
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">
                      {session.series.name}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <p className="text-sm text-muted-foreground">
                    {formatSessionDueDate(session.due_date)}
                  </p>
                  {session.record_link && (
                    <YoutubeLink href={session.record_link} />
                  )}
                </div>
                <SessionPeopleSummary
                  presenters={session.presenters}
                  participants={session.participants}
                  className="pt-1"
                />
              </div>
            </Link>

            {canManage && (
              <div className="relative shrink-0 self-end sm:self-center">
                <ListRowActions
                  items={itemsFor(session)}
                  open={openMenuId === session.id}
                  onToggle={() => onToggleMenu(session.id)}
                  onClose={onCloseMenu}
                  menuPlacement="up"
                  ariaLabel="خيارات الأمسية"
                />
              </div>
            )}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {sessions.map((session) => (
        <article
          key={session.id}
          className={`group relative flex flex-col rounded-3xl border border-border/80 bg-background/70 p-3 shadow-[0_4px_24px_-16px_color-mix(in_oklch,var(--foreground)_8%,transparent)] transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_18px_50px_-28px_color-mix(in_oklch,var(--primary)_28%,transparent)] ${
            openMenuId === session.id ? "z-50" : "z-0"
          } ${!session.is_published ? "opacity-75" : ""}`}
        >
          {canManage && (
            <div className="absolute top-5 left-5 z-20">
              <KebabMenu
                items={itemsFor(session)}
                open={openMenuId === session.id}
                onToggle={() => onToggleMenu(session.id)}
                onClose={onCloseMenu}
                placement="down"
                ariaLabel="خيارات الأمسية"
                buttonClassName="rounded-lg bg-background/80 p-1.5 text-muted-foreground backdrop-blur-sm transition hover:bg-background hover:text-foreground"
              />
            </div>
          )}

          <Link
            href={`/dashboard/sessions/${session.id}`}
            className="flex flex-1 flex-col"
          >
            <SessionThumb session={session} />

            <div className="relative flex flex-1 flex-col items-center px-2 pb-2 pt-4">
              <div className="mb-2 flex items-center justify-center gap-2">
                <h3 className="text-center font-kufam text-xl font-medium text-foreground">
                  {session.title}
                </h3>
                <PublishBadge
                  published={session.is_published}
                  size="sm"
                  iconOnly
                />
              </div>
              {session.series && (
                <span className="mb-2 rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground ring-1 ring-inset ring-border/70">
                  {session.series.name}
                </span>
              )}
              <p className="text-center text-sm text-muted-foreground">
                {formatSessionDueDate(session.due_date)}
              </p>
              <SessionPeopleSummary
                presenters={session.presenters}
                participants={session.participants}
                className="mt-3 justify-center"
              />
              {session.record_link && (
                <div className="mt-auto flex justify-center pt-3">
                  <YoutubeLink href={session.record_link} />
                </div>
              )}
            </div>
          </Link>
        </article>
      ))}
    </div>
  );
}
