"use client";

import {
  deleteCourseContent,
  deleteExamQuestion,
  enrollMemberInClass,
  reorderCourseContents,
  reorderExamQuestions,
  upsertCourseContent,
} from "@/app/actions/courses";
import type { MemberProfile } from "@/app/actions/members";
import { ConfirmDeleteModal } from "@/components/confirm-delete-modal";
import { AttachmentLink } from "@/components/courses/attachment-link";
import { AudioViewer } from "@/components/courses/audio-viewer";
import { ClassEnrollmentsPanel } from "@/components/courses/class-enrollments-panel";
import { ClassPhaseBadge } from "@/components/courses/class-phase-badge";
import { ClassRatingsPanel } from "@/components/courses/class-ratings-panel";
import { ClassTasksPanel } from "@/components/courses/class-tasks-panel";
import { CourseClassesPanel } from "@/components/courses/course-classes-panel";
import {
  CONTENT_TYPE_HINT,
  CONTENT_TYPE_ICON,
  LessonMetaChips,
  StarRating,
} from "@/components/courses/course-ui";
import { ExamQuestionsDialog } from "@/components/courses/exam-questions-dialog";
import { ReadingViewer } from "@/components/courses/reading-viewer";
import { VideoViewer } from "@/components/courses/video-viewer";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { FormDialog } from "@/components/dashboard/form-dialog";
import type { KebabMenuItem } from "@/components/dashboard/kebab-menu";
import { ListRowActions } from "@/components/dashboard/list-row-actions";
import { SectionPanel, SectionTabs } from "@/components/dashboard/section-tabs";
import { PublishBadge, StatusBadge } from "@/components/dashboard/status-badge";
import { EmptyState } from "@/components/empty-state";
import { Rosette } from "@/components/islamic-motif";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, REQUIRED_MARK } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { CourseRating } from "@/lib/course-ratings";
import type { CourseClass, DurationUnit } from "@/lib/course-schedule";
import {
  formatClassDate,
  formatRegistrationWindow,
} from "@/lib/course-schedule";
import type {
  CourseContent,
  CourseContentType,
  CourseEnrollmentWithMember,
  CourseWithMeta,
  EnrollmentClassRole,
  ExamQuestion,
  VideoTimestamp,
} from "@/lib/course-types";
import {
  CONTENT_TYPE_LABELS,
  ENROLLMENT_CLASS_ROLE_LABELS,
  EXAM_QUESTION_TYPE_LABELS,
  VISIBILITY_LABELS,
  isChoiceQuestionType,
} from "@/lib/course-types";
import type { ContentCompletionRow } from "@/lib/lesson-journey";
import type { ClassTask, TaskCompletion } from "@/lib/tasks/types";
import { cn } from "@/lib/utils";
import type { ClassWhatsappLinks } from "@/lib/whatsapp-group-link";
import {
  Book,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Clock,
  Copy,
  Eye,
  Globe,
  GripVertical,
  ListTodo,
  Pencil,
  Plus,
  Shield,
  Star,
  Trash2,
  Users,
} from "lucide-react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FormEvent,
  useEffect,
  useMemo,
  useState,
  useTransition,
  type DragEvent,
} from "react";
import { toast } from "sonner";

const CLASS_TABS = ["lessons", "tasks", "participants", "ratings"] as const;
type ClassTab = (typeof CLASS_TABS)[number];

