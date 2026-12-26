import type { MemberProfile } from "@/app/actions/members";
import type { MemberSessionItem } from "@/app/actions/sessions";
import { InitialsAvatar } from "@/components/courses/initials-avatar";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { PublishBadge, StatusBadge } from "@/components/dashboard/status-badge";
import { EmptyState } from "@/components/empty-state";
import { Rosette } from "@/components/islamic-motif";
import {
  DiscordIcon,
  FortyTwoIcon,
  GoogleIcon,
} from "@/components/member-brand-icons";
import { MemberRoleBadge } from "@/components/member-role-badge";
import { PhoneStatusBadge } from "@/components/phone-status-badge";
import { RemoteAvatar } from "@/components/remote-avatar";
import { Badge } from "@/components/ui/badge";
import type { MemberLearningItem } from "@/lib/courses";
import { MEMBER_GENDER_LABELS } from "@/lib/profile-fields";
import { formatSessionDueDate } from "@/lib/session-date";
import {
  BookOpen,
  CheckCircle2,
  Clapperboard,
  Mail,
  Mars,
  Mic,
  Phone,
  Venus,
  Users,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

function ConnectionCard({
  label,
  linked,
  value,
  href,
  icon,
  iconWrapClassName,
}: {
  label: string;
  linked: boolean;
  value: string | null;
  href?: string;
  icon: ReactNode;
  iconWrapClassName: string;
}) {
  const content = (
    <>
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${iconWrapClassName}`}
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-xs text-muted-foreground">{label}</span>
        <bdi
          className={`block truncate font-medium ${
            linked ? "text-foreground" : "text-muted-foreground"
          }`}
        >
          {linked && value ? value : "غير مربوط"}
        </bdi>
      </span>
    </>
  );

  const className = `flex min-w-0 items-center gap-3 rounded-2xl border px-4 py-3 transition ${
    linked
      ? "border-border/70 bg-background/80 hover:border-primary/30 hover:bg-background"
      : "border-dashed border-border/60 bg-muted/20"
  }`;

  if (linked && href) {
    return (
      <Link
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {content}
      </Link>
    );
  }

  return <div className={className}>{content}</div>;
}

export function MemberDetail({
  member,
  learning = [],
  sessions = [],
}: {
  member: MemberProfile;
  learning?: MemberLearningItem[];
  sessions?: MemberSessionItem[];
}) {
  const presentedCount = sessions.filter((s) =>
    s.roles.includes("presenter"),
  ).length;
  const phoneVerified = Boolean(member.phone_verified_at);

  return (
    <div className="flex w-full flex-col gap-8 pb-10">
      <DashboardHeader
        back={{ href: "/dashboard/members", label: "الأعضاء" }}
        title={member.name}
        badge={<MemberRoleBadge role={member.role} />}
        media={
          <RemoteAvatar
            src={member.avatar}
            alt=""
            className="size-28 shrink-0 rounded-3xl object-cover md:size-32"
            fallback={
              <InitialsAvatar
                name={member.name}
                className="size-28 rounded-3xl text-3xl md:size-32"
              />
            }
          />
        }
        meta={
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li className="flex items-center gap-2">
              {member.gender === "female" ? (
                <Venus className="size-3.5 shrink-0" />
              ) : (
                <Mars className="size-3.5 shrink-0" />
              )}
              {member.gender ? MEMBER_GENDER_LABELS[member.gender] : "غير محدد"}
            </li>
            {member.phone && (
              <li className="flex flex-wrap items-center gap-2">
                <Phone className="size-3.5 shrink-0" />
                <bdi>{member.phone}</bdi>
                <PhoneStatusBadge verified={phoneVerified} />
                {member.phone_verified_by_name && (
                  <span className="text-xs">
                    وثّقه {member.phone_verified_by_name}
                  </span>
                )}
              </li>
            )}
            {member.email && (
              <li className="flex min-w-0 items-center gap-2">
                <Mail className="size-3.5 shrink-0" />
                <bdi className="truncate">{member.email}</bdi>
              </li>
            )}
          </ul>
        }
      />

      <section className="space-y-4">
        <div>
          <h2 className="font-kufam text-xl font-semibold text-foreground">
            الحسابات المرتبطة
          </h2>
          <p className="text-sm text-muted-foreground">
            الحسابات التي يسجّل بها العضو الدخول.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <ConnectionCard
            label="حساب 42"
            linked={Boolean(member.login)}
            value={member.login ? `${member.login}` : null}
            href={
              member.login
                ? `https://profile.intra.42.fr/users/${member.login}`
                : undefined
            }
            icon={<FortyTwoIcon className="size-5" />}
            iconWrapClassName="bg-muted"
          />
          <ConnectionCard
            label="ديسكورد"
            linked={Boolean(member.dc_username)}
            value={member.dc_username ? `${member.dc_username}` : null}
            icon={<DiscordIcon className="size-5" />}
            iconWrapClassName="bg-muted"
          />
          <ConnectionCard
            label="Google"
            linked={Boolean(member.google_email)}
            value={member.google_email}
            href={
              member.google_email ? `mailto:${member.google_email}` : undefined
            }
            icon={<GoogleIcon className="size-5" />}
            iconWrapClassName="bg-muted"
          />
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <h2 className="font-kufam text-xl font-semibold text-foreground">
              الدورات
            </h2>
            <p className="text-sm text-muted-foreground">
              الدورات التي التحق بها العضو وتقدّمه فيها.
            </p>
          </div>
          <span className="text-sm text-muted-foreground">
            {learning.length} دورة
          </span>
        </div>

        {learning.length > 0 ? (
          <ul className="overflow-hidden rounded-3xl border border-border/70 bg-background/70 shadow-[0_4px_24px_-18px_color-mix(in_oklch,var(--foreground)_12%,transparent)]">
            {learning.map(({ enrollment, course }) => {
              const done =
                enrollment.status === "completed" ||
                enrollment.progress_percentage >= 100;
              const percent = Math.round(enrollment.progress_percentage);
              return (
                <li
                  key={enrollment.id}
                  className="border-b border-border/60 last:border-b-0"
                >
                  <Link
                    href={`/dashboard/courses/${course.id}`}
                    className="flex flex-wrap items-center gap-3 px-4 py-4 transition hover:bg-muted/40 sm:gap-4 sm:px-6"
                  >
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/8 text-primary">
                      <BookOpen className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="truncate font-kufam text-base text-foreground">
                        {course.title}
                      </p>
                      <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-muted">
                        <div
                          className={`h-full rounded-full ${
                            done ? "bg-emerald-500" : "bg-primary"
                          }`}
                          style={{ width: `${Math.min(100, percent)}%` }}
                        />
                      </div>
                    </div>
                    <Badge variant="muted" className="tabular-nums">
                      {percent}%
                    </Badge>
                    <StatusBadge
                      tone={done ? "emerald" : "sky"}
                      icon={
                        done ? <CheckCircle2 className="size-3.5" /> : undefined
                      }
                      label={done ? "مكتمل" : "قيد التعلم"}
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            icon={<BookOpen />}
            title="لا دورات بعد"
            description="تظهر هنا الدورات التي يلتحق بها العضو."
          />
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <h2 className="font-kufam text-xl font-semibold text-foreground">
              الأمسيات
            </h2>
            <p className="text-sm text-muted-foreground">
              الأمسيات التي قدّمها العضو أو شارك فيها.
            </p>
          </div>
          <span className="text-sm text-muted-foreground">
            {sessions.length} أمسية
            {presentedCount > 0 && ` · قدّم ${presentedCount}`}
          </span>
        </div>

        {sessions.length > 0 ? (
          <ul className="overflow-hidden rounded-3xl border border-border/70 bg-background/70 shadow-[0_4px_24px_-18px_color-mix(in_oklch,var(--foreground)_12%,transparent)]">
            {sessions.map((session) => (
              <li
                key={session.id}
                className="border-b border-border/60 last:border-b-0"
              >
                <Link
                  href={
                    session.is_published
                      ? `/sessions/${session.id}`
                      : "/dashboard/sessions"
                  }
                  className="flex flex-wrap items-center gap-3 px-4 py-4 transition hover:bg-muted/40 sm:gap-4 sm:px-6"
                >
                  <span className="relative h-11 w-16 shrink-0 overflow-hidden rounded-xl border border-border/70 bg-muted">
                    {session.thumbnail ? (
                      <Image
                        src={session.thumbnail}
                        alt=""
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    ) : (
                      <span className="flex size-full items-center justify-center bg-linear-to-b from-primary/5 to-primary/2 text-primary/35">
                        <Rosette className="size-5" />
                      </span>
                    )}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate font-kufam text-base text-foreground">
                      {session.title}
                    </p>
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      <span>{formatSessionDueDate(session.due_date)}</span>
                      {session.series && (
                        <span className="inline-flex items-center gap-1">
                          <Clapperboard className="size-3" />
                          {session.series.name}
                        </span>
                      )}
                    </p>
                  </div>
                  {!session.is_published && (
                    <PublishBadge published={false} size="sm" iconOnly />
                  )}
                  {session.roles.map((role) => (
                    <StatusBadge
                      key={role}
                      tone={role === "presenter" ? "violet" : "sky"}
                      icon={
                        role === "presenter" ? (
                          <Mic className="size-3.5" />
                        ) : (
                          <Users className="size-3.5" />
                        )
                      }
                      label={role === "presenter" ? "مقدّم" : "مشارك"}
                    />
                  ))}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={<Clapperboard />}
            title="لا أمسيات بعد"
            description="تظهر هنا الأمسيات التي يقدّمها العضو أو يشارك فيها."
          />
        )}
      </section>
    </div>
  );
}
