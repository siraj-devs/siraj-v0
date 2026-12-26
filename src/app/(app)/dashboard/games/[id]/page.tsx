import { getGameTemplate, listGameSessions } from "@/app/actions/games";
import { GameTemplateEditor } from "@/components/games/game-template-editor";
import {
  GAME_HISTORY_PATH,
  GameSessionsTable,
} from "@/components/games/game-sessions";
import { Button } from "@/components/ui/button";
import { gateGamesPage } from "@/lib/dashboard-gate";
import Link from "next/link";
import { notFound } from "next/navigation";

const RECENT_SESSIONS = 5;

export default async function GameTemplatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { canManage } = await gateGamesPage("games.view");
  const { id } = await params;
  const template = await getGameTemplate(id);
  if (!template) notFound();

  const recent = await listGameSessions({
    templateId: template.id,
    pageSize: RECENT_SESSIONS,
  });

  return (
    <div className="min-w-0 py-6 md:py-10">
      <GameTemplateEditor key={template.id} template={template} canManage={canManage} />

      <section className="mx-auto w-full min-w-0 max-w-6xl space-y-4 pb-16">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-kufam text-xl text-foreground">آخر الألعاب</h2>
          {recent.total > RECENT_SESSIONS && (
            <Button asChild variant="ghost" size="sm">
              <Link href={`${GAME_HISTORY_PATH}?template=${template.id}`}>
                عرض الكل ({recent.total})
              </Link>
            </Button>
          )}
        </div>
        <GameSessionsTable
          sessions={recent.items}
          showTemplate={false}
          emptyDescription="تظهر هنا كل لعبة تبدأ من هذا القالب."
        />
      </section>
    </div>
  );
}
