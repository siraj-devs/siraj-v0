import { listGameSessions } from "@/app/actions/games";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import {
  GAME_HISTORY_PATH,
  GameSessionsTable,
} from "@/components/games/game-sessions";
import { Button } from "@/components/ui/button";
import { gateGamesPage } from "@/lib/dashboard-gate";
import { GAMES_PATH } from "@/lib/games-access";
import {
  GAME_SESSION_STATUS_LABELS,
  GAME_SESSION_STATUSES,
  type GameSessionStatus,
} from "@/lib/games";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function historyHref(
  status: GameSessionStatus | undefined,
  page = 1,
  templateId?: string,
) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (templateId) params.set("template", templateId);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `${GAME_HISTORY_PATH}?${query}` : GAME_HISTORY_PATH;
}

export default async function GameHistoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await gateGamesPage("games.view");
  const params = await searchParams;

  const rawStatus = firstParam(params.status);
  const status = GAME_SESSION_STATUSES.find((value) => value === rawStatus);
  const requestedPage = Number.parseInt(firstParam(params.page) ?? "1", 10);
  const page = Number.isFinite(requestedPage)
    ? Math.min(Math.max(requestedPage, 1), 10_000)
    : 1;

  const rawTemplate = firstParam(params.template);
  const templateId =
    rawTemplate && uuidPattern.test(rawTemplate) ? rawTemplate : undefined;

  const result = await listGameSessions({ status, page, templateId });
  const filteredTitle = templateId
    ? (result.items[0]?.templateTitle ?? null)
    : null;
  const pageCount = Math.max(1, Math.ceil(result.total / result.pageSize));

  const filters: { key: GameSessionStatus | undefined; label: string }[] = [
    { key: undefined, label: "الكل" },
    ...GAME_SESSION_STATUSES.map((key) => ({
      key,
      label: GAME_SESSION_STATUS_LABELS[key],
    })),
  ];

  return (
    <div className="min-w-0 py-6 md:py-10">
      <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-8 pb-16">
        <DashboardHeader
          eyebrow="الألعاب التفاعلية"
          title="سجل الألعاب"
          description="كل الألعاب التي بدأت من القوالب: حالتها، عدد اللاعبين، والفائز."
          action={
            <Button asChild variant="outline" className="gap-2">
              <Link href={GAMES_PATH}>
                <ArrowRight className="size-4" />
                القوالب
              </Link>
            </Button>
          }
        />

        <nav aria-label="تصفية حسب الحالة" className="flex flex-wrap gap-2">
          {filters.map((filter) => {
            const active = filter.key === status;
            return (
              <Link
                key={filter.key ?? "all"}
                href={historyHref(filter.key, 1, templateId)}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ring-inset transition ${
                  active
                    ? "bg-violet-600 text-white ring-violet-600"
                    : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"
                }`}
              >
                {filter.label}
              </Link>
            );
          })}
          {templateId && (
            <Link
              href={historyHref(status)}
              className="rounded-full bg-violet-50 px-3.5 py-1.5 text-sm font-medium text-violet-800 ring-1 ring-inset ring-violet-200 hover:bg-violet-100"
            >
              القالب: {filteredTitle ?? "محدد"} ✕
            </Link>
          )}
        </nav>

        <GameSessionsTable
          sessions={result.items}
          emptyLabel={status ? "لا توجد ألعاب بهذه الحالة." : "لم تبدأ أي لعبة بعد."}
        />

        {pageCount > 1 && (
          <nav
            aria-label="الصفحات"
            className="flex items-center justify-between gap-4 text-sm text-slate-600"
          >
            <PageLink
              href={page > 1 ? historyHref(status, page - 1, templateId) : null}
              label="السابق"
              icon={<ChevronRight className="size-4" />}
            />
            <span className="tabular-nums">
              صفحة {Math.min(page, pageCount)} من {pageCount} · {result.total} لعبة
            </span>
            <PageLink
              href={page < pageCount ? historyHref(status, page + 1, templateId) : null}
              label="التالي"
              icon={<ChevronLeft className="size-4" />}
              iconAfter
            />
          </nav>
        )}
      </div>
    </div>
  );
}

function PageLink({
  href,
  label,
  icon,
  iconAfter = false,
}: {
  href: string | null;
  label: string;
  icon: React.ReactNode;
  iconAfter?: boolean;
}) {
  const content = iconAfter ? (
    <>
      {label}
      {icon}
    </>
  ) : (
    <>
      {icon}
      {label}
    </>
  );
  if (!href) {
    return (
      <Button variant="outline" size="sm" className="gap-1" disabled>
        {content}
      </Button>
    );
  }
  return (
    <Button asChild variant="outline" size="sm" className="gap-1">
      <Link href={href}>{content}</Link>
    </Button>
  );
}
