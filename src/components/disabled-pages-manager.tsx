"use client";

import {
  setPublicPageDisabledState,
} from "@/app/actions/disabled-pages";
import { SearchFilterBar, matchesSelection } from "@/components/dashboard/search-filter-bar";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { PublicPageStatus } from "@/lib/disabled-pages";
import { Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

export function DisabledPagesManager({
  pages,
  canManage,
}: {
  pages: PublicPageStatus[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [stateFilter, setStateFilter] = useState<string[]>([]);

  const filteredPages = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return pages.filter((page) => {
      if (
        !matchesSelection(stateFilter, page.disabled ? "disabled" : "enabled")
      ) {
        return false;
      }
      if (!normalizedQuery) return true;
      return page.path.toLowerCase().includes(normalizedQuery);
    });
  }, [pages, query, stateFilter]);

  function onStateChange(page: PublicPageStatus, disabled: boolean) {
    if (!canManage || page.disabled === disabled) return;

    startTransition(async () => {
      const result = await setPublicPageDisabledState({
        path: page.path,
        disabled,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(disabled ? "تم تعطيل الصفحة" : "تم تفعيل الصفحة");
      router.refresh();
    });
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2 className="font-kufam text-2xl font-semibold text-foreground">
            الصفحات العامة
          </h2>
          <p className="max-w-xl text-sm text-foreground/65">
            الصفحة المعطّلة تظهر للزوار كأنها غير موجودة حتى تعيد تفعيلها.
          </p>
        </div>
      </div>

      <SearchFilterBar
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder="ابحث بالمسار…"
        menuTitle="تصفية الصفحات"
        onReset={() => setStateFilter([])}
        groups={[
          {
            title: "الحالة",
            selected: stateFilter,
            onChange: setStateFilter,
            options: [
              { key: "enabled", label: "مفعّلة", tone: "emerald", icon: <Eye /> },
              { key: "disabled", label: "معطّلة", tone: "amber", icon: <EyeOff /> },
            ],
          },
        ]}
      />

      {filteredPages.length > 0 ? (
        <ul className="space-y-3">
          {filteredPages.map((page) => (
            <li
              key={page.path}
              className="flex items-center justify-between gap-4 rounded-2xl border border-border/70 bg-background/80 p-4 sm:px-5"
            >
              <p className="min-w-0 truncate font-mono text-base text-foreground">
                <bdi dir="ltr">{page.path}</bdi>
              </p>

              <div className="flex shrink-0 items-center gap-3">
                <StatusBadge
                  size="sm"
                  tone={page.disabled ? "amber" : "emerald"}
                  icon={
                    page.disabled ? (
                      <EyeOff className="size-3" />
                    ) : (
                      <Eye className="size-3" />
                    )
                  }
                  label={page.disabled ? "معطّلة" : "مفعّلة"}
                />
                <Switch
                  checked={!page.disabled}
                  disabled={!canManage || pending}
                  aria-label={`تفعيل الصفحة ${page.path}`}
                  onCheckedChange={(enabled) => onStateChange(page, !enabled)}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          size="page"
          icon={<EyeOff />}
          title="لا نتائج"
          description="لا توجد صفحة تطابق البحث أو التصفية."
          action={
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setQuery("");
                setStateFilter([]);
              }}
            >
              مسح الفلاتر
            </Button>
          }
        />
      )}
    </section>
  );
}
