"use client";

import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { ContentManager } from "@/components/content-manager";
import { DisabledPagesManager } from "@/components/disabled-pages-manager";
import { SocialsManager } from "@/components/socials-manager";
import type { ProposedProgram } from "@/app/actions/content";
import type { PublicPageStatus } from "@/lib/disabled-pages";
import type { SocialLink } from "@/lib/social-platforms";
import { EyeOff, Globe, Link2 } from "lucide-react";
import { useState } from "react";

type ContentTab = "programs" | "disabled" | "socials";

export function ContentDashboard({
  programs,
  pages,
  socials,
  canManage,
  showDisabledPages = true,
}: {
  programs: ProposedProgram[];
  pages: PublicPageStatus[];
  socials: SocialLink[];
  canManage: boolean;
  showDisabledPages?: boolean;
}) {
  const [tab, setTab] = useState<ContentTab>("programs");
  const disabledCount = pages.filter((page) => page.disabled).length;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 py-6 pb-16 md:gap-10 md:py-10">
      {/* The stat tiles switch between the page's sections. */}
      <DashboardHeader<ContentTab>
        eyebrow="إدارة الموقع"
        title="المحتوى"
        description="إدارة البرامج المقترحة، روابط التواصل، وتعطيل الصفحات العامة."
        activeStat={tab}
        onStatClick={setTab}
        stats={[
          {
            key: "programs",
            label: "البرامج المقترحة",
            value: programs.length,
            icon: <Globe />,
          },
          {
            key: "socials",
            label: "روابط التواصل",
            value: socials.length,
            icon: <Link2 />,
          },
          ...(showDisabledPages
            ? [
                {
                  key: "disabled" as const,
                  label: "صفحات معطّلة",
                  value: disabledCount,
                  icon: <EyeOff />,
                },
              ]
            : []),
        ]}
      />

      {tab === "programs" && (
        <ContentManager programs={programs} canManage={canManage} />
      )}
      {tab === "socials" && (
        <SocialsManager socials={socials} canManage={canManage} />
      )}
      {tab === "disabled" && showDisabledPages && (
        <DisabledPagesManager pages={pages} canManage={canManage} />
      )}
    </div>
  );
}
