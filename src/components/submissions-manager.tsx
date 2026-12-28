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
  Mail,
  Phone,
} from "lucide-react";
import { InitialsAvatar } from "@/components/courses/initials-avatar";
import {
  CopyButton,
  PhoneNumber,
} from "@/components/courses/participant-contact";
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
import { formatInstant } from "@/lib/course-schedule";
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
                      {formatInstant(submission.submitted_at, { time: true })}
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
                    className="grid gap-4 border-t border-border/70 bg-muted/15 p-4 sm:p-5 lg:grid-cols-[20rem_minmax(0,1fr)]"
                  >
                    <ul className="divide-y divide-border/60 self-start rounded-2xl border border-border/70 bg-background px-4">
                      <Fact
                        icon={<TeamIcon team={submission.team} />}
                        label="الفريق"
                      >
                        {getSubmissionTeamLabel(submission.team)}
                      </Fact>
                      <Fact icon={<Clock />} label="الوقت المتاح أسبوعياً">
                        {getSubmissionAvailabilityLabel(
                          submission.availability,
                        )}
                      </Fact>
                      <Fact icon={<Phone />} label="الهاتف">
                        <PhoneNumber
                          phone={submission.tel}
                          name={submission.name}
                        />
                      </Fact>
                      <Fact icon={<Mail />} label="البريد الإلكتروني">
                        <span className="flex items-start gap-1">
                          <a
                            href={`mailto:${submission.email}`}
                            className="min-w-0 break-all transition-colors hover:text-primary hover:underline"
                          >
                            <bdi>{submission.email}</bdi>
                          </a>
                          <CopyButton
                            value={submission.email}
                            label={`نسخ بريد ${submission.name}`}
                            successMessage="تم نسخ البريد"
                          />
                        </span>
                      </Fact>
                      {profileHref && (
                        <Fact icon={<FortyTwoIcon />} label="حساب 42">
                          <Link
                            href={profileHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 transition-colors hover:text-primary hover:underline"
                          >
                            <bdi>{handle}</bdi>
                            <ExternalLink
                              className="size-3.5 shrink-0 text-muted-foreground"
                              aria-hidden
                            />
                            <span className="sr-only">
                              (يفتح في نافذة جديدة)
                            </span>
                          </Link>
                        </Fact>
                      )}
                    </ul>

                    <div className="min-w-0 divide-y divide-border/60 rounded-2xl border border-border/70 bg-background px-5">
                      <Answer title="نبذة عن المتقدم">
                        <LongText text={submission.about} />
                      </Answer>
                      {submission.skills.length > 0 && (
                        <Answer title="المهارات">
                          <ul className="flex flex-wrap gap-2">
                            {submission.skills.map((skill) => (
                              <li
                                key={skill}
                                className="rounded-full bg-primary/10 px-3 py-1 text-sm text-gold-800"
                              >
                                {skill}
                              </li>
                            ))}
                          </ul>
                        </Answer>
                      )}
                      {submission.notes && (
                        <Answer title="ملاحظات واقتراحات">
                          <LongText text={submission.notes} />
                        </Answer>
                      )}
                    </div>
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

/** One line of the applicant's facts: icon tile, label and value. */
function Fact({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <li className="flex items-center gap-3 py-3">
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary [&_svg]:size-4"
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div className="mt-0.5 text-sm font-medium text-foreground">
          {children}
        </div>
      </div>
    </li>
  );
}

/** One of the applicant's own answers. */
function Answer({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2 py-4">
      <h3 className="font-kufam text-base text-foreground">{title}</h3>
      {children}
    </section>
  );
}

function LongText({ text }: { text: string }) {
  return (
    <p className="max-w-3xl text-sm leading-7 break-words whitespace-pre-wrap text-foreground/80">
      {text}
    </p>
  );
}
