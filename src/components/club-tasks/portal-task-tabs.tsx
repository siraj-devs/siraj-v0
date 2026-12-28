import { MY_CLUB_TASKS_PATH } from "@/lib/club-tasks/types";
import { cn } from "@/lib/utils";
import { GraduationCap, SquareCheckBig } from "lucide-react";
import Link from "next/link";

const TABS = [
  {
    key: "classes",
    href: "/portal/tasks",
    label: "مهام الدورات",
    icon: GraduationCap,
  },
  {
    key: "club",
    href: MY_CLUB_TASKS_PATH,
    label: "مهام النادي",
    icon: SquareCheckBig,
  },
] as const;

/** Switches between course homework and club work in "مهامي". */
export function PortalTaskTabs({
  active,
}: {
  active: (typeof TABS)[number]["key"];
}) {
  return (
    <nav
      aria-label="أنواع المهام"
      className="inline-flex self-start rounded-xl border border-border bg-background p-1"
    >
      {TABS.map(({ key, href, label, icon: Icon }) => (
        <Link
          key={key}
          href={href}
          aria-current={key === active ? "page" : undefined}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            key === active
              ? "bg-primary/15 text-gold-800"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon className="size-4" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
