import { canManageGames, type GamesPermission } from "@/lib/games-access";
import { getMemberPagePermissions } from "@/lib/member-permissions";
import {
  canAccessDashboard,
  canManageMembers,
  getMemberForSession,
  VIEWER_DASHBOARD_PATHS,
  type AppMember,
} from "@/lib/members";
import {
  hasPageEdit,
  hasPagePermission,
  type DashboardPagePath,
  type PageGrant,
} from "@/lib/page-permissions";
import { getSession } from "@/lib/session";

/**
 * Shared server-action guards. Throws a generic Arabic "unauthorized" error
 * (never leaks *why*) so callers can catch it uniformly and surface a
 * `{ success: false, error }` result.
 */

export type DashboardGuardContext = {
  session: SessionData;
  member: AppMember | null;
};

export type OwnerGuardContext = {
  session: SessionData;
  member: AppMember;
};

async function requireSessionMember(): Promise<OwnerGuardContext> {
  const session = await getSession();
  if (!session) throw new Error("غير مصرح");

  const member = await getMemberForSession(session);
  if (!member) throw new Error("غير مصرح");

  return { session, member };
}

/** Any role allowed to view the dashboard (owner, admin, participant). */
export async function requireDashboardMember(): Promise<DashboardGuardContext> {
  const ctx = await requireSessionMember();
  if (!canAccessDashboard(ctx.member.role)) throw new Error("غير مصرح");
  return ctx;
}

/** Owner-only actions (create/update/delete/manage). */
export async function requireOwner(): Promise<OwnerGuardContext> {
  const ctx = await requireDashboardMember();
  if (!canManageMembers(ctx.member?.role)) throw new Error("غير مصرح");
  return { session: ctx.session, member: ctx.member as AppMember };
}

/**
 * Owner, or a member explicitly granted this dashboard page.
 * Does not require a dashboard role, so veterans/newcomers can be included.
 */
export async function requirePageAccess(
  path: DashboardPagePath,
): Promise<OwnerGuardContext> {
  const ctx = await requireSessionMember();
  if (canManageMembers(ctx.member.role)) return ctx;

  // Admin / participant keep built-in view access to the classic member pages.
  if (
    canAccessDashboard(ctx.member.role) &&
    VIEWER_DASHBOARD_PATHS.some(
      (allowed) => path === allowed || path.startsWith(`${allowed}/`),
    )
  ) {
    return ctx;
  }

  const permissions = await getMemberPagePermissions(ctx.member.id);
  if (!hasPagePermission(permissions, path)) throw new Error("غير مصرح");
  return ctx;
}

/** Game templates: see `canManageGames` for the rule. */
export async function requireGamesPermission(
  permission: GamesPermission,
): Promise<OwnerGuardContext & { permissions: PageGrant[] }> {
  const ctx = await requireSessionMember();
  const permissions = await getMemberPagePermissions(ctx.member.id);
  if (!canManageGames(ctx.member, permissions, permission)) {
    throw new Error("غير مصرح");
  }
  return { ...ctx, permissions };
}

/** Owner, or a member granted edit (not view-only) on this page. */
export async function requirePageEdit(
  path: DashboardPagePath,
): Promise<OwnerGuardContext> {
  const ctx = await requireSessionMember();
  if (canManageMembers(ctx.member.role)) return ctx;

  const permissions = await getMemberPagePermissions(ctx.member.id);
  if (!hasPageEdit(permissions, path)) throw new Error("غير مصرح");
  return ctx;
}