export function CourseContentManager({
  course,
  contents,
  questionsByContent,
  enrollments = [],
  ratings = [],
  classes = [],
  members = [],
  completionRowsByEnrollment = {},
  taskBoard,
  whatsappLinks,
}: {
  course: CourseWithMeta;
  contents: CourseContent[];
  questionsByContent: Record<number, ExamQuestion[]>;
  enrollments?: CourseEnrollmentWithMember[];
  /** Everyone who rated the course, in any class. */
  ratings?: CourseRating[];
  classes?: CourseClass[];
  members?: MemberProfile[];
  /** Lesson completion and exam rows keyed by enrollment id. */
  completionRowsByEnrollment?: Record<number, ContentCompletionRow[]>;
  whatsappLinks: Record<number, ClassWhatsappLinks>;
  taskBoard: {
    today: string;
    tasks: ClassTask[];
    recentCompletions: TaskCompletion[];
    tasksWithCompletions: string[];
    unavailable: boolean;
  };
}) {
  const router = useRouter();
  // The open tab lives in the URL, so reloading or going back keeps it.
  const tabParam = useSearchParams().get("tab");
  const tab = CLASS_TABS.find((key) => key === tabParam) ?? "lessons";
  const [pending, startTransition] = useTransition();
  const [modal, setModal] = useState(false);
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [enrollMemberId, setEnrollMemberId] = useState("");
  const [enrollClassRole, setEnrollClassRole] =
    useState<EnrollmentClassRole>("participant");
  const [enrollQuery, setEnrollQuery] = useState("");
  const [editing, setEditing] = useState<CourseContent | null>(null);
  const [deleting, setDeleting] = useState<CourseContent | null>(null);
  const [previewing, setPreviewing] = useState<CourseContent | null>(null);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [type, setType] = useState<CourseContentType>("watching");
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [contentUrl, setContentUrl] = useState("");
  const [timestampsText, setTimestampsText] = useState("");
  const [durationAmount, setDurationAmount] = useState("");
  const [durationUnit, setDurationUnit] = useState<DurationUnit>("days");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedClassId, setSelectedClassId] = useState<number | null>(
    classes[classes.length - 1]?.id ?? null,
  );

  const [examState, setExamState] = useState<{
    contentId: number;
    question: ExamQuestion | null;
  } | null>(null);
  const [deletingQuestion, setDeletingQuestion] = useState<ExamQuestion | null>(
    null,
  );
  const [localQuestionsByContent, setLocalQuestionsByContent] =
    useState(questionsByContent);
  const [draggingQuestionId, setDraggingQuestionId] = useState<number | null>(
    null,
  );
  const [dragOverQuestionId, setDragOverQuestionId] = useState<number | null>(
    null,
  );
  const [localContents, setLocalContents] = useState(contents);
  const [draggingLessonId, setDraggingLessonId] = useState<number | null>(null);
  const [dragOverLessonId, setDragOverLessonId] = useState<number | null>(null);

  useEffect(() => {
    setLocalQuestionsByContent(questionsByContent);
  }, [questionsByContent]);

  useEffect(() => {
    setLocalContents(contents);
  }, [contents]);

  useEffect(() => {
    if (
      selectedClassId != null &&
      classes.some((item) => item.id === selectedClassId)
    ) {
      return;
    }
    setSelectedClassId(classes[classes.length - 1]?.id ?? null);
  }, [classes, selectedClassId]);

  const classContents = useMemo(
    () => localContents.filter((item) => item.class_id === selectedClassId),
    [localContents, selectedClassId],
  );
  const selectedClass =
    classes.find((item) => item.id === selectedClassId) ?? null;
  const selectedClassNumber =
    classes.findIndex((item) => item.id === selectedClassId) + 1;

  const classEnrollments = useMemo(
    () => enrollments.filter((item) => item.class_id === selectedClassId),
    [enrollments, selectedClassId],
  );

  const classRatings = useMemo(() => {
    const memberIds = new Set(classEnrollments.map((item) => item.member_id));
    return ratings.filter((item) => memberIds.has(item.memberId));
  }, [ratings, classEnrollments]);

  const classSummaries = useMemo(() => {
    const map: Record<
      number,
      { lessons: number; exams: number; participants: number }
    > = {};
    for (const courseClass of classes) {
      map[courseClass.id] = { lessons: 0, exams: 0, participants: 0 };
    }
    for (const content of contents) {
      if (content.class_id == null || !map[content.class_id]) continue;
      if (content.type === "exam") map[content.class_id].exams += 1;
      else map[content.class_id].lessons += 1;
    }
    for (const enrollment of enrollments) {
      if (enrollment.class_id == null || !map[enrollment.class_id]) continue;
      map[enrollment.class_id].participants += 1;
    }
    return map;
  }, [classes, contents, enrollments]);

  const examTitle = useMemo(
    () =>
      contents.find((item) => item.id === examState?.contentId)?.title ?? null,
    [contents, examState],
  );

  function setTab(next: ClassTab) {
    const params = new URLSearchParams(window.location.search);
    params.set("tab", next);
    window.history.replaceState(null, "", `?${params}`);
  }

  function openQuestionDialog(
    contentId: number,
    question: ExamQuestion | null = null,
  ) {
    setOpenMenuId(null);
    setExamState({ contentId, question });
  }

  function onDeleteQuestion() {
    if (!deletingQuestion) return;
    startTransition(async () => {
      const result = await deleteExamQuestion(deletingQuestion.id, course.id);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("تم حذف السؤال");
      setDeletingQuestion(null);
      router.refresh();
    });
  }

  function onQuestionDragStart(questionId: number) {
    setDraggingQuestionId(questionId);
  }

  function onQuestionDragOver(
    event: DragEvent<HTMLLIElement>,
    questionId: number,
  ) {
    event.preventDefault();
    if (dragOverQuestionId !== questionId) {
      setDragOverQuestionId(questionId);
    }
  }

  function onQuestionDragEnd() {
    setDraggingQuestionId(null);
    setDragOverQuestionId(null);
  }

  function onQuestionDrop(
    event: DragEvent<HTMLLIElement>,
    contentId: number,
    targetQuestionId: number,
  ) {
    event.preventDefault();
    event.stopPropagation();
    const sourceId = draggingQuestionId;
    setDraggingQuestionId(null);
    setDragOverQuestionId(null);
    if (sourceId == null || sourceId === targetQuestionId) return;

    const current = localQuestionsByContent[contentId] ?? [];
    const fromIndex = current.findIndex((item) => item.id === sourceId);
    const toIndex = current.findIndex((item) => item.id === targetQuestionId);
    if (fromIndex < 0 || toIndex < 0) return;

    const next = [...current];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    setLocalQuestionsByContent((prev) => ({ ...prev, [contentId]: next }));

    startTransition(async () => {
      const result = await reorderExamQuestions({
        course_id: course.id,
        content_id: contentId,
        ordered_ids: next.map((item) => item.id),
      });
      if (!result.success) {
        toast.error(result.error);
        setLocalQuestionsByContent(questionsByContent);
        return;
      }
      router.refresh();
    });
  }

  function onLessonDragStart(lessonId: number) {
    setDraggingLessonId(lessonId);
    setDraggingQuestionId(null);
    setDragOverQuestionId(null);
  }

  function onLessonDragOver(event: DragEvent<HTMLLIElement>, lessonId: number) {
    if (draggingLessonId == null) return;
    event.preventDefault();
    if (dragOverLessonId !== lessonId) {
      setDragOverLessonId(lessonId);
    }
  }

  function onLessonDragEnd() {
    setDraggingLessonId(null);
    setDragOverLessonId(null);
  }

  function onLessonDrop(targetLessonId: number) {
    const sourceId = draggingLessonId;
    const classId = selectedClassId;
    setDraggingLessonId(null);
    setDragOverLessonId(null);
    if (sourceId == null || sourceId === targetLessonId || classId == null) {
      return;
    }

    const current = localContents.filter((item) => item.class_id === classId);
    const fromIndex = current.findIndex((item) => item.id === sourceId);
    const toIndex = current.findIndex((item) => item.id === targetLessonId);
    if (fromIndex < 0 || toIndex < 0) return;

    const next = [...current];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);

    setLocalContents((prev) => {
      const others = prev.filter((item) => item.class_id !== classId);
      return [...others, ...next];
    });

    startTransition(async () => {
      const result = await reorderCourseContents({
        course_id: course.id,
        class_id: classId,
        ordered_ids: next.map((item) => item.id),
      });
      if (!result.success) {
        toast.error(result.error);
        setLocalContents(contents);
        return;
      }
      router.refresh();
    });
  }

  function openCreate() {
    setEditing(null);
    setType("watching");
    setTitle("");
    setAuthor("");
    setContentUrl("");
    setTimestampsText("");
    setDurationAmount("");
    setDurationUnit("days");
    setStartDate("");
    setEndDate("");
    setModal(true);
  }

  function openEdit(content: CourseContent) {
    setEditing(content);
    setType(content.type);
    setTitle(content.title);
    setAuthor(content.author ?? "");
    setContentUrl(content.content_url ?? "");
    setTimestampsText(
      (content.metadata.timestamps ?? [])
        .map((t) => `${t.seconds}|${t.label}`)
        .join("\n"),
    );
    setDurationAmount(
      content.duration_amount ? String(content.duration_amount) : "",
    );
    setDurationUnit(content.duration_unit ?? "days");
    setStartDate(content.start_date ?? "");
    setEndDate(content.end_date ?? "");
    setModal(true);
  }

  function parseTimestamps(text: string): VideoTimestamp[] {
    return text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .flatMap((line) => {
        const [secondsRaw, ...rest] = line.split("|");
        const seconds = Number(secondsRaw);
        const label = rest.join("|").trim();
        if (!Number.isFinite(seconds) || !label) return [];
        return [{ seconds, label }];
      });
  }

  function onSubmitContent(event: FormEvent) {
    event.preventDefault();
    if (!editing && selectedClassId == null) {
      toast.error("افتح دفعة أولاً ثم أضف دروسها");
      return;
    }
    startTransition(async () => {
      const trimmedDuration = durationAmount.trim();
      let duration_unit: DurationUnit | null = null;
      let duration_amount: number | null = null;
      if (trimmedDuration) {
        const amount = Number(trimmedDuration);
        if (!Number.isInteger(amount) || amount < 1) {
          toast.error("أدخل مدة صحيحة بالأيام أو الساعات");
          return;
        }
        duration_unit = durationUnit;
        duration_amount = amount;
      }

      const result = await upsertCourseContent({
        id: editing?.id,
        course_id: course.id,
        type,
        title,
        author: type === "exam" ? null : author,
        content_url: type === "exam" ? null : contentUrl,
        order_sequence: editing ? editing.order_sequence : classContents.length,
        duration_unit,
        duration_amount,
        start_date: startDate || null,
        end_date: endDate || null,
        timestamps: type === "watching" ? parseTimestamps(timestampsText) : [],
        class_id: editing ? undefined : (selectedClassId ?? undefined),
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(editing ? "تم تحديث الدرس" : "تم إضافة الدرس");
      setModal(false);
      router.refresh();
    });
  }

  function onDeleteContent() {
    if (!deleting) return;
    startTransition(async () => {
      const result = await deleteCourseContent(deleting.id, course.id);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("تم حذف الدرس");
      setDeleting(null);
      router.refresh();
    });
  }

  const enrolledMemberIds = useMemo(
    () => new Set(classEnrollments.map((item) => item.member_id)),
    [classEnrollments],
  );

  const enrollCandidates = useMemo(() => {
    const q = enrollQuery.trim().toLowerCase();
    return members
      .filter((member) => !enrolledMemberIds.has(member.id))
      .filter((member) => {
        if (!q) return true;
        return (
          member.name.toLowerCase().includes(q) ||
          member.first_name.toLowerCase().includes(q) ||
          member.last_name.toLowerCase().includes(q) ||
          (member.login?.toLowerCase().includes(q) ?? false) ||
          (member.dc_username?.toLowerCase().includes(q) ?? false) ||
          (member.phone?.includes(q) ?? false)
        );
      })
      .slice(0, 40);
  }, [members, enrolledMemberIds, enrollQuery]);

  function openEnrollModal() {
    if (!selectedClassId) {
      toast.error("اختر دفعة أولاً");
      return;
    }
    setEnrollMemberId("");
    setEnrollClassRole("participant");
    setEnrollQuery("");
    setEnrollOpen(true);
  }

  function onEnrollMember(event: FormEvent) {
    event.preventDefault();
    if (!selectedClassId) return;
    const memberId = Number(enrollMemberId);
    if (!enrollMemberId || !Number.isFinite(memberId)) {
      toast.error("اختر عضواً");
      return;
    }
    startTransition(async () => {
      const result = await enrollMemberInClass({
        course_id: course.id,
        class_id: selectedClassId,
        member_id: memberId,
        class_role: enrollClassRole,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("تمت إضافة الملتحق");
      setEnrollOpen(false);
      router.refresh();
    });
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 pb-16 md:gap-10">
      <DashboardHeader
        back={{ href: "/dashboard/courses", label: "الدورات" }}
        title={course.title}
        description={course.description ?? undefined}
        badge={
          <span className="flex flex-wrap items-center gap-2">
            <PublishBadge published={course.is_published} />
            <StatusBadge
              tone={course.visibility === "private" ? "violet" : "slate"}
              icon={
                course.visibility === "private" ? (
                  <Shield className="size-3.5" />
                ) : (
                  <Globe className="size-3.5" />
                )
              }
              label={VISIBILITY_LABELS[course.visibility ?? "public"]}
            />
          </span>
        }
        meta={
          <StarRating value={course.rating_avg} count={course.rating_count} />
        }
        media={
          <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-2xl border border-primary/25 sm:w-64 md:w-72">
            {course.thumbnail_url ? (
              <Image
                src={course.thumbnail_url}
                alt=""
                fill
                sizes="(min-width: 768px) 288px, (min-width: 640px) 256px, 100vw"
                className="object-cover"
                priority
              />
            ) : (
              <div className="flex size-full items-center justify-center text-primary/35">
                <Rosette className="size-16" />
              </div>
            )}
          </div>
        }
      />

      <CourseClassesPanel
        courseId={course.id}
        classes={classes}
        selectedId={selectedClassId}
        onSelect={setSelectedClassId}
        summaries={classSummaries}
        whatsappLinks={whatsappLinks}
        today={taskBoard.today}
      />

      {selectedClass && (
        <section aria-labelledby="class-title" className="space-y-6">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="class-title"
                className="font-kufam text-2xl font-semibold text-foreground"
              >
                الدفعة {selectedClassNumber}
              </h2>
              <ClassPhaseBadge
                courseClass={selectedClass}
                today={taskBoard.today}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              التسجيل {formatRegistrationWindow(selectedClass)} · بداية التعلم{" "}
              {formatClassDate(selectedClass.learning_starts_at)}
            </p>
          </div>

          <SectionTabs
            id="class"
            label={`أقسام الدفعة ${selectedClassNumber}`}
            active={tab}
            onChange={setTab}
            tabs={[
              {
                key: "lessons",
                label: "الدروس",
                icon: <Book aria-hidden />,
                count: classContents.length,
              },
              {
                key: "tasks",
                label: "المهام",
                icon: <ListTodo aria-hidden />,
                count: taskBoard.tasks.filter(
                  (task) => task.class_id === selectedClassId,
                ).length,
              },
              {
                key: "participants",
                label: "الملتحقون",
                icon: <Users aria-hidden />,
                count: classEnrollments.length,
              },
              {
                key: "ratings",
                label: "التقييمات",
                icon: <Star aria-hidden />,
                count: classRatings.length,
              },
            ]}
          />

          <SectionPanel id="class" tab="lessons" active={tab}>
            <section className="space-y-4">
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <h3 className="font-kufam text-xl font-semibold text-foreground">
                    الدروس
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    تظهر فقط لمن التحق بهذه الدفعة.
                    {classContents.length > 1 ? " اسحب لإعادة الترتيب." : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    onClick={openCreate}
                    variant="outline"
                    className="gap-2"
                  >
                    <Plus className="size-4" />
                    درس جديد
                  </Button>
                </div>
              </div>

              {classContents.length > 0 ? (
                <ol className="rounded-3xl border border-border/70 bg-background/70 shadow-[0_4px_24px_-18px_color-mix(in_oklch,var(--foreground)_12%,transparent)]">
                  {classContents.map((content, index) => {
                    const Icon = CONTENT_TYPE_ICON[content.type];
                    const openUpward = index >= classContents.length - 2;
                    const questionCount = (
                      localQuestionsByContent[content.id] ?? []
                    ).length;
                    const questionPoints = (
                      localQuestionsByContent[content.id] ?? []
                    ).reduce((sum, q) => sum + q.points, 0);
                    const rowActions = (
                      <ListRowActions
                        items={[
                          {
                            key: "preview",
                            label: "معاينة",
                            icon: <Eye className="size-3.5" />,
                            onClick: () => setPreviewing(content),
                          },
                          {
                            key: "copy-link",
                            label: "نسخ رابط التعلم",
                            icon: <Copy className="size-3.5" />,
                            onClick: () => {
                              const url = `${window.location.origin}/portal/learning/${course.id}/${content.id}`;
                              void navigator.clipboard.writeText(url).then(
                                () => toast.success("تم نسخ رابط الدرس"),
                                () => toast.error("تعذر نسخ الرابط"),
                              );
                            },
                          },
                          ...(content.type === "exam"
                            ? [
                                {
                                  key: "questions",
                                  label: "إضافة سؤال",
                                  icon: <CircleHelp className="size-3.5" />,
                                  onClick: () => openQuestionDialog(content.id),
                                } satisfies KebabMenuItem,
                                {
                                  key: "answers",
                                  label: "الإجابات",
                                  icon: <CheckCircle2 className="size-3.5" />,
                                  href: `/dashboard/courses/${course.id}/exams/${content.id}`,
                                } satisfies KebabMenuItem,
                              ]
                            : []),
                          {
                            key: "edit",
                            label: "تعديل",
                            icon: <Pencil className="size-3.5" />,
                            onClick: () => openEdit(content),
                          },
                          {
                            key: "delete",
                            label: "حذف",
                            icon: <Trash2 className="size-3.5" />,
                            variant: "destructive",
                            onClick: () => setDeleting(content),
                          },
                        ]}
                        open={openMenuId === content.id}
                        onToggle={() =>
                          setOpenMenuId(
                            openMenuId === content.id ? null : content.id,
                          )
                        }
                        onClose={() => setOpenMenuId(null)}
                        menuPlacement={openUpward ? "up" : "down"}
                        ariaLabel="خيارات الدرس"
                      />
                    );
                    const rowMeta = (
                      <>
                        <span
                          className="mt-1 flex size-8 shrink-0 cursor-grab items-center justify-center rounded-xl text-muted-foreground active:cursor-grabbing"
                          aria-hidden
                          title="اسحب لإعادة الترتيب"
                        >
                          <GripVertical className="size-4" />
                        </span>
                        <span className="flex shrink-0 flex-col items-center gap-1 sm:mt-1 sm:flex-row sm:items-start sm:gap-3">
                          <span className="w-6 text-center font-kufam text-sm text-muted-foreground sm:mt-1">
                            {index + 1}
                          </span>
                          <span className="flex size-9 items-center justify-center rounded-full bg-primary/8 text-primary sm:size-10">
                            <Icon className="size-4" />
                          </span>
                        </span>
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <p className="text-lg leading-snug font-medium break-words text-foreground">
                              {content.title}
                            </p>
                            {content.type === "exam" && (
                              <Badge variant="muted">
                                {questionCount} سؤال
                              </Badge>
                            )}
                          </div>
                          <LessonMetaChips
                            author={content.author}
                            startDate={content.start_date}
                            endDate={content.end_date}
                            durationUnit={content.duration_unit}
                            durationAmount={content.duration_amount}
                          />
                          {content.content_url && (
                            <AttachmentLink
                              url={content.content_url}
                              action="فتح المصدر"
                            />
                          )}
                        </div>
                      </>
                    );

                    return (
                      <li
                        key={content.id}
                        draggable={!pending}
                        onDragStart={() => onLessonDragStart(content.id)}
                        onDragOver={(event) =>
                          onLessonDragOver(event, content.id)
                        }
                        onDrop={() => onLessonDrop(content.id)}
                        onDragEnd={onLessonDragEnd}
                        className={cn(
                          "border-b border-border/60 last:border-b-0",
                          openMenuId === content.id
                            ? "relative z-50"
                            : "relative z-0",
                          draggingLessonId === content.id && "opacity-60",
                          dragOverLessonId === content.id &&
                            draggingLessonId != null &&
                            draggingLessonId !== content.id &&
                            "bg-primary/5",
                        )}
                      >
                        {content.type === "exam" ? (
                          <details className="group">
                            <summary className="flex cursor-pointer list-none flex-wrap items-start gap-3 px-4 py-4 transition hover:bg-muted/40 sm:gap-4 sm:px-6 [&::-webkit-details-marker]:hidden">
                              {rowMeta}
                              <div
                                className="mt-1 flex shrink-0 items-center gap-2"
                                onClick={(event) => event.stopPropagation()}
                                onKeyDown={(event) => event.stopPropagation()}
                              >
                                {rowActions}
                                <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                              </div>
                            </summary>

                            <div className="space-y-3 border-t border-border/60 bg-muted/20 px-4 py-4 sm:px-6">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-kufam text-sm text-foreground">
                                  الأسئلة
                                  <Badge variant="muted" className="ms-2">
                                    {questionCount}
                                  </Badge>
                                </p>
                                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                  {questionCount > 1 && (
                                    <span>اسحب لإعادة الترتيب</span>
                                  )}
                                  <span>المجموع: {questionPoints} نقطة</span>
                                </div>
                              </div>
                              {questionCount > 0 ? (
                                <ol className="space-y-2">
                                  {(
                                    localQuestionsByContent[content.id] ?? []
                                  ).map((q, qIndex) => (
                                    <li
                                      key={q.id}
                                      draggable={!pending}
                                      onDragStart={(event) => {
                                        event.stopPropagation();
                                        onQuestionDragStart(q.id);
                                      }}
                                      onDragOver={(event) => {
                                        event.stopPropagation();
                                        onQuestionDragOver(event, q.id);
                                      }}
                                      onDrop={(event) =>
                                        onQuestionDrop(event, content.id, q.id)
                                      }
                                      onDragEnd={onQuestionDragEnd}
                                      className={cn(
                                        "flex items-center gap-2 rounded-2xl border bg-background px-2 py-2.5 shadow-sm transition sm:gap-3 sm:px-3",
                                        draggingQuestionId === q.id
                                          ? "border-primary/50 opacity-60"
                                          : dragOverQuestionId === q.id &&
                                              draggingQuestionId != null &&
                                              draggingQuestionId !== q.id
                                            ? "border-dashed border-primary bg-primary/5"
                                            : "border-border/70",
                                      )}
                                    >
                                      <span
                                        className="flex size-8 shrink-0 cursor-grab items-center justify-center rounded-xl text-muted-foreground active:cursor-grabbing"
                                        aria-hidden
                                        title="اسحب لإعادة الترتيب"
                                      >
                                        <GripVertical className="size-4" />
                                      </span>
                                      <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 font-kufam text-xs text-gold-800">
                                        {qIndex + 1}
                                      </span>
                                      <div className="min-w-0 flex-1 space-y-1">
                                        <p
                                          dir="rtl"
                                          className="line-clamp-2 text-start text-sm leading-6 text-foreground"
                                        >
                                          {q.question_text}
                                        </p>
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <Badge variant="muted">
                                            {
                                              EXAM_QUESTION_TYPE_LABELS[
                                                q.question_type
                                              ]
                                            }
                                          </Badge>
                                          <Badge variant="muted">
                                            {q.points === 0
                                              ? "بدون نقاط"
                                              : q.points === 1
                                                ? "نقطة"
                                                : q.points === 2
                                                  ? "نقطتان"
                                                  : `${q.points} نقاط`}
                                          </Badge>
                                          {q.is_optional && (
                                            <Badge variant="muted">
                                              اختياري
                                            </Badge>
                                          )}
                                          {isChoiceQuestionType(
                                            q.question_type,
                                          ) &&
                                            q.correct_option_ids.length ===
                                              0 && (
                                              <Badge variant="warning">
                                                بدون تصحيح آلي
                                              </Badge>
                                            )}
                                        </div>
                                      </div>
                                      <div className="flex shrink-0 items-center gap-1">
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon"
                                          className="size-8"
                                          disabled={pending}
                                          onClick={() =>
                                            openQuestionDialog(content.id, q)
                                          }
                                          aria-label="تعديل السؤال"
                                        >
                                          <Pencil className="size-4" />
                                        </Button>
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon"
                                          className="size-8 text-muted-foreground hover:text-destructive"
                                          disabled={pending}
                                          onClick={() => setDeletingQuestion(q)}
                                          aria-label="حذف السؤال"
                                        >
                                          <Trash2 className="size-4" />
                                        </Button>
                                      </div>
                                    </li>
                                  ))}
                                </ol>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => openQuestionDialog(content.id)}
                                  className="flex w-full flex-col items-center gap-1 rounded-2xl border border-dashed border-border px-3 py-6 text-center transition-colors hover:border-primary/40 hover:bg-primary/4"
                                >
                                  <Plus className="size-4 text-muted-foreground" />
                                  <span className="text-sm text-foreground">
                                    لا أسئلة بعد
                                  </span>
                                  <span className="text-xs text-muted-foreground">
                                    اضغط لإضافة أول سؤال
                                  </span>
                                </button>
                              )}
                            </div>
                          </details>
                        ) : (
                          <div className="flex flex-wrap items-start gap-3 px-4 py-4 sm:gap-4 sm:px-6">
                            {rowMeta}
                            {rowActions}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <EmptyState
                  icon={<Book />}
                  title="لا دروس في هذه الدفعة"
                  description="أضف مشاهدة أو استماع أو قراءة أو تقويماً. لا تظهر الدروس إلا لملتحقي هذه الدفعة."
                />
              )}
            </section>
          </SectionPanel>

          <SectionPanel id="class" tab="tasks" active={tab}>
            <ClassTasksPanel
              courseId={course.id}
              classId={selectedClassId}
              today={taskBoard.today}
              lessons={classContents.map((content) => ({
                id: content.id,
                title: content.title,
              }))}
              students={classEnrollments
                .filter((item) => item.status !== "dropped")
                .map((item) => ({
                  id: item.member.id,
                  name: item.member.name,
                }))}
              tasks={taskBoard.tasks}
              recentCompletions={taskBoard.recentCompletions}
              tasksWithCompletions={taskBoard.tasksWithCompletions}
              unavailable={taskBoard.unavailable}
            />
          </SectionPanel>

          <SectionPanel id="class" tab="participants" active={tab}>
            <ClassEnrollmentsPanel
              key={selectedClassId}
              courseId={course.id}
              courseTitle={course.title}
              groupGenders={(["male", "female"] as const).filter(
                (gender) =>
                  selectedClassId != null &&
                  Boolean(whatsappLinks[selectedClassId]?.[gender]),
              )}
              enrollments={classEnrollments}
              contents={classContents}
              completionRowsByEnrollment={completionRowsByEnrollment}
              today={taskBoard.today}
              pending={pending}
              canEnroll={selectedClassId != null}
              onEnroll={openEnrollModal}
            />
          </SectionPanel>

          <SectionPanel id="class" tab="ratings" active={tab}>
            <ClassRatingsPanel
              key={selectedClassId}
              enrollments={classEnrollments}
              ratings={classRatings}
            />
          </SectionPanel>
        </section>
      )}

      {examState && (
        <ExamQuestionsDialog
          key={`${examState.contentId}-${examState.question?.id ?? "new"}`}
          courseId={course.id}
          contentId={examState.contentId}
          contentTitle={examTitle}
          question={examState.question}
          nextOrder={(questionsByContent[examState.contentId] ?? []).length}
          onClose={() => setExamState(null)}
        />
      )}

      <ConfirmDeleteModal
        open={Boolean(deletingQuestion)}
        title="حذف السؤال"
        description={
          deletingQuestion ? `حذف «${deletingQuestion.question_text}»؟` : ""
        }
        confirmLabel="حذف"
        pending={pending}
        onCancel={() => !pending && setDeletingQuestion(null)}
        onConfirm={onDeleteQuestion}
      />

      <ConfirmDeleteModal
        open={Boolean(deleting)}
        title="حذف الدرس"
        description={deleting ? `حذف «${deleting.title}»؟` : ""}
        confirmLabel="حذف"
        pending={pending}
        onCancel={() => !pending && setDeleting(null)}
        onConfirm={onDeleteContent}
      />

      {previewing && (
        <FormDialog
          title={previewing.title}
          description={previewing.author || undefined}
          onClose={() => setPreviewing(null)}
          cancelLabel="إغلاق"
          maxWidthClassName="max-w-3xl"
        >
          {previewing.type === "watching" && previewing.content_url ? (
            <VideoViewer
              title={previewing.title}
              url={previewing.content_url}
              timestamps={previewing.metadata.timestamps ?? []}
            />
          ) : previewing.type === "listening" && previewing.content_url ? (
            <AudioViewer
              title={previewing.title}
              url={previewing.content_url}
            />
          ) : previewing.type === "reading" && previewing.content_url ? (
            <ReadingViewer
              title={previewing.title}
              url={previewing.content_url}
            />
          ) : previewing.type === "exam" ? (
            <div className="space-y-4">
              <p className="font-kufam text-lg text-foreground">
                أسئلة التقويم
              </p>
              {(questionsByContent[previewing.id] ?? []).length > 0 ? (
                <ol className="space-y-3">
                  {(questionsByContent[previewing.id] ?? []).map((q, index) => (
                    <li
                      key={q.id}
                      className="rounded-2xl border border-border/70 bg-background/70 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="font-medium text-foreground">
                          <span className="me-2 font-kufam text-sm text-muted-foreground">
                            {index + 1}.
                          </span>
                          {q.question_text}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant="muted">
                            {EXAM_QUESTION_TYPE_LABELS[q.question_type]}
                          </Badge>
                          <Badge variant="muted">
                            {q.points}{" "}
                            {q.points === 1
                              ? "نقطة"
                              : q.points === 2
                                ? "نقطتان"
                                : `${q.points} نقاط`}
                          </Badge>
                        </div>
                      </div>
                      {isChoiceQuestionType(q.question_type) ? (
                        <ul className="mt-3 space-y-1.5" dir="rtl">
                          {q.options.map((option) => {
                            const correct = q.correct_option_ids.includes(
                              option.id,
                            );
                            return (
                              <li
                                key={option.id}
                                className={`rounded-xl border px-3 py-2 text-start text-sm ${
                                  correct
                                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-900"
                                    : "border-border/70 text-foreground/75"
                                }`}
                              >
                                {option.text}
                                {correct && (
                                  <span className="ms-2 text-xs text-emerald-700">
                                    (صحيحة)
                                  </span>
                                )}
                              </li>
                            );
                          })}
                          {q.correct_option_ids.length === 0 && (
                            <li className="text-xs text-amber-800">
                              بدون إجابة صحيحة — لا يُحتسب في النقاط
                            </li>
                          )}
                        </ul>
                      ) : (
                        <p className="mt-3 text-xs text-muted-foreground">
                          إجابة نصية — تُراجع يدوياً لاحقاً
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                  لا أسئلة بعد لهذا التقويم.
                </p>
              )}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              لا يوجد محتوى للمعاينة. أضف رابطاً أولاً.
            </p>
          )}
        </FormDialog>
      )}

      {enrollOpen && selectedClassId && (
        <FormDialog
          title="إضافة ملتحق"
          description={`اختر عضواً لإضافته يدوياً إلى الدفعة ${selectedClassNumber}.`}
          onClose={() => {
            if (!pending) setEnrollOpen(false);
          }}
          onSubmit={onEnrollMember}
          pending={pending}
          submitLabel="إضافة"
          pendingLabel="جاري الإضافة…"
        >
          <div className="space-y-2">
            <Label htmlFor="enroll-member-search">بحث عن عضو</Label>
            <Input
              id="enroll-member-search"
              value={enrollQuery}
              onChange={(e) => setEnrollQuery(e.target.value)}
              placeholder="الاسم أو الهاتف أو 42…"
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="enroll-member" className={REQUIRED_MARK}>
              العضو
            </Label>
            <Select value={enrollMemberId} onValueChange={setEnrollMemberId}>
              <SelectTrigger id="enroll-member">
                <SelectValue placeholder="اختر عضواً…" />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {enrollCandidates.map((member) => (
                  <SelectItem key={member.id} value={String(member.id)}>
                    {[member.name, member.login, member.phone]
                      .filter(Boolean)
                      .join(" · ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {enrollCandidates.length === 0 && (
              <p className="text-xs text-muted-foreground">
                {members.length === 0
                  ? "لا أعضاء متاحون للقائمة."
                  : "لا أعضاء مطابقون، أو الجميع ملتحقون بهذه الدفعة."}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label id="enroll-role-label">الدور في الدفعة</Label>
            <div
              role="group"
              aria-labelledby="enroll-role-label"
              className="grid grid-cols-2 gap-2"
            >
              {(["participant", "supervisor"] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  aria-pressed={enrollClassRole === role}
                  onClick={() => setEnrollClassRole(role)}
                  className={cn(
                    "rounded-xl border px-3 py-2.5 text-sm transition",
                    enrollClassRole === role
                      ? role === "supervisor"
                        ? "border-amber-500/40 bg-amber-500/10 font-medium text-amber-900"
                        : "border-emerald-500/40 bg-emerald-500/10 font-medium text-emerald-900"
                      : "border-border text-muted-foreground hover:bg-muted/40",
                  )}
                >
                  {ENROLLMENT_CLASS_ROLE_LABELS[role]}
                </button>
              ))}
            </div>
          </div>
        </FormDialog>
      )}

      {modal && (
        <FormDialog
          title={editing ? "تعديل الدرس" : "درس جديد"}
          onClose={() => setModal(false)}
          onSubmit={onSubmitContent}
          pending={pending}
          submitLabel="حفظ"
          maxWidthClassName="max-w-lg"
        >
          <fieldset className="space-y-2">
            <legend
              className={cn("text-sm leading-none font-medium", REQUIRED_MARK)}
            >
              نوع الدرس
            </legend>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(CONTENT_TYPE_LABELS) as CourseContentType[]).map(
                (key) => {
                  const TypeIcon = CONTENT_TYPE_ICON[key];
                  const selected = type === key;
                  return (
                    <label
                      key={key}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                        selected
                          ? "border-primary/50 bg-primary/8 ring-1 ring-primary/20"
                          : "border-border bg-background hover:bg-muted/40",
                      )}
                    >
                      <input
                        type="radio"
                        name="lesson-type"
                        className="sr-only"
                        checked={selected}
                        onChange={() => setType(key)}
                      />
                      <span
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-lg",
                          selected
                            ? "bg-primary/15 text-primary"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        <TypeIcon className="size-4" />
                      </span>
                      <span className="min-w-0">
                        <span
                          className={cn(
                            "block text-sm font-medium",
                            selected ? "text-foreground" : "text-foreground/80",
                          )}
                        >
                          {CONTENT_TYPE_LABELS[key]}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {CONTENT_TYPE_HINT[key]}
                        </span>
                      </span>
                    </label>
                  );
                },
              )}
            </div>
          </fieldset>

          <div className="space-y-2">
            <Label htmlFor="lesson-title" className={REQUIRED_MARK}>
              العنوان
            </Label>
            <Input
              id="lesson-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: مقدمة في الموضوع"
              required
            />
          </div>

          {type !== "exam" && (
            <div className="space-y-2">
              <Label htmlFor="lesson-author">المؤلف</Label>
              <Input
                id="lesson-author"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="اختياري"
              />
            </div>
          )}

          {type !== "exam" && (
            <div className="space-y-2">
              <Label htmlFor="lesson-url" className={REQUIRED_MARK}>
                {type === "watching"
                  ? "رابط يوتيوب"
                  : type === "listening"
                    ? "رابط الصوت"
                    : "رابط PDF / Drive"}
              </Label>
              <Input
                id="lesson-url"
                dir="ltr"
                type="url"
                value={contentUrl}
                onChange={(e) => setContentUrl(e.target.value)}
                required
                placeholder="https://"
              />
            </div>
          )}

          <div className="space-y-3 rounded-2xl border border-border/70 bg-muted/20 p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <CalendarDays className="size-4 text-muted-foreground" />
              الجدولة
              <span className="text-xs font-normal text-muted-foreground">
                (اختياري)
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label
                  htmlFor="lesson-start-date"
                  className="text-xs text-muted-foreground"
                >
                  تاريخ البداية
                </Label>
                <Input
                  id="lesson-start-date"
                  type="date"
                  value={startDate}
                  max={endDate || undefined}
                  onChange={(event) => setStartDate(event.target.value)}
                  className="bg-background"
                />
              </div>
              <div className="space-y-1.5">
                <Label
                  htmlFor="lesson-end-date"
                  className="text-xs text-muted-foreground"
                >
                  تاريخ النهاية
                </Label>
                <Input
                  id="lesson-end-date"
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(event) => setEndDate(event.target.value)}
                  className="bg-background"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label
                htmlFor="lesson-duration"
                className="text-xs text-muted-foreground"
              >
                مدة الدرس
              </Label>
              <div className="flex items-stretch gap-2">
                <Input
                  id="lesson-duration"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={durationAmount}
                  onChange={(event) => setDurationAmount(event.target.value)}
                  placeholder="—"
                  className="w-24 [appearance:textfield] bg-background text-center [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <div
                  role="radiogroup"
                  aria-label="وحدة المدة"
                  className="grid flex-1 grid-cols-2 gap-1 rounded-xl border border-border bg-background p-1"
                >
                  {(
                    [
                      { value: "days", label: "أيام", icon: CalendarDays },
                      { value: "hours", label: "ساعات", icon: Clock },
                    ] as const
                  ).map((option) => {
                    const selected = durationUnit === option.value;
                    const UnitIcon = option.icon;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setDurationUnit(option.value)}
                        className={cn(
                          "flex items-center justify-center gap-1.5 rounded-lg text-sm transition",
                          selected
                            ? "bg-primary/10 font-medium text-gold-800"
                            : "text-muted-foreground hover:bg-muted/50",
                        )}
                      >
                        <UnitIcon className="size-3.5" />
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {type === "watching" && (
            <div className="space-y-2">
              <Label htmlFor="lesson-timestamps">الطوابع الزمنية</Label>
              <p className="text-xs text-muted-foreground">
                سطر لكل طابع بالصيغة: الثواني|العنوان
              </p>
              <Textarea
                id="lesson-timestamps"
                rows={4}
                value={timestampsText}
                onChange={(e) => setTimestampsText(e.target.value)}
                className="font-mono text-sm"
                placeholder={"0|المقدمة\n120|الفكرة الأولى"}
                dir="ltr"
              />
            </div>
          )}
        </FormDialog>
      )}
    </div>
  );
}
