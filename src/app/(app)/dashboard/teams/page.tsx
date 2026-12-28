import { getTeamsBoard } from "@/app/actions/teams";
import { TeamsManager } from "@/components/teams/teams-manager";
import { gateDashboardPage } from "@/lib/dashboard-gate";
import { TEAMS_PATH } from "@/lib/teams/types";

export default async function DashboardTeamsPage() {
  const { canEdit } = await gateDashboardPage(TEAMS_PATH);
  const { teams, people } = await getTeamsBoard();

  return (
    <div className="py-6 md:py-10">
      <TeamsManager teams={teams} people={people} canManage={canEdit} />
    </div>
  );
}
