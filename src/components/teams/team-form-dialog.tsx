"use client";

import { saveTeam } from "@/app/actions/teams";
import { FormDialog } from "@/components/dashboard/form-dialog";
import { FormSection } from "@/components/dashboard/form-section";
import { BADGE_TONE_CLASSES } from "@/components/dashboard/status-badge";
import { PeoplePicker } from "@/components/teams/people-picker";
import {
  TEAM_ICON_OPTIONS,
  TEAM_TONE_LABELS,
  TeamTile,
} from "@/components/teams/team-mark";
import { Input } from "@/components/ui/input";
import { Label, REQUIRED_MARK } from "@/components/ui/label";
import type { ClubPerson } from "@/lib/club-people";
import {
  memberCountLabel,
  TEAM_ICONS,
  TEAM_TONES,
  type Team,
} from "@/lib/teams/types";
import { cn } from "@/lib/utils";
import { Check, Crown, Shapes, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

/** Create a team, or edit the given one. */
export function TeamFormDialog({
  team,
  people,
  onClose,
}: {
  team: Team | null;
  people: ClubPerson[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(team?.name ?? "");
  const [icon, setIcon] = useState(team?.icon ?? "users");
  const [tone, setTone] = useState(team?.tone ?? "amber");
  const [memberIds, setMemberIds] = useState(
    () => team?.members.map((member) => member.id) ?? [],
  );
  const [leadIds, setLeadIds] = useState(
    () =>
      team?.members.filter((member) => member.isLead).map(({ id }) => id) ?? [],
  );

  // Plus current members whose role no longer lets them be added, so they can
  // still be removed.
  const candidates = useMemo(() => {
    const known = new Set(people.map((person) => person.id));
    return [
      ...people,
      ...(team?.members ?? []).filter((person) => !known.has(person.id)),
    ];
  }, [people, team]);

  function onMembersChange(ids: number[]) {
    setMemberIds(ids);
    setLeadIds((current) => current.filter((id) => ids.includes(id)));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await saveTeam({
        id: team?.id,
        name,
        icon,
        tone,
        memberIds,
        leadIds,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(team ? "تم حفظ الفريق" : "تم إنشاء الفريق");
      onClose();
      router.refresh();
    });
  }

  return (
    <FormDialog
      title={team ? "تعديل الفريق" : "فريق جديد"}
      description="اختر اسم الفريق وشكله، ثم أعضاءه ومن يقوده."
      media={
        <TeamTile
          icon={icon}
          tone={tone}
          className="size-14 rounded-2xl [&_svg]:size-6"
        />
      }
      onClose={onClose}
      onSubmit={onSubmit}
      pending={pending}
      submitLabel={team ? "حفظ" : "إنشاء"}
      maxWidthClassName="max-w-lg"
    >
      <FormSection icon={<Shapes />} title="الفريق">
        <div className="grid gap-2">
          <Label htmlFor="team-name" className={REQUIRED_MARK}>
            الاسم
          </Label>
          <Input
            id="team-name"
            required
            autoFocus
            maxLength={60}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="مثلاً: فريق التصميم"
            className="bg-background"
          />
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm leading-none font-medium">الأيقونة</legend>
          <div className="grid grid-cols-8 gap-1.5">
            {TEAM_ICONS.map((key) => {
              const option = TEAM_ICON_OPTIONS[key];
              return (
                <label
                  key={key}
                  title={option.label}
                  className={cn(
                    "flex aspect-square cursor-pointer items-center justify-center rounded-xl border transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                    icon === key
                      ? BADGE_TONE_CLASSES[tone]
                      : "border-border bg-background text-muted-foreground hover:bg-muted/40",
                  )}
                >
                  <input
                    type="radio"
                    name="team-icon"
                    className="sr-only"
                    checked={icon === key}
                    onChange={() => setIcon(key)}
                    aria-label={option.label}
                  />
                  <option.icon className="size-4" aria-hidden />
                </label>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="text-sm leading-none font-medium">اللون</legend>
          <div className="flex flex-wrap gap-2">
            {TEAM_TONES.map((key) => (
              <label
                key={key}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition ring-inset has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                  BADGE_TONE_CLASSES[key],
                  tone !== key && "opacity-60 hover:opacity-100",
                )}
              >
                <input
                  type="radio"
                  name="team-tone"
                  className="sr-only"
                  checked={tone === key}
                  onChange={() => setTone(key)}
                />
                {tone === key && <Check className="size-3" aria-hidden />}
                {TEAM_TONE_LABELS[key]}
              </label>
            ))}
          </div>
        </fieldset>
      </FormSection>

      <FormSection
        icon={<UsersRound />}
        title="الأعضاء"
        hint="من دورهم مالك أو مشرف أو عضو. القائد ينشئ مهام الفريق ويعتمدها."
        aside={
          <span className="shrink-0 text-xs text-muted-foreground">
            {memberCountLabel(memberIds.length)}
          </span>
        }
      >
        <PeoplePicker
          people={candidates}
          selectedIds={memberIds}
          onChange={onMembersChange}
          emptyText="لا أحد دوره مالك أو مشرف أو عضو."
          renderAside={(person) => {
            const isLead = leadIds.includes(person.id);
            return (
              <button
                type="button"
                aria-pressed={isLead}
                aria-label={`${person.name} قائد الفريق`}
                onClick={() =>
                  setLeadIds((current) =>
                    isLead
                      ? current.filter((id) => id !== person.id)
                      : [...current, person.id],
                  )
                }
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ring-1 transition-colors ring-inset focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  isLead
                    ? BADGE_TONE_CLASSES.amber
                    : "bg-background text-muted-foreground ring-border hover:text-foreground",
                )}
              >
                <Crown className="size-3" aria-hidden />
                قائد
              </button>
            );
          }}
        />
        {team != null && team.hiddenMembers > 0 && (
          <p className="text-xs text-muted-foreground">
            في الفريق {memberCountLabel(team.hiddenMembers)} من الجنس الآخر. لا
            تظهر أسماؤهم لك، ولا يغيّرهم الحفظ.
          </p>
        )}
      </FormSection>
    </FormDialog>
  );
}
