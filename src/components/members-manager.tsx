"use client";

import {
  createMember,
  deleteMember,
  setMemberPhoneVerified,
  updateMember,
  type DcConnectionOption,
  type FtConnectionOption,
  type GoogleConnectionOption,
  type MemberProfile,
} from "@/app/actions/members";
import { ConfirmDeleteModal } from "@/components/confirm-delete-modal";
import { InitialsAvatar } from "@/components/courses/initials-avatar";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { KebabMenu, type KebabMenuItem } from "@/components/dashboard/kebab-menu";
import { ListRowActions } from "@/components/dashboard/list-row-actions";
import { SearchFilterBar, matchesSelection } from "@/components/dashboard/search-filter-bar";
import { EmptyState } from "@/components/empty-state";
import type { ViewLayout } from "@/components/layout-toggle";
import {
  DiscordIcon,
  FortyTwoIcon,
  GoogleIcon,
} from "@/components/member-brand-icons";
import {
  MemberFormDialog,
  emptyMemberForm as emptyForm,
  type MemberFormState,
} from "@/components/member-form-dialog";
import {
  MEMBER_ROLE_ICONS,
  MEMBER_ROLE_TONES,
  MemberRoleBadge,
} from "@/components/member-role-badge";
import { PhoneStatusBadge } from "@/components/phone-status-badge";
import { Button } from "@/components/ui/button";
import {
  MEMBER_ROLE_LABELS,
  MEMBER_ROLE_ORDER,
  isRoleVisibleTo,
  type MemberRole,
} from "@/lib/member-role";
import {
  MEMBER_GENDER_LABELS,
  isMemberGender,
  type MemberGender,
} from "@/lib/profile-fields";
import {
  GRANTABLE_DASHBOARD_PAGES,
  type DashboardPagePath,
} from "@/lib/page-permissions";
import {
  CalendarDays,
  Clapperboard,
  ClipboardList,
  FileText,
  GraduationCap,
  Handshake,
  Link2,
  Gamepad2,
  ListChecks,
  Mars,
  Network,
  Package,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  ShieldX,
  SquareCheckBig,
  Trash2,
  Users,
  UsersRound,
  Venus,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { RemoteAvatar } from "@/components/remote-avatar";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

const PAGE_ICONS: Record<DashboardPagePath, LucideIcon> = {
  "/dashboard/members": Users,
  "/dashboard/teams": UsersRound,
  "/dashboard/tasks": SquareCheckBig,
  "/dashboard/calendar": CalendarDays,
  "/dashboard/finance": Wallet,
  "/dashboard/storage": Package,
  "/dashboard/meetings": Handshake,
  "/dashboard/submissions": ClipboardList,
  "/dashboard/connections": Link2,
  "/dashboard/content": FileText,
  "/dashboard/courses": GraduationCap,
  "/dashboard/sessions": Clapperboard,
  "/dashboard/network": Network,
  "/dashboard/lists": ListChecks,
  "/dashboard/games": Gamepad2,
};

type RoleFilter = MemberRole;

export function MembersManager({
  members,
  ftConnections,
  dcConnections,
  googleConnections,
  canManage,
  viewerRole,
  currentMemberId,
}: {
  members: MemberProfile[];
  ftConnections: FtConnectionOption[];
  dcConnections: DcConnectionOption[];
  googleConnections: GoogleConnectionOption[];
  canManage: boolean;
  viewerRole: MemberRole | null;
  currentMemberId: number | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [modal, setModal] = useState<"create" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<MemberFormState>(emptyForm);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter[]>([]);
  const [genderFilter, setGenderFilter] = useState<MemberGender[]>([]);
  const [layout, setLayout] = useState<ViewLayout>("grid");
  const [deleting, setDeleting] = useState<MemberProfile | null>(null);
  const [verifying, setVerifying] = useState<MemberProfile | null>(null);

  const counts = useMemo(() => {
    return members.reduce(
      (acc, m) => {
        acc.all += 1;
        acc[m.role] += 1;
        if (m.gender) acc[m.gender] += 1;
        return acc;
      },
      {
        all: 0,
        owner: 0,
        admin: 0,
        participant: 0,
        veteran: 0,
        newcomer: 0,
        male: 0,
        female: 0,
      },
    );
  }, [members]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => {
      if (!matchesSelection(roleFilter, m.role)) return false;
      if (
        viewerRole === "owner" &&
        !matchesSelection(genderFilter, m.gender ?? "")
      ) {
        return false;
      }
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.first_name.toLowerCase().includes(q) ||
        m.last_name.toLowerCase().includes(q) ||
        (m.phone?.includes(q) ?? false) ||
        (m.login?.toLowerCase().includes(q) ?? false) ||
        (m.dc_username?.toLowerCase().includes(q) ?? false) ||
        (m.google_email?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [members, query, roleFilter, genderFilter, viewerRole]);

  const editingMember = members.find((m) => m.id === editingId) ?? null;

  const ftOptions =
    modal === "edit" && editingMember?.ft_connection
      ? [
          ...ftConnections.filter((c) => c.id !== editingMember.ft_connection),
          ...(editingMember.login
            ? [
                {
                  id: editingMember.ft_connection,
                  login: editingMember.login,
                  name: editingMember.name,
                  avatar: editingMember.avatar,
                } satisfies FtConnectionOption,
              ]
            : []),
        ].sort((a, b) => a.login.localeCompare(b.login))
      : ftConnections;

  const dcOptions =
    modal === "edit" && editingMember?.dc_connection
      ? [
          ...dcConnections.filter((c) => c.id !== editingMember.dc_connection),
          ...(editingMember.dc_username
            ? [
                {
                  id: editingMember.dc_connection,
                  username: editingMember.dc_username,
                  email: null,
                  avatar: editingMember.dc_avatar,
                } satisfies DcConnectionOption,
              ]
            : []),
        ].sort((a, b) => a.username.localeCompare(b.username))
      : dcConnections;

  const googleOptions =
    modal === "edit" && editingMember?.google_connection
      ? [
          ...googleConnections.filter(
            (c) => c.id !== editingMember.google_connection,
          ),
          ...(editingMember.google_connection
            ? [
                {
                  id: editingMember.google_connection,
                  email: editingMember.google_email,
                  name: editingMember.name,
                  avatar: editingMember.google_avatar,
                } satisfies GoogleConnectionOption,
              ]
            : []),
        ].sort((a, b) =>
          (a.email ?? a.id).localeCompare(b.email ?? b.id),
        )
      : googleConnections;

  function openCreate() {
    if (!canManage) return;
    setForm(emptyForm);
    setEditingId(null);
    setModal("create");
    setOpenMenuId(null);
  }

  function openEdit(member: MemberProfile) {
    if (!canManage) return;
    setForm({
      first_name: member.first_name || member.name.split(/\s+/)[0] || "",
      last_name:
        member.last_name ||
        member.name.trim().split(/\s+/).slice(1).join(" ") ||
        "",
      phone: member.phone ?? "",
      gender: member.gender ?? "",
      role: member.role,
      ft_connection: member.ft_connection ? String(member.ft_connection) : "",
      dc_connection: member.dc_connection ?? "",
      google_connection: member.google_connection ?? "",
      page_permissions: member.page_permissions ?? [],
    });
    setEditingId(member.id);
    setModal("edit");
    setOpenMenuId(null);
  }

  function closeModal() {
    setModal(null);
    setEditingId(null);
    setForm(emptyForm);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canManage) return;

    if (!isMemberGender(form.gender)) {
      toast.error("اختر الجنس");
      return;
    }

    const payload = {
      first_name: form.first_name,
      last_name: form.last_name,
      phone: form.phone.trim() || null,
      gender: form.gender,
      role: form.role,
      ft_connection: form.ft_connection ? Number(form.ft_connection) : null,
      dc_connection: form.dc_connection || null,
      google_connection: form.google_connection || null,
      page_permissions: form.page_permissions,
    };

    startTransition(async () => {
      const result =
        modal === "edit" && editingId
          ? await updateMember({ id: editingId, ...payload })
          : await createMember(payload);

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(modal === "edit" ? "تم تحديث العضو" : "تم إضافة العضو");
      closeModal();
      router.refresh();
    });
  }

  function onConfirmVerify() {
    if (!canManage || !verifying) return;
    const verified = !verifying.phone_verified_at;
    startTransition(async () => {
      const result = await setMemberPhoneVerified(verifying.id, verified);
      setVerifying(null);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(verified ? "تم توثيق الرقم" : "تم إلغاء التوثيق");
      router.refresh();
    });
  }

  function onConfirmDelete() {
    if (!canManage || !deleting) return;
    startTransition(async () => {
      const result = await deleteMember(deleting.id);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("تم حذف العضو");
      setDeleting(null);
      router.refresh();
    });
  }

  const visibleRoles = MEMBER_ROLE_ORDER.filter((role) =>
    isRoleVisibleTo(viewerRole, role),
  );
  const statsColsClass =
    visibleRoles.length >= 5
      ? "lg:grid-cols-6"
      : visibleRoles.length === 4
        ? "lg:grid-cols-5"
        : "lg:grid-cols-4";
  const isOwnerViewer = viewerRole === "owner";
  /** Non-owner editors can't change an owner/admin's role (the server keeps it). */
  const roleLocked =
    !isOwnerViewer &&
    modal === "edit" &&
    (editingMember?.role === "owner" || editingMember?.role === "admin");

  const roleOptions = visibleRoles.map((role) => {
    const Icon = MEMBER_ROLE_ICONS[role];
    return {
      key: role,
      label: MEMBER_ROLE_LABELS[role],
      tone: MEMBER_ROLE_TONES[role],
      icon: <Icon />,
    };
  });

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 pb-16 md:gap-10">
      <DashboardHeader
        eyebrow="إدارة الفريق"
        title="الأعضاء"
        description="عرض أعضاء نادي سراج، أدوارهم، وربط حسابات 42 و ديسكورد."
        action={
          canManage && (
            <Button onClick={openCreate} className="gap-2">
              <Plus className="size-4" />
              عضو جديد
            </Button>
          )
        }
        stats={[
          {
            key: "all",
            label: "الإجمالي",
            value: counts.all,
            icon: <Users />,
          },
          ...visibleRoles.map((role) => {
            const Icon = MEMBER_ROLE_ICONS[role];
            return {
              key: role,
              label: MEMBER_ROLE_LABELS[role],
              value: counts[role],
              icon: <Icon />,
            };
          }),
          // Everyone else only sees members of their own gender.
          ...(isOwnerViewer
            ? [
                {
                  key: "male",
                  label: "الذكور",
                  value: counts.male,
                  icon: <Mars />,
                },
                {
                  key: "female",
                  label: "الإناث",
                  value: counts.female,
                  icon: <Venus />,
                },
              ]
            : []),
        ]}
        statsClassName={
          isOwnerViewer
            ? "grid-cols-2 sm:grid-cols-4"
            : `grid-cols-2 sm:grid-cols-3 ${statsColsClass}`
        }
      />

      <SearchFilterBar
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder="ابحث بالاسم أو 42 أو ديسكورد…"
        menuTitle="تصفية الأعضاء"
        onReset={() => {
          setRoleFilter([]);
          setGenderFilter([]);
        }}
        layout={layout}
        onLayoutChange={setLayout}
        groups={[
          {
            title: "الدور",
            selected: roleFilter,
            onChange: (next) => setRoleFilter(next as RoleFilter[]),
            options: roleOptions,
          },
          ...(isOwnerViewer
            ? [
                {
                  title: "الجنس",
                  selected: genderFilter,
                  onChange: (next: string[]) =>
                    setGenderFilter(next as MemberGender[]),
                  options: [
                    {
                      key: "male",
                      label: MEMBER_GENDER_LABELS.male,
                      tone: "sky" as const,
                      icon: <Mars />,
                    },
                    {
                      key: "female",
                      label: MEMBER_GENDER_LABELS.female,
                      tone: "rose" as const,
                      icon: <Venus />,
                    },
                  ],
                },
              ]
            : []),
        ]}
      />

      {filtered.length > 0 ? (
        <div
          className={
            layout === "grid"
              ? "grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7 xl:grid-cols-4"
              : "space-y-3"
          }
        >
          {filtered.map((member) => {
            const isGrid = layout === "grid";
            const menuItems: KebabMenuItem[] = [
              {
                key: "edit",
                label: "تعديل",
                icon: <Pencil className="size-3.5" />,
                onClick: () => openEdit(member),
              },
              ...(member.phone
                ? [
                    {
                      key: "verify-phone",
                      label: member.phone_verified_at
                        ? "إلغاء توثيق الرقم"
                        : "توثيق الرقم",
                      icon: member.phone_verified_at ? (
                        <ShieldX className="size-3.5" />
                      ) : (
                        <ShieldCheck className="size-3.5" />
                      ),
                      onClick: () => {
                        setOpenMenuId(null);
                        setVerifying(member);
                      },
                    },
                  ]
                : []),
              {
                key: "delete",
                label: "حذف",
                icon: <Trash2 className="size-3.5" />,
                variant: "destructive",
                disabled: member.id === currentMemberId || pending,
                onClick: () => setDeleting(member),
              },
            ];
            const grants = GRANTABLE_DASHBOARD_PAGES.flatMap((page) => {
              const grant = member.page_permissions.find(
                (item) => item.path === page.path,
              );
              return grant ? [{ page, grant }] : [];
            });
            const connections = (
              <div
                className={`flex text-xs text-muted-foreground ${
                  isGrid
                    ? "flex-col items-center gap-1.5"
                    : "flex-wrap items-center gap-x-3 gap-y-1.5"
                }`}
              >
                {member.login && (
                  <a
                    href={`https://profile.intra.42.fr/users/${member.login}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative z-10 inline-flex items-center gap-1.5 transition hover:text-foreground"
                  >
                    <FortyTwoIcon className="size-3.5 shrink-0" />
                    <bdi>{member.login}</bdi>
                  </a>
                )}
                {member.dc_username && (
                  <span className="inline-flex items-center gap-1.5">
                    <DiscordIcon className="size-3.5 shrink-0" />
                    <bdi>{member.dc_username}</bdi>
                  </span>
                )}
                {member.google_email && (
                  <span className="inline-flex max-w-full items-center gap-1.5">
                    <GoogleIcon className="size-3.5 shrink-0" />
                    <bdi className="truncate">{member.google_email}</bdi>
                  </span>
                )}
                {member.phone && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="size-3.5 shrink-0" />
                    <bdi>{member.phone}</bdi>
                    <PhoneStatusBadge
                      verified={Boolean(member.phone_verified_at)}
                    />
                  </span>
                )}
              </div>
            );
            const permissions = canManage && grants.length > 0 && (
              <div
                className={`flex flex-wrap gap-1.5 ${
                  isGrid ? "justify-center" : ""
                }`}
              >
                {grants.map(({ page, grant }) => {
                  const Icon = PAGE_ICONS[page.path];
                  return (
                    <span
                      key={page.path}
                      title={`${page.label} (${grant.access === "edit" ? "تعديل" : "مشاهدة"})`}
                      className={`inline-flex size-6 items-center justify-center rounded-lg ring-1 ring-inset ${
                        grant.access === "edit"
                          ? "bg-primary/12 text-foreground ring-primary/25"
                          : "bg-muted text-muted-foreground ring-border"
                      }`}
                    >
                      <Icon className="size-3" />
                    </span>
                  );
                })}
              </div>
            );
            const avatar = (
              <RemoteAvatar
                src={member.avatar}
                alt=""
                className={`shrink-0 rounded-2xl object-cover ${
                  isGrid ? "size-20" : "size-14"
                }`}
                fallback={
                  <InitialsAvatar
                    name={member.name}
                    className={isGrid ? "size-20 text-xl" : "size-14 text-base"}
                  />
                }
              />
            );

            return (
              <article
                key={member.id}
                className={`relative border border-border/70 bg-background/80 shadow-[0_4px_24px_-16px_color-mix(in_oklch,var(--foreground)_10%,transparent)] transition-all duration-300 hover:border-primary/35 hover:shadow-[0_22px_60px_-30px_color-mix(in_oklch,var(--primary)_35%,transparent)] motion-safe:hover:-translate-y-1 ${
                  isGrid
                    ? "flex flex-col items-center rounded-3xl px-5 pt-8 pb-6"
                    : "flex items-start gap-3 rounded-2xl p-4 sm:items-center sm:gap-4 sm:px-5"
                }`}
              >
                {avatar}
                <div
                  className={`min-w-0 ${
                    isGrid
                      ? "mt-4 flex w-full flex-col items-center gap-3"
                      : "flex-1 space-y-2"
                  }`}
                >
                  <h3
                    className={`flex max-w-full min-w-0 items-center gap-2 font-kufam font-medium text-foreground ${
                      isGrid ? "text-xl" : "text-lg"
                    }`}
                  >
                    {/* Covers the whole card; the 42 link and the actions sit above it. */}
                    <Link
                      href={`/dashboard/members/${member.id}`}
                      className={`truncate outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring ${
                        isGrid ? "after:rounded-3xl" : "after:rounded-2xl"
                      }`}
                    >
                      {member.name}
                    </Link>
                    <span className="shrink-0">
                      <MemberRoleBadge role={member.role} size="sm" iconOnly />
                    </span>
                  </h3>
                  {connections}
                  {permissions}
                </div>

                {canManage && (
                  <div
                    className={
                      isGrid
                        ? "absolute end-3 top-3 z-20"
                        : "relative z-10 shrink-0"
                    }
                  >
                    {isGrid ? (
                      <KebabMenu
                        items={menuItems}
                        open={openMenuId === member.id}
                        onToggle={() =>
                          setOpenMenuId(
                            openMenuId === member.id ? null : member.id,
                          )
                        }
                        onClose={() => setOpenMenuId(null)}
                        placement="down"
                        ariaLabel="خيارات العضو"
                        buttonClassName="rounded-lg bg-background/80 p-1.5 text-muted-foreground backdrop-blur-sm transition hover:bg-background hover:text-foreground"
                      />
                    ) : (
                      <ListRowActions
                        items={menuItems}
                        open={openMenuId === member.id}
                        onToggle={() =>
                          setOpenMenuId(
                            openMenuId === member.id ? null : member.id,
                          )
                        }
                        onClose={() => setOpenMenuId(null)}
                        menuPlacement="down"
                        ariaLabel="خيارات العضو"
                      />
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState
          size="page"
          icon={<Users />}
          title={members.length === 0 ? "لا أعضاء بعد" : "لا نتائج"}
          description={
            members.length === 0
              ? "يظهر أعضاء النادي هنا فور إضافتهم."
              : "لا يوجد عضو يطابق البحث أو التصفية."
          }
          action={
            members.length === 0 ? (
              canManage && (
                <Button size="sm" onClick={openCreate}>
                  <Plus />
                  عضو جديد
                </Button>
              )
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setQuery("");
                  setRoleFilter([]);
                  setGenderFilter([]);
                }}
              >
                مسح الفلاتر
              </Button>
            )
          }
        />
      )}

      {modal && (
        <MemberFormDialog
          mode={modal}
          form={form}
          setForm={setForm}
          onClose={closeModal}
          onSubmit={onSubmit}
          pending={pending}
          ftOptions={ftOptions}
          dcOptions={dcOptions}
          googleOptions={googleOptions}
          visibleRoles={visibleRoles}
          canAssignPrivileged={isOwnerViewer}
          roleLocked={roleLocked}
          showPermissions={canManage && isOwnerViewer}
          pageIcons={PAGE_ICONS}
        />
      )}

      <ConfirmDeleteModal
        open={Boolean(verifying)}
        title={
          verifying?.phone_verified_at ? "إلغاء توثيق الرقم" : "توثيق الرقم يدوياً"
        }
        description={
          verifying
            ? verifying.phone_verified_at
              ? `سيحتاج ${verifying.name} إلى توثيق رقمه من جديد قبل الالتحاق بدورة.`
              : `هل تأكدت أن الرقم \u2066${verifying.phone}\u2069 يخص ${verifying.name}؟ سيُسجَّل اسمك مع التوثيق.`
            : ""
        }
        confirmLabel={verifying?.phone_verified_at ? "إلغاء التوثيق" : "توثيق"}
        cancelLabel="تراجع"
        confirmVariant={verifying?.phone_verified_at ? "destructive" : "default"}
        pending={pending}
        onCancel={() => setVerifying(null)}
        onConfirm={onConfirmVerify}
      />

      <ConfirmDeleteModal
        open={Boolean(deleting)}
        title="حذف العضو"
        description={
          deleting ? `هل تريد حذف «${deleting.name}» من النادي؟` : ""
        }
        pending={pending}
        onCancel={() => {
          if (!pending) setDeleting(null);
        }}
        onConfirm={onConfirmDelete}
      />
    </div>
  );
}
