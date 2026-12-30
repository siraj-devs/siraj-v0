import {
  ConnectionsManager,
  type DcConnectionRow,
  type FtConnectionRow,
  type GoogleConnectionRow,
  type LinkedAccount,
} from "@/components/connections-manager";
import { canSeePerson } from "@/lib/club-people";
import { canOpenDashboardPath } from "@/lib/dashboard-access";
import { gateDashboardPage } from "@/lib/dashboard-gate";
import { isMemberGender } from "@/lib/profile-fields";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";

/** The member using a connection: at most one, by a unique index. */
const MEMBER = "members ( id, name, gender )";

type WithMember = { members: unknown };

export default async function ConnectionsPage() {
  const { member, permissions } = await gateDashboardPage(
    "/dashboard/connections",
  );
  const supabase = await createClient();

  const [ft, dc, google] = await Promise.all([
    fetchAllRows((from, to) =>
      supabase
        .from("ft_connections")
        .select(`id, login, name, avatar, access_at, authorized_at, ${MEMBER}`)
        .order("id")
        .range(from, to),
    ),
    fetchAllRows((from, to) =>
      supabase
        .from("dc_connections")
        .select(
          `id, username, email, avatar, access_at, authorized_at, ${MEMBER}`,
        )
        .order("id")
        .range(from, to),
    ),
    fetchAllRows((from, to) =>
      supabase
        .from("google_connections")
        .select(`id, email, name, avatar, access_at, authorized_at, ${MEMBER}`)
        .order("id")
        .range(from, to),
    ),
  ]);
  for (const { error } of [ft, dc, google]) {
    if (error) console.error("Error fetching connections:", error);
  }

  const canOpenMembers = canOpenDashboardPath(
    member?.role,
    permissions,
    "/dashboard/members",
  );

  /** Swaps the joined member for what this viewer may know about them. */
  function withAccount<T extends WithMember>({ members, ...row }: T) {
    const linked = (Array.isArray(members) ? members[0] : members) as
      | { id: number; name: string; gender: string | null }
      | null
      | undefined;
    let account: LinkedAccount | null = null;
    if (linked) {
      const gender = isMemberGender(linked.gender) ? linked.gender : null;
      const visible =
        member != null && canSeePerson(member, { id: linked.id, gender });
      account = {
        name: visible ? linked.name : null,
        href:
          visible && canOpenMembers ? `/dashboard/members/${linked.id}` : null,
      };
    }
    return { ...row, account };
  }

  return (
    <div className="py-6 md:py-10">
      <ConnectionsManager
        ftConnections={ft.data.map(withAccount) as FtConnectionRow[]}
        dcConnections={dc.data.map(withAccount) as DcConnectionRow[]}
        googleConnections={
          google.data.map(withAccount) as GoogleConnectionRow[]
        }
      />
    </div>
  );
}
