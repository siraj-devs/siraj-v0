import { ExamGradebook } from "@/components/courses/exam-gradebook";
import {
  getCourseById,
  getCourseContentById,
  getCourseEnrollments,
  getExamQuestions,
  getExamSubmissions,
} from "@/lib/courses";
import { gateDashboardPage } from "@/lib/dashboard-gate";
import { notFound, redirect } from "next/navigation";

export default async function ExamAnswersPage({
  params,
}: {
  params: Promise<{ id: string; contentId: string }>;
}) {
  const { canEdit } = await gateDashboardPage("/dashboard/courses");
  if (!canEdit) redirect("/dashboard/courses");

  const { id: rawId, contentId: rawContent } = await params;
  const courseId = Number(rawId);
  const contentId = Number(rawContent);
  if (!Number.isFinite(courseId) || !Number.isFinite(contentId)) notFound();

  const [course, content] = await Promise.all([
    getCourseById(courseId),
    getCourseContentById(contentId),
  ]);
  if (
    !course ||
    !content ||
    content.course_id !== courseId ||
    content.type !== "exam"
  ) {
    notFound();
  }

  const [questions, submissions, enrollments] = await Promise.all([
    getExamQuestions(contentId),
    getExamSubmissions(contentId),
    getCourseEnrollments(courseId),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col py-6 pb-16 md:py-10">
      <ExamGradebook
        courseId={courseId}
        courseTitle={course.title}
        title={content.title}
        contentId={contentId}
        questions={questions}
        submissions={submissions}
        enrollments={enrollments}
      />
    </div>
  );
}
