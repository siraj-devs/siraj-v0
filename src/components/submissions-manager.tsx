"use client";

import {
  getSubmissionAvailabilityLabel,
  getSubmissionTeamLabel,
  SUBMISSION_TEAM_LABELS,
  type SubmissionRow,
} from "@/lib/submission-labels";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { SearchFilterBar, matchesSelection } from "@/components/dashboard/search-filter-bar";
import {
  Check,
  ChevronDown,
  ClipboardList,
  Clock,
  ExternalLink,
} from "lucide-react";
import { InitialsAvatar } from "@/components/courses/initials-avatar";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { EmptyState } from "@/components/empty-state";
import { TeamIcon } from "@/components/team-icon";
import {
  DiscordIcon,
  FortyTwoIcon,
  GoogleIcon,
} from "@/components/member-brand-icons";
import { RemoteAvatar } from "@/components/remote-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";

const PROVIDERS: Record<
  NonNullable<SubmissionRow["provider"]>,
  { label: string; icon: ReactNode }
> = {
  "42": { label: "42", icon: <FortyTwoIcon /> },
  discord: { label: "ديسكورد", icon: <DiscordIcon /> },
  google: { label: "Google", icon: <GoogleIcon /> },
};

export function SubmissionsManager({
  submissions,
}: {
  submissions: SubmissionRow[];
}) {
  const [query, setQuery] = useState("");
  const [providers, setProviders] = useState<string[]>([]);
  const [mail, setMail] = useState<string[]>([]);
  const [teams, setTeams] = useState<string[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return submissions.filter((submission) => {
      if (
        providers.length > 0 &&
        !matchesSelection(providers, submission.provider ?? "none")
      ) {
        return false;
      }
      if (
        !matchesSelection(mail, submission.email_sent ? "sent" : "pending")
      ) {
        return false;
      }
      if (!matchesSelection(teams, submission.team)) return false;
      if (!q) return true;
      const haystack = [
        submission.name,
        submission.email,
        submission.tel,
        submission.team,
        submission.connection_id,
        submission.connection_login,
        submission.connection_username,
        submission.about,
        submission.notes,
        ...submission.skills,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [submissions, query, providers, mail, teams]);

  const sentCount = submissions.filter((s) => s.email_sent).length;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 pb-16 md:gap-10">
      <DashboardHeader
        eyebrow="إدارة الموقع"
        title="التقديمات"
        description="طلبات الانضمام الواردة من نموذج التسجيل العام."
        activeStats={mail.length > 0 ? mail : ["all"]}
        onStatClick={(key) => setMail(key === "all" ? [] : [key])}
        stats={[
          {
            key: "all",
            label: "الإجمالي",
            value: submissions.length,
            icon: <ClipboardList />,
          },
          { key: "sent", label: "أُرسل البريد", value: sentCount, icon: <Check /> },
          {
            key: "pending",
            label: "لم يُرسل البريد",
            value: submissions.length - sentCount,
            icon: <Clock />,
          },
        ]}
      />

      <SearchFilterBar
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder="ابحث بالاسم، البريد، الاتصال…"
        menuTitle="تصفية التقديمات"
        onReset={() => {
          setProviders([]);
          setMail([]);
          setTeams([]);
        }}
        groups={[
          {
            title: "الحساب",
            selected: providers,
            onChange: setProviders,
            options: [
              { key: "42", ...PROVIDERS["42"], tone: "sky" },
              { key: "discord", ...PROVIDERS.discord, tone: "violet" },
              { key: "google", ...PROVIDERS.google, tone: "emerald" },
            ],
          },
          {
            title: "البريد",
            selected: mail,
            onChange: setMail,
            options: [
              { key: "sent", label: "تم الإرسال", tone: "emerald", icon: <Check /> },
              { key: "pending", label: "لم يُرسل", tone: "amber", icon: <Clock /> },
            ],
          },
          {
            title: "الفريق",
            selected: teams,
            onChange: setTeams,
            options: Object.entries(SUBMISSION_TEAM_LABELS).map(([key, label]) => ({
              key,
              label,
              tone: "slate" as const,
              icon: <TeamIcon team={key} />,
            })),
          },
        ]}
      />

      {filtered.length > 0 ? (
        <ul className="space-y-3">
          {filtered.map((submission) => {
            const open = openId === submission.id;
            const panelId = `submission-${submission.id}`;
            const provider = submission.provider
              ? PROVIDERS[submission.provider]
              : null;
            const handle =
              submission.provider === "42"
                ? submission.connection_login
                  ? `@${submission.connection_login}`
                  : submission.connection_id
                : submission.provider === "discord"
                  ? submission.connection_username
                    ? `@${submission.connection_username}`
                    : submission.connection_id
                  : submission.provider === "google"
                    ? submission.connection_login ??
                      submission.connection_name ??
                      submission.connection_id
                    : submission.connection_id;
            const profileHref =
              submission.provider === "42" && submission.connection_login
                ? `https://profile.intra.42.fr/users/${submission.connection_login}`
                : null;

            return (
              <li
                key={submission.id}
                className="overflow-hidden rounded-2xl border border-border/70 bg-background/80"
              >
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() => setOpenId(open ? null : submission.id)}
                  className="flex w-full items-center gap-4 p-4 text-start transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset sm:px-5"
                >
                  <RemoteAvatar
                    src={submission.connection_avatar}
                    alt=""
                    className="size-12 shrink-0 rounded-xl object-cover"
                    fallback={
                      <InitialsAvatar
                        name={submission.name}
                        className="size-12 rounded-xl text-sm"
                      />
                    }
                  />

                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-kufam text-lg text-foreground">
                        {submission.name}
                      </span>
                      {provider && (
                        <Badge variant="muted">
                          {provider.icon}
                          {provider.label}
                        </Badge>
                      )}
                      <StatusBadge
                        size="sm"
                        tone={submission.email_sent ? "emerald" : "amber"}
                        icon={
                          submission.email_sent ? (
                            <Check className="size-3" />
                          ) : (
                            <Clock className="size-3" />
                          )
                        }
                        label={
                          submission.email_sent
                            ? "أُرسل البريد"
                            : "لم يُرسل البريد"
                        }
                      />
                    </span>
                    <span className="block truncate text-sm text-foreground/70">
                      <bdi>{handle}</bdi>
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {new Date(submission.submitted_at).toLocaleString("ar-MA", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </span>
                  </span>

                  <ChevronDown
                    className={`size-5 shrink-0 text-muted-foreground transition ${
                      open ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {open && (
                  <div
                    id={panelId}
                    className="space-y-5 border-t border-border/70 px-4 py-5 sm:px-5"
                  >
                    <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <Detail label="البريد">
                        <a
                          href={`mailto:${submission.email}`}
                          className="break-all transition-colors hover:text-primary hover:underline"
                        >
                          <bdi>{submission.email}</bdi>
                        </a>
                      </Detail>
                      <Detail label="الهاتف">
                        <a
                          href={`tel:${submission.tel}`}
                          className="transition-colors hover:text-primary hover:underline"
                        >
                          <bdi dir="ltr">{submission.tel}</bdi>
                        </a>
                      </Detail>
                      <Detail label="الفريق">
                        <span className="flex items-center gap-1.5">
                          <TeamIcon
                            team={submission.team}
                            className="size-4 shrink-0 text-muted-foreground"
                          />
                          {getSubmissionTeamLabel(submission.team)}
                        </span>
                      </Detail>
                      <Detail label="التوفر">
                        {getSubmissionAvailabilityLabel(submission.availability)}
                      </Detail>
                    </dl>

                    {submission.skills.length > 0 && (
                      <div>
                        <p className="mb-2 text-xs text-muted-foreground">
                          المهارات
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {submission.skills.map((skill) => (
                            <Badge key={skill} variant="muted">
                              {skill}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    <LongText label="نبذة" text={submission.about} />
                    {submission.notes && (
                      <LongText label="ملاحظات" text={submission.notes} />
                    )}

                    {profileHref && (
                      <Button asChild size="sm" variant="outline">
                        <Link
                          href={profileHref}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <ExternalLink />
                          ملف 42
                        </Link>
                      </Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          size="page"
          icon={<ClipboardList />}
          title={submissions.length === 0 ? "لا تقديمات بعد" : "لا نتائج"}
          description={
            submissions.length === 0
              ? "تظهر هنا طلبات الانضمام فور إرسالها."
              : "لا يوجد تقديم يطابق البحث أو التصفية."
          }
          action={
            submissions.length === 0 ? undefined : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setQuery("");
                  setProviders([]);
                  setMail([]);
                  setTeams([]);
                }}
              >
                مسح الفلاتر
              </Button>
            )
          }
        />
      )}
    </div>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 text-sm">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-foreground">{children}</dd>
    </div>
  );
}

function LongText({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <p className="mb-1 text-xs text-muted-foreground">{label}</p>
      <p className="max-w-3xl text-sm leading-7 whitespace-pre-wrap text-foreground/80">
        {text}
      </p>
    </div>
  );
}
