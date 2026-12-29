"use client";

import { logout } from "@/app/actions";
import { RemoteAvatar } from "@/components/remote-avatar";
import { canManageGames, GAMES_PATH } from "@/lib/games-access";
import { MEMBER_ROLE_LABELS, type MemberRole } from "@/lib/member-role";
import type { PageGrant } from "@/lib/page-permissions";
import {
  CalendarDays,
  Clapperboard,
  ClipboardList,
  FileText,
  Gamepad2,
  GraduationCap,
  Handshake,
  Link2,
  ListChecks,
  ListTodo,
  LogOut,
  type LucideIcon,
  Network,
  Package,
  SquareCheckBig,
  UserRound,
  Users,
  UsersRound,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

const DASHBOARD_LINKS: {
  href: string;
  label: string;
  icon: LucideIcon;
  viewerDefault?: boolean;
  /** Overrides the default owner / viewer / page-grant visibility rule. */
  canSee?: (role: MemberRole | null, permissions: PageGrant[]) => boolean;
}[] = [
  {
    href: "/dashboard/members",
    label: "الأعضاء",
    icon: Users,
    viewerDefault: true,
  },
  {
    href: "/dashboard/teams",
    label: "الفرق",
    icon: UsersRound,
    viewerDefault: true,
  },
  {
    href: "/dashboard/tasks",
    label: "المهام",
    icon: SquareCheckBig,
    viewerDefault: true,
  },
  {
    href: "/dashboard/calendar",
    label: "الجدول",
    icon: CalendarDays,
    viewerDefault: true,
  },
  {
    href: "/dashboard/finance",
    label: "المالية",
    icon: Wallet,
    viewerDefault: true,
  },
  {
    href: "/dashboard/storage",
    label: "المخزن",
    icon: Package,
    viewerDefault: true,
  },
  {
    href: "/dashboard/meetings",
    label: "اللقاءات",
    icon: Handshake,
    viewerDefault: true,
  },
  { href: "/dashboard/submissions", label: "التقديمات", icon: ClipboardList },
  { href: "/dashboard/connections", label: "الاتصالات", icon: Link2 },
  { href: "/dashboard/content", label: "المحتوى", icon: FileText },
  { href: "/dashboard/courses", label: "الدورات", icon: GraduationCap },
  {
    href: "/dashboard/sessions",
    label: "الأمسيات",
    icon: Clapperboard,
    viewerDefault: true,
  },
  { href: "/dashboard/network", label: "الشبكة", icon: Network },
  { href: "/dashboard/lists", label: "اللوائح", icon: ListChecks },
  {
    href: GAMES_PATH,
    label: "الألعاب",
    icon: Gamepad2,
    canSee: (role, permissions) =>
      canManageGames({ role }, permissions, "games.view"),
  },
];

export function UserMenu({
  user,
  open,
  onOpenChange,
}: {
  user:
    | (SessionData["user"] & {
        isAdmin: boolean;
        role: MemberRole | null;
        pagePermissions: PageGrant[];
      })
    | null;
  /** Controlled open state (used by the site header to avoid overlapping menus). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isOpen = open ?? uncontrolledOpen;
  const setIsOpen = onOpenChange ?? setUncontrolledOpen;
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setIsOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, setIsOpen]);

  const avatarSrc = user?.image || null;
  const isOwner = user?.role === "owner";
  const hasViewerRole =
    user?.role === "owner" ||
    user?.role === "admin" ||
    user?.role === "participant";
  const permissions = user?.pagePermissions ?? [];

  const dashboardLinks = useMemo(() => {
    return DASHBOARD_LINKS.filter((link) => {
      if (link.canSee) return link.canSee(user?.role ?? null, permissions);
      if (isOwner) return true;
      if (link.viewerDefault && hasViewerRole) return true;
      return permissions.some((grant) => grant.path === link.href);
    });
  }, [isOwner, hasViewerRole, permissions, user?.role]);

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex size-10 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-border transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
        aria-label="قائمة المستخدم"
        title="قائمة المستخدم"
        aria-controls="user-menu"
        aria-expanded={isOpen}
      >
        <RemoteAvatar
          src={avatarSrc}
          alt=""
          className="size-full object-cover"
          fallback={
            <span className="flex size-full items-center justify-center bg-muted text-sm font-medium text-muted-foreground">
              {(user?.name ?? user?.login ?? "?").charAt(0)}
            </span>
          }
        />
      </button>

      {isOpen && (
        <>
          <div
            aria-hidden
            className="fixed inset-0 z-30 h-screen cursor-default"
            onClick={() => setIsOpen(false)}
          />
          <div
            id="user-menu"
            className="absolute end-0 z-40 mt-2 flex max-h-[calc(100dvh-5.5rem)] w-56 flex-col overflow-y-auto rounded-2xl border border-border/70 bg-background shadow-lg motion-safe:animate-[fade-up_0.18s_ease-out]"
          >
            <div className="shrink-0 border-b border-border/70 px-4 py-3">
              <p className="truncate text-sm font-medium text-foreground">
                {user?.name ?? user?.login}
              </p>
              {user?.role && (
                <p className="mt-1 text-xs text-gold-800">
                  {MEMBER_ROLE_LABELS[user.role]}
                </p>
              )}
            </div>
            {dashboardLinks.length > 0 && (
              // Only these links scroll; the name above and the personal links
              // below stay in view. On a very short screen the whole menu scrolls.
              <nav
                aria-label="أقسام لوحة التحكم"
                className="scrollbar-soft shrink-0 overscroll-contain border-b border-border/70 [@media(min-height:28rem)]:min-h-0 [@media(min-height:28rem)]:shrink [@media(min-height:28rem)]:overflow-y-auto"
              >
                {dashboardLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors hover:bg-muted"
                    onClick={() => setIsOpen(false)}
                  >
                    <link.icon className="size-4 shrink-0 text-muted-foreground" />
                    {link.label}
                  </Link>
                ))}
              </nav>
            )}
            <div className="shrink-0">
              <Link
                href="/portal/learning"
                className="flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors hover:bg-muted"
                onClick={() => setIsOpen(false)}
              >
                <GraduationCap className="size-4 shrink-0 text-muted-foreground" />
                تعلّمي
              </Link>
              <Link
                href="/portal/tasks"
                className="flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors hover:bg-muted"
                onClick={() => setIsOpen(false)}
              >
                <ListTodo className="size-4 shrink-0 text-muted-foreground" />
                مهامي
              </Link>
              <Link
                href="/profile"
                className="flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors hover:bg-muted"
                onClick={() => setIsOpen(false)}
              >
                <UserRound className="size-4 shrink-0 text-muted-foreground" />
                الملف الشخصي
              </Link>
              <button
                type="button"
                onClick={() => logout()}
                className="flex w-full cursor-pointer items-center gap-2.5 border-t border-border/70 px-4 py-2.5 text-start text-sm text-destructive transition-colors hover:bg-destructive/10"
              >
                <LogOut className="size-4 shrink-0" />
                تسجيل الخروج
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
