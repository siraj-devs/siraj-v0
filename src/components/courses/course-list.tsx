"use client";

import { EmptyState } from "@/components/empty-state";
import { Rosette } from "@/components/islamic-motif";
import type { ViewLayout } from "@/components/layout-toggle";
import { Button } from "@/components/ui/button";
import {
  KebabMenu,
  type KebabMenuItem,
} from "@/components/dashboard/kebab-menu";
import { ListRowActions } from "@/components/dashboard/list-row-actions";
import { StatusBadge } from "@/components/dashboard/status-badge";
import type { CourseWithMeta } from "@/lib/course-types";
import { VISIBILITY_LABELS } from "@/lib/course-types";
import { cn } from "@/lib/utils";
import {
  BookOpen,
  CircleHelp,
  ClipboardList,
  Eye,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
  Users,
  GraduationCap,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { DragEvent } from "react";
import { StarRating } from "./course-ui";

function CourseStatusBadges({
  course,
  size = "md",
}: {
  course: CourseWithMeta;
  size?: "sm" | "md";
}) {
  return (
    <>
      <StatusBadge
        tone={course.is_published ? "emerald" : "amber"}
        icon={null}
        label={course.is_published ? "منشور" : "مخفي"}
        size={size}
      />
      <StatusBadge
        tone={course.visibility === "private" ? "violet" : "slate"}
        icon={null}
        label={VISIBILITY_LABELS[course.visibility ?? "public"]}
        size={size}
      />
    </>
  );
}

function CourseCardMeta({
  course,
  className,
}: {
  course: CourseWithMeta;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground ${className ?? ""}`}
    >
      <span className="inline-flex items-center gap-1">
        <BookOpen className="size-3.5" />
        {course.lesson_count}
      </span>
      <span className="inline-flex items-center gap-1">
        <CircleHelp className="size-3.5" />
        {course.exam_count}
      </span>
      <span className="inline-flex items-center gap-1">
        <ClipboardList className="size-3.5" />
        {course.task_count}
      </span>
      <span className="inline-flex items-center gap-1">
        <Users className="size-3.5" />
        {course.enrollment_count}
      </span>
    </div>
  );
}

export function CourseList({
  courses,
  allCoursesCount,
  layout,
  openMenuId,
  onToggleMenu,
  onCloseMenu,
  onEdit,
  onDelete,
  onCreate,
  onClearFilters,
  pending,
  canManage,
  canReorder = false,
  draggingCourseId = null,
  dragOverCourseId = null,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: {
  courses: CourseWithMeta[];
  allCoursesCount: number;
  layout: ViewLayout;
  openMenuId: number | null;
  onToggleMenu: (id: number) => void;
  onCloseMenu: () => void;
  onEdit: (course: CourseWithMeta) => void;
  onDelete: (course: CourseWithMeta) => void;
  onCreate: () => void;
  onClearFilters: () => void;
  pending: boolean;
  canManage: boolean;
  canReorder?: boolean;
  draggingCourseId?: number | null;
  dragOverCourseId?: number | null;
  onDragStart?: (courseId: number) => void;
  onDragOver?: (event: DragEvent, courseId: number) => void;
  onDrop?: (courseId: number) => void;
  onDragEnd?: () => void;
}) {
  if (courses.length === 0) {
    return (
      <EmptyState
        size="page"
        icon={<GraduationCap />}
        title={allCoursesCount === 0 ? "لا دورات بعد" : "لا نتائج"}
        description={
          allCoursesCount === 0
            ? "أنشئ أول دورة لتظهر هنا، وللزوار عند نشرها."
            : "لا توجد دورة تطابق البحث أو التصفية."
        }
        action={
          allCoursesCount === 0 ? (
            canManage && (
              <Button size="sm" onClick={onCreate}>
                <Plus />
                دورة جديدة
              </Button>
            )
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onClearFilters}
            >
              مسح الفلاتر
            </Button>
          )
        }
      />
    );
  }

  function itemsFor(course: CourseWithMeta): KebabMenuItem[] {
    return [
      {
        key: "edit",
        label: "تعديل",
        icon: <Pencil className="size-3.5" />,
        onClick: () => onEdit(course),
      },
      {
        key: "delete",
        label: "حذف",
        icon: <Trash2 className="size-3.5" />,
        variant: "destructive",
        disabled: pending,
        onClick: () => onDelete(course),
      },
    ];
  }

  if (layout === "list") {
    return (
      <ul className="space-y-3">
        {courses.map((course) => (
          <li
            key={course.id}
            draggable={canReorder && !pending}
            onDragStart={() => onDragStart?.(course.id)}
            onDragOver={(event) => onDragOver?.(event, course.id)}
            onDrop={() => onDrop?.(course.id)}
            onDragEnd={onDragEnd}
            className={cn(
              "relative flex flex-col gap-4 rounded-2xl border border-border/70 bg-background/80 shadow-[0_4px_24px_-16px_color-mix(in_oklch,var(--foreground)_10%,transparent)] transition-all duration-300 hover:border-primary/35 hover:shadow-[0_22px_60px_-30px_color-mix(in_oklch,var(--primary)_35%,transparent)] motion-safe:hover:-translate-y-1 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5",
              openMenuId === course.id ? "z-50" : "z-0",
              !course.is_published && "opacity-75",
              draggingCourseId === course.id && "opacity-60",
              dragOverCourseId === course.id &&
                draggingCourseId != null &&
                draggingCourseId !== course.id &&
                "border-primary border-dashed bg-primary/5",
            )}
          >
            <div className="flex min-w-0 flex-1 items-center gap-4">
              {canReorder && (
                <span
                  className="flex size-8 shrink-0 cursor-grab items-center justify-center rounded-xl text-muted-foreground active:cursor-grabbing"
                  aria-hidden
                  title="اسحب لإعادة الترتيب"
                  onClick={(event) => event.preventDefault()}
                >
                  <GripVertical className="size-4" />
                </span>
              )}
              <Link
                href={`/dashboard/courses/${course.id}`}
                className="flex min-w-0 flex-1 items-center gap-4"
              >
                <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-border/70 bg-muted">
                  {course.thumbnail_url ? (
                    <Image
                      src={course.thumbnail_url}
                      alt=""
                      fill
                      className="object-cover"
                      sizes="96px"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center bg-linear-to-b from-primary/5 to-primary/2 text-primary/35">
                      <Rosette className="size-8" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate font-kufam text-lg text-foreground">
                      {course.title}
                    </h3>
                    <CourseStatusBadges course={course} size="sm" />
                  </div>
                  {course.description && (
                    <p className="line-clamp-1 text-sm text-foreground/65">
                      {course.description}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <StarRating
                      value={course.rating_avg}
                      count={course.rating_count}
                    />
                    <CourseCardMeta course={course} />
                  </div>
                </div>
              </Link>
            </div>

            {canManage && (
              <div
                className="relative shrink-0 self-end sm:self-center"
                onClick={(event) => event.stopPropagation()}
              >
                <ListRowActions
                  items={itemsFor(course)}
                  open={openMenuId === course.id}
                  onToggle={() => onToggleMenu(course.id)}
                  onClose={onCloseMenu}
                  menuPlacement="up"
                  ariaLabel="خيارات الدورة"
                />
              </div>
            )}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7 xl:grid-cols-4">
      {courses.map((course) => (
        <article
          key={course.id}
          draggable={canReorder && !pending}
          onDragStart={() => onDragStart?.(course.id)}
          onDragOver={(event) => onDragOver?.(event, course.id)}
          onDrop={() => onDrop?.(course.id)}
          onDragEnd={onDragEnd}
          className={cn(
            "group relative flex flex-col rounded-3xl border border-border/70 bg-background/80 shadow-[0_4px_24px_-16px_color-mix(in_oklch,var(--foreground)_10%,transparent)] transition-all duration-300 hover:border-primary/35 hover:shadow-[0_22px_60px_-30px_color-mix(in_oklch,var(--primary)_35%,transparent)] motion-safe:hover:-translate-y-1 p-3",
            openMenuId === course.id ? "z-50" : "z-0",
            !course.is_published && "opacity-75",
            draggingCourseId === course.id && "opacity-60",
            dragOverCourseId === course.id &&
              draggingCourseId != null &&
              draggingCourseId !== course.id &&
              "border-primary border-dashed bg-primary/5",
          )}
        >
          <Link
            href={`/dashboard/courses/${course.id}`}
            className="relative flex flex-1 flex-col"
          >
            <div className="relative aspect-video overflow-hidden rounded-2xl bg-muted/12">
              {course.thumbnail_url ? (
                <Image
                  src={course.thumbnail_url}
                  alt={course.title}
                  fill
                  sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="flex size-full items-center justify-center bg-linear-to-b from-primary/5 to-primary/2 text-primary/35">
                  <Rosette className="size-14" />
                </div>
              )}
            </div>

            <div className="relative flex flex-1 flex-col items-center px-2 pb-2 pt-4">
              <h3 className="mb-2 text-center font-kufam text-xl font-medium text-foreground">
                {course.title}
              </h3>

              <div className="mb-2 flex flex-wrap justify-center gap-1.5">
                <CourseStatusBadges course={course} />
              </div>

              <div className="mb-3">
                <StarRating
                  value={course.rating_avg}
                  count={course.rating_count}
                />
              </div>

              {course.description && (
                <p className="line-clamp-2 text-center text-sm text-foreground/65">
                  {course.description}
                </p>
              )}
              <div className="mt-auto pt-4">
                <CourseCardMeta course={course} className="justify-center" />
              </div>
            </div>
          </Link>

          {canReorder && (
            <span
              className="absolute start-5 top-5 z-20 flex size-8 items-center justify-center rounded-lg bg-background/80 text-muted-foreground backdrop-blur-sm"
              aria-hidden
              title="اسحب لإعادة الترتيب"
            >
              <GripVertical className="size-4" />
            </span>
          )}

          {canManage && (
            <div
              className="absolute end-5 top-5 z-20"
              onClick={(event) => event.stopPropagation()}
            >
              <KebabMenu
                items={itemsFor(course)}
                open={openMenuId === course.id}
                onToggle={() => onToggleMenu(course.id)}
                onClose={onCloseMenu}
                placement="down"
                ariaLabel="خيارات الدورة"
                buttonClassName="rounded-lg bg-background/80 p-1.5 text-muted-foreground backdrop-blur-sm transition hover:bg-background hover:text-foreground"
              />
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
