"use server";

import {
  canAccessCourse,
  getAllCoursesForDashboard,
  getCompletedContentIds,
  getCourseAcl,
  getCourseById,
  getCourseClasses,
  getCourseContentById,
  getCourseContents,
  getEnrollment,
  getEnrollmentForClass,
  getExamQuestions,
  getExamSubmissions,
  getMyCourseRating,
  getPublishedCourses,
  replaceCourseAcl,
} from "@/lib/courses";
import type {
  CourseContentType,
  CourseVisibility,
  CourseWithMeta,
  Enrollment,
  EnrollmentClassRole,
  EnrollmentWhatsappStatus,
  ExamOption,
  ExamQuestionType,
  VideoTimestamp,
} from "@/lib/course-types";
import {
  computeAutoPoints,
  computeExamScorePercent,
  isAutoGradableQuestion,
  isChoiceQuestionType,
  isEnrollmentWhatsappStatus,
  isTextQuestionType,
  lessonProgress,
  needsManualGrade,
  type ExamQuestion,
} from "@/lib/course-types";
import { getMemberForSession, isMemberProfileComplete } from "@/lib/members";
import type { MemberRole } from "@/lib/member-role";
import { MEMBER_ROLE_ORDER } from "@/lib/member-role";
import type { MemberGender } from "@/lib/profile-fields";
import { getSession } from "@/lib/session";
import { requirePageAccess, requirePageEdit } from "@/lib/auth-guards";
import {
  hasLearningStarted,
  hasLessonStarted,
  parseDateOnly,
  pickOpenClass,
  type DurationUnit,
} from "@/lib/course-schedule";
import { classSupervisorPath } from "@/lib/learning-paths";
import { createClient } from "@/lib/supabase/server";
import { needsPhoneVerification } from "@/lib/whatsapp/config";
import {
  parseWhatsappGroupLink,
  type ClassWhatsappLinks,
} from "@/lib/whatsapp-group-link";
import { revalidatePath } from "next/cache";

async function learningBlockedReason(enrollment: Enrollment) {
  if (!enrollment.class_id) return "يبدأ التعلم في تاريخ بداية الدفعة";
  const classes = await getCourseClasses(enrollment.course_id);
  const courseClass = classes.find((item) => item.id === enrollment.class_id);
  if (!courseClass || !hasLearningStarted(courseClass.learning_starts_at)) {
    return "يبدأ التعلم في تاريخ بداية الدفعة";
  }
  return null;
}

function revalidateCoursePaths(courseId?: number) {
  revalidatePath("/courses");
  revalidatePath("/dashboard/courses");
  if (courseId) {
    revalidatePath(`/courses/${courseId}`);
    revalidatePath(`/portal/learning`);
    revalidatePath(`/portal/learning/${courseId}`);
    revalidatePath(`/dashboard/courses/${courseId}`);
  }
}

function parseVisibility(value: FormDataEntryValue | null): CourseVisibility {
  return value === "private" ? "private" : "public";
}

function parseAclFromForm(formData: FormData) {
  const roles = formData
    .getAll("allowed_roles")
    .map((v) => String(v))
    .filter((role): role is MemberRole =>
      (MEMBER_ROLE_ORDER as readonly string[]).includes(role),
    );
  const memberIds = formData
    .getAll("allowed_member_ids")
    .map((v) => Number(v))
    .filter((id) => Number.isFinite(id) && id > 0);
  return { roles, memberIds };
}

async function uploadCourseFile(
  file: File,
  folder: string,
): Promise<string | null> {
  if (!file || file.size === 0) return null;

  const ext = file.name.split(".").pop() || "bin";
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const supabase = await createClient();
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error } = await supabase.storage.from("courses").upload(path, buffer, {
    contentType: file.type || "application/octet-stream",
    upsert: false,
  });

  if (error) {
    console.error("Error uploading course file:", error);
    throw new Error("تعذر رفع الملف");
  }

  const { data } = supabase.storage.from("courses").getPublicUrl(path);
  return data.publicUrl;
}

export async function listPublishedCourses() {
  return getPublishedCourses();
}

export async function listCoursesForDashboard(): Promise<CourseWithMeta[]> {
  await requirePageAccess("/dashboard/courses");
  return getAllCoursesForDashboard();
}

export async function createCourse(formData: FormData): Promise<
  { success: true; id: number } | { success: false; error: string }
> {
  try {
    const { member } = await requirePageEdit("/dashboard/courses");

    const title = String(formData.get("title") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    const is_published = formData.get("is_published") !== "false";
    const visibility = parseVisibility(formData.get("visibility"));
    const acl = parseAclFromForm(formData);
    const imageFile = formData.get("thumbnail");

    if (!title) return { success: false, error: "العنوان مطلوب" };

    let thumbnail_url: string | null = null;
    if (imageFile instanceof File && imageFile.size > 0) {
      thumbnail_url = await uploadCourseFile(imageFile, "thumbnails");
    }

    const supabase = await createClient();
    const { data: maxOrderRow } = await supabase
      .from("courses")
      .select("order_sequence")
      .order("order_sequence", { ascending: false })
      .limit(1)
      .maybeSingle();
    const nextOrder =
      Number(maxOrderRow?.order_sequence) >= 0
        ? Number(maxOrderRow?.order_sequence) + 1
        : 0;

    const { data, error } = await supabase
      .from("courses")
      .insert({
        title,
        description: description || null,
        is_published,
        visibility,
        owner_id: member.id,
        thumbnail_url,
        order_sequence: nextOrder,
      })
      .select("id")
      .single();

    if (error || !data) {
      console.error("Error creating course:", error);
      return { success: false, error: "تعذر إنشاء الدورة" };
    }

    if (visibility === "private") {
      const aclResult = await replaceCourseAcl(data.id, acl);
      if (!aclResult.success) return aclResult;
    }

    revalidateCoursePaths(data.id);
    return { success: true, id: data.id };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "غير مصرح",
    };
  }
}

export async function updateCourse(formData: FormData): Promise<
  { success: true } | { success: false; error: string }
> {
  try {
    await requirePageEdit("/dashboard/courses");

    const id = Number(formData.get("id"));
    const title = String(formData.get("title") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    const is_published = formData.get("is_published") !== "false";
    const visibility = parseVisibility(formData.get("visibility"));
    const acl = parseAclFromForm(formData);
    const imageFile = formData.get("thumbnail");

    if (!id || !Number.isFinite(id))
      return { success: false, error: "معرّف غير صالح" };
    if (!title) return { success: false, error: "العنوان مطلوب" };

    const payload: Record<string, unknown> = {
      title,
      description: description || null,
      is_published,
      visibility,
      updated_at: new Date().toISOString(),
    };

    if (imageFile instanceof File && imageFile.size > 0) {
      payload.thumbnail_url = await uploadCourseFile(imageFile, "thumbnails");
    }

    const supabase = await createClient();
    const { error } = await supabase.from("courses").update(payload).eq("id", id);

    if (error) {
      console.error("Error updating course:", error);
      return { success: false, error: "تعذر تحديث الدورة" };
    }

    const aclResult = await replaceCourseAcl(
      id,
      visibility === "private" ? acl : { roles: [], memberIds: [] },
    );
    if (!aclResult.success) return aclResult;

    revalidateCoursePaths(id);
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "غير مصرح",
    };
  }
}

export async function deleteCourse(
  id: number,
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await requirePageEdit("/dashboard/courses");
    if (!id || !Number.isFinite(id))
      return { success: false, error: "معرّف غير صالح" };

    const supabase = await createClient();
    const { error } = await supabase.from("courses").delete().eq("id", id);

    if (error) {
      console.error("Error deleting course:", error);
      return { success: false, error: "تعذر حذف الدورة" };
    }

    revalidateCoursePaths(id);
    return { success: true };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}

export async function reorderCourses(input: {
  ordered_ids: number[];
}): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await requirePageEdit("/dashboard/courses");

    const ordered_ids = input.ordered_ids
      .map((id) => Number(id))
      .filter((id) => Number.isFinite(id) && id > 0);

    if (ordered_ids.length === 0) {
      return { success: false, error: "لا دورات لإعادة الترتيب" };
    }

    const supabase = await createClient();
    const { data: existing, error: fetchError } = await supabase
      .from("courses")
      .select("id");

    if (fetchError) {
      console.error("Error loading courses for reorder:", fetchError);
      return { success: false, error: "تعذر تحديث ترتيب الدورات" };
    }

    const existingIds = new Set((existing ?? []).map((row) => Number(row.id)));
    if (
      ordered_ids.length !== existingIds.size ||
      ordered_ids.some((id) => !existingIds.has(id))
    ) {
      return { success: false, error: "ترتيب الدورات غير صالح" };
    }

    const updates = await Promise.all(
      ordered_ids.map((id, index) =>
        supabase
          .from("courses")
          .update({
            order_sequence: index,
            updated_at: new Date().toISOString(),
          })
          .eq("id", id),
      ),
    );

    if (updates.some((result) => result.error)) {
      console.error(
        "Error reordering courses:",
        updates.find((result) => result.error)?.error,
      );
      return { success: false, error: "تعذر تحديث ترتيب الدورات" };
    }

    revalidatePath("/dashboard/courses");
    revalidatePath("/courses");
    return { success: true };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}

/** Edit a participant's class role and WhatsApp status. Course managers only. */
export async function updateEnrollmentDetails(input: {
  course_id: number;
  enrollment_id: number;
  class_role?: EnrollmentClassRole;
  whatsapp_status?: EnrollmentWhatsappStatus;
}): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await requirePageEdit("/dashboard/courses");

    const courseId = Number(input.course_id);
    const enrollmentId = Number(input.enrollment_id);
    if (!Number.isFinite(courseId) || !Number.isFinite(enrollmentId)) {
      return { success: false, error: "بيانات غير صالحة" };
    }
    if (
      input.class_role !== undefined &&
      input.class_role !== "participant" &&
      input.class_role !== "supervisor"
    ) {
      return { success: false, error: "دور غير صالح" };
    }
    if (
      input.whatsapp_status !== undefined &&
      !isEnrollmentWhatsappStatus(input.whatsapp_status)
    ) {
      return { success: false, error: "حالة المجموعة غير صالحة" };
    }
    if (input.class_role === undefined && input.whatsapp_status === undefined) {
      return { success: false, error: "لا تغييرات للحفظ" };
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("enrollments")
      .update({
        ...(input.class_role !== undefined && { class_role: input.class_role }),
        ...(input.whatsapp_status !== undefined && {
          whatsapp_status: input.whatsapp_status,
        }),
        updated_at: new Date().toISOString(),
      })
      .eq("id", enrollmentId)
      .eq("course_id", courseId)
      .select("class_id")
      .maybeSingle();

    if (error) {
      console.error("Error updating enrollment:", error);
      return { success: false, error: "تعذر تحديث بيانات الملتحق" };
    }
    if (!data) return { success: false, error: "الملتحق غير موجود" };

    revalidateCoursePaths(courseId);
    if (data.class_id != null) {
      revalidatePath(classSupervisorPath(courseId, data.class_id as number));
    }
    return { success: true };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}

const MAX_WHATSAPP_UPDATES = 300;

/**
 * Set the WhatsApp group status of one or more participants of a course.
 * - Course managers (edit on /dashboard/courses): anyone in the course.
 * - Class supervisors: only their own class, and only members they supervise
 *   (same gender, as on the supervisor page).
 * If any participant is not allowed, nothing is changed.
 */
export async function updateWhatsappStatuses(input: {
  course_id: number;
  enrollment_ids: number[];
  whatsapp_status: EnrollmentWhatsappStatus;
  /** Change only those still at this status, e.g. so "invited" never undoes a newer one. */
  only_from?: EnrollmentWhatsappStatus;
}): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const courseId = Number(input.course_id);
    const ids = [...new Set(input.enrollment_ids.map(Number))];
    if (
      !Number.isInteger(courseId) ||
      ids.length === 0 ||
      !ids.every(Number.isInteger)
    ) {
      return { success: false, error: "بيانات غير صالحة" };
    }
    if (ids.length > MAX_WHATSAPP_UPDATES) {
      return {
        success: false,
        error: `يمكن تحديث ${MAX_WHATSAPP_UPDATES} ملتحق كحد أقصى في المرة`,
      };
    }
    if (
      !isEnrollmentWhatsappStatus(input.whatsapp_status) ||
      (input.only_from !== undefined &&
        !isEnrollmentWhatsappStatus(input.only_from))
    ) {
      return { success: false, error: "حالة المجموعة غير صالحة" };
    }

    const session = await getSession();
    const member = session ? await getMemberForSession(session) : null;
    if (!member) return { success: false, error: "غير مصرح" };

    const supabase = await createClient();
    const { data: targets, error: targetsError } = await supabase
      .from("enrollments")
      .select("id, class_id, members ( gender )")
      .eq("course_id", courseId)
      .in("id", ids);
    if (targetsError) {
      console.error("Error fetching enrollments:", targetsError);
      return { success: false, error: "تعذر تحديث حالة واتساب" };
    }
    if (targets.length !== ids.length) {
      return { success: false, error: "الملتحق غير موجود" };
    }
    const classIds = [
      ...new Set(targets.map((row) => row.class_id as number | null)),
    ];

    const canManage = await requirePageEdit("/dashboard/courses").then(
      () => true,
      () => false,
    );
    if (!canManage) {
      const [classId] = classIds;
      if (classIds.length !== 1 || classId == null) {
        return { success: false, error: "غير مصرح" };
      }
      const supervising = await getEnrollmentForClass(member.id, classId);
      const sameGender = targets.every((row) => {
        const target = Array.isArray(row.members)
          ? row.members[0]
          : row.members;
        return (
          (target as { gender?: string | null } | null)?.gender ===
          member.gender
        );
      });
      if (
        !supervising ||
        supervising.course_id !== courseId ||
        supervising.class_role !== "supervisor" ||
        supervising.status === "dropped" ||
        !sameGender
      ) {
        return { success: false, error: "غير مصرح" };
      }
    }

    let update = supabase
      .from("enrollments")
      .update({
        whatsapp_status: input.whatsapp_status,
        updated_at: new Date().toISOString(),
      })
      .eq("course_id", courseId)
      .in("id", ids);
    if (input.only_from !== undefined) {
      update = update.eq("whatsapp_status", input.only_from);
    }
    const { error } = await update;
    if (error) {
      console.error("Error updating WhatsApp statuses:", error);
      return { success: false, error: "تعذر تحديث حالة واتساب" };
    }

    revalidateCoursePaths(courseId);
    for (const classId of classIds) {
      if (classId != null) {
        revalidatePath(classSupervisorPath(courseId, classId));
      }
    }
    return { success: true };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}

/** Owner/editor enrolls a club member into a specific class (even if registration is closed). */
export async function enrollMemberInClass(input: {
  course_id: number;
  class_id: number;
  member_id: number;
  class_role?: "participant" | "supervisor";
}): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await requirePageEdit("/dashboard/courses");

    const courseId = Number(input.course_id);
    const classId = Number(input.class_id);
    const memberId = Number(input.member_id);
    const classRole =
      input.class_role === "supervisor" ? "supervisor" : "participant";

    if (!Number.isFinite(courseId) || !Number.isFinite(classId) || !Number.isFinite(memberId)) {
      return { success: false, error: "بيانات غير صالحة" };
    }

    const course = await getCourseById(courseId);
    if (!course) return { success: false, error: "الدورة غير موجودة" };

    const classes = await getCourseClasses(courseId);
    const courseClass = classes.find((item) => item.id === classId);
    if (!courseClass) return { success: false, error: "الدفعة غير موجودة" };

    const existing = await getEnrollmentForClass(memberId, classId);
    if (existing) {
      return { success: false, error: "هذا العضو ملتحق بهذه الدفعة مسبقاً" };
    }

    const supabase = await createClient();
    const { data: memberRow, error: memberError } = await supabase
      .from("members")
      .select("id")
      .eq("id", memberId)
      .maybeSingle();
    if (memberError || !memberRow) {
      return { success: false, error: "العضو غير موجود" };
    }

    const { error } = await supabase.from("enrollments").insert({
      member_id: memberId,
      course_id: courseId,
      class_id: classId,
      progress_percentage: 0,
      status: "active",
      class_role: classRole,
    });

    if (error) {
      console.error("Error enrolling member in class:", error);
      if (error.code === "23505") {
        return { success: false, error: "هذا العضو ملتحق بهذه الدفعة مسبقاً" };
      }
      return { success: false, error: "تعذر إضافة الملتحق" };
    }

    revalidateCoursePaths(courseId);
    return { success: true };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}

export async function upsertCourseContent(input: {
  id?: number;
  course_id: number;
  type: CourseContentType;
  title: string;
  author?: string | null;
  content_url?: string | null;
  order_sequence?: number;
  duration_unit?: DurationUnit | null;
  duration_amount?: number | null;
  start_date?: string | null;
  end_date?: string | null;
  timestamps?: VideoTimestamp[];
  class_id?: number;
}): Promise<{ success: true; id: number } | { success: false; error: string }> {
  try {
    await requirePageEdit("/dashboard/courses");

    const title = input.title.trim();
    const author = input.author?.trim() || null;
    const content_url = input.content_url?.trim() || null;
    const duration_unit = input.duration_unit ?? null;
    const duration_amount =
      duration_unit && input.duration_amount && input.duration_amount > 0
        ? Math.floor(input.duration_amount)
        : null;
    const startRaw = input.start_date?.trim() || "";
    const endRaw = input.end_date?.trim() || "";
    const start_date = startRaw ? parseDateOnly(startRaw) : null;
    const end_date = endRaw ? parseDateOnly(endRaw) : null;

    if (!title) return { success: false, error: "عنوان الدرس مطلوب" };
    if (input.type !== "exam" && !content_url) {
      return { success: false, error: "رابط المحتوى مطلوب" };
    }
    if (duration_unit && !duration_amount) {
      return { success: false, error: "أدخل مدة الدرس" };
    }
    if (startRaw && !start_date) {
      return { success: false, error: "تاريخ بداية الدرس غير صالح" };
    }
    if (endRaw && !end_date) {
      return { success: false, error: "تاريخ نهاية الدرس غير صالح" };
    }
    if (start_date && end_date && start_date > end_date) {
      return {
        success: false,
        error: "تاريخ بداية الدرس يجب أن يسبق تاريخ النهاية أو يساويه",
      };
    }

    const metadata =
      input.type === "watching"
        ? { timestamps: input.timestamps ?? [] }
        : {};

    const supabase = await createClient();
    if (input.id) {
      const { error } = await supabase
        .from("course_contents")
        .update({
          type: input.type,
          title,
          author,
          content_url,
          order_sequence: input.order_sequence ?? 0,
          duration_unit: duration_amount ? duration_unit : null,
          duration_amount,
          start_date,
          end_date,
          metadata,
          updated_at: new Date().toISOString(),
        })
        .eq("id", input.id);

      if (error) {
        console.error("Error updating content:", error);
        return { success: false, error: "تعذر تحديث الدرس" };
      }
      revalidateCoursePaths(input.course_id);
      return { success: true, id: input.id };
    }

    if (!input.class_id) {
      return { success: false, error: "اختر الدفعة التي ينتمي إليها الدرس" };
    }

    const { data, error } = await supabase
      .from("course_contents")
      .insert({
        course_id: input.course_id,
        class_id: input.class_id,
        type: input.type,
        title,
        author,
        content_url,
        order_sequence: input.order_sequence ?? 0,
        duration_unit: duration_amount ? duration_unit : null,
        duration_amount,
        start_date,
        end_date,
        metadata,
      })
      .select("id")
      .single();

    if (error || !data) {
      console.error("Error creating content:", error);
      return { success: false, error: "تعذر إضافة الدرس" };
    }

    revalidateCoursePaths(input.course_id);
    return { success: true, id: data.id };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "غير مصرح",
    };
  }
}

export async function reorderCourseContents(input: {
  course_id: number;
  class_id: number;
  ordered_ids: number[];
}): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await requirePageEdit("/dashboard/courses");

    const ordered_ids = input.ordered_ids
      .map((id) => Number(id))
      .filter((id) => Number.isFinite(id) && id > 0);

    if (ordered_ids.length === 0) {
      return { success: false, error: "لا دروس لإعادة الترتيب" };
    }

    const supabase = await createClient();
    const { data: existing, error: fetchError } = await supabase
      .from("course_contents")
      .select("id")
      .eq("course_id", input.course_id)
      .eq("class_id", input.class_id);

    if (fetchError) {
      console.error("Error loading course contents for reorder:", fetchError);
      return { success: false, error: "تعذر تحديث ترتيب الدروس" };
    }

    const existingIds = new Set((existing ?? []).map((row) => Number(row.id)));
    if (
      ordered_ids.length !== existingIds.size ||
      ordered_ids.some((id) => !existingIds.has(id))
    ) {
      return { success: false, error: "ترتيب الدروس غير صالح" };
    }

    const updates = await Promise.all(
      ordered_ids.map((id, index) =>
        supabase
          .from("course_contents")
          .update({
            order_sequence: index,
            updated_at: new Date().toISOString(),
          })
          .eq("id", id)
          .eq("course_id", input.course_id)
          .eq("class_id", input.class_id),
      ),
    );

    if (updates.some((result) => result.error)) {
      console.error(
        "Error reordering course contents:",
        updates.find((result) => result.error)?.error,
      );
      return { success: false, error: "تعذر تحديث ترتيب الدروس" };
    }

    revalidateCoursePaths(input.course_id);
    return { success: true };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}

export async function deleteCourseContent(
  id: number,
  courseId: number,
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await requirePageEdit("/dashboard/courses");
    const supabase = await createClient();
    const { error } = await supabase.from("course_contents").delete().eq("id", id);
    if (error) {
      console.error("Error deleting content:", error);
      return { success: false, error: "تعذر حذف الدرس" };
    }
    revalidateCoursePaths(courseId);
    return { success: true };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}

export async function upsertExamQuestion(input: {
  id?: number;
  content_id: number;
  course_id: number;
  question_text: string;
  question_type: ExamQuestionType;
  options?: ExamOption[];
  correct_option_ids?: string[];
  allow_multiple?: boolean;
  is_optional?: boolean;
  points?: number;
  order_sequence?: number;
}): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await requirePageEdit("/dashboard/courses");

    const question_text = input.question_text.trim();
    if (!question_text) return { success: false, error: "نص السؤال مطلوب" };

    const parsedPoints = Number(input.points);
    const points = Number.isFinite(parsedPoints)
      ? Math.max(0, Math.floor(parsedPoints))
      : 1;
    const choice = isChoiceQuestionType(input.question_type);
    const text = isTextQuestionType(input.question_type);
    if (!choice && !text) {
      return { success: false, error: "نوع السؤال غير صالح" };
    }

    const options = choice
      ? (input.options ?? []).filter((o) => o.text.trim())
      : [];
    if (choice && options.length < 2) {
      return { success: false, error: "خيارات الإجابة مطلوبة" };
    }

    const optionIds = new Set(options.map((o) => o.id));
    let correct_option_ids = (input.correct_option_ids ?? []).filter((id) =>
      optionIds.has(id),
    );

    const allow_multiple =
      input.question_type === "multiple_choice" &&
      (Boolean(input.allow_multiple) || correct_option_ids.length > 1);

    if (input.question_type === "true_false" && correct_option_ids.length > 1) {
      correct_option_ids = correct_option_ids.slice(0, 1);
    }

    if (
      !allow_multiple &&
      input.question_type === "multiple_choice" &&
      correct_option_ids.length > 1
    ) {
      correct_option_ids = correct_option_ids.slice(0, 1);
    }

    const supabase = await createClient();
    const payload = {
      content_id: input.content_id,
      question_text,
      question_type: input.question_type,
      options,
      correct_option_id: correct_option_ids[0] ?? null,
      correct_option_ids,
      allow_multiple,
      is_optional: Boolean(input.is_optional),
      points,
      order_sequence: input.order_sequence ?? 0,
    };

    const { error } = input.id
      ? await supabase.from("exam_questions").update(payload).eq("id", input.id)
      : await supabase.from("exam_questions").insert(payload);

    if (error) {
      console.error("Error saving exam question:", error);
      return { success: false, error: "تعذر حفظ السؤال" };
    }

    revalidateCoursePaths(input.course_id);
    return { success: true };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}

export async function deleteExamQuestion(
  id: number,
  courseId: number,
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await requirePageEdit("/dashboard/courses");
    const supabase = await createClient();
    const { error } = await supabase.from("exam_questions").delete().eq("id", id);
    if (error) return { success: false, error: "تعذر حذف السؤال" };
    revalidateCoursePaths(courseId);
    return { success: true };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}

export async function reorderExamQuestions(input: {
  course_id: number;
  content_id: number;
  ordered_ids: number[];
}): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await requirePageEdit("/dashboard/courses");

    const ordered_ids = input.ordered_ids
      .map((id) => Number(id))
      .filter((id) => Number.isFinite(id) && id > 0);

    if (ordered_ids.length === 0) {
      return { success: false, error: "لا أسئلة لإعادة الترتيب" };
    }

    const supabase = await createClient();
    const { data: existing, error: fetchError } = await supabase
      .from("exam_questions")
      .select("id")
      .eq("content_id", input.content_id);

    if (fetchError) {
      console.error("Error loading exam questions for reorder:", fetchError);
      return { success: false, error: "تعذر تحديث ترتيب الأسئلة" };
    }

    const existingIds = new Set((existing ?? []).map((row) => Number(row.id)));
    if (
      ordered_ids.length !== existingIds.size ||
      ordered_ids.some((id) => !existingIds.has(id))
    ) {
      return { success: false, error: "ترتيب الأسئلة غير صالح" };
    }

    const updates = await Promise.all(
      ordered_ids.map((id, index) =>
        supabase
          .from("exam_questions")
          .update({ order_sequence: index })
          .eq("id", id)
          .eq("content_id", input.content_id),
      ),
    );

    if (updates.some((result) => result.error)) {
      console.error(
        "Error reordering exam questions:",
        updates.find((result) => result.error)?.error,
      );
      return { success: false, error: "تعذر تحديث ترتيب الأسئلة" };
    }

    revalidateCoursePaths(input.course_id);
    return { success: true };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}

export async function enrollInCourse(
  courseId: number,
): Promise<
  | { success: true; enrollment: Enrollment }
  | {
      success: false;
      error: string;
      code?:
        | "unauthenticated"
        | "not_member"
        | "incomplete_profile"
        | "unverified_phone"
        | "closed"
        | "unpublished"
        | "forbidden";
    }
> {
  try {
    const session = await getSession();
    if (!session) {
      return {
        success: false,
        error: "يجب تسجيل الدخول أولاً",
        code: "unauthenticated",
      };
    }

    const member = await getMemberForSession(session);
    if (!member) {
      return {
        success: false,
        error: "أكمل ملفك الشخصي قبل الالتحاق",
        code: "incomplete_profile",
      };
    }
    if (!isMemberProfileComplete(member)) {
      return {
        success: false,
        error: "أكمل ملفك الشخصي قبل الالتحاق",
        code: "incomplete_profile",
      };
    }

    const course = await getCourseById(courseId);
    if (!course || !course.is_published) {
      return {
        success: false,
        error: "الدورة غير متاحة",
        code: "unpublished",
      };
    }

    const acl = await getCourseAcl(courseId);
    if (!canAccessCourse(course, member, acl)) {
      return {
        success: false,
        error: "ليست لديك صلاحية للالتحاق بهذه الدورة",
        code: "forbidden",
      };
    }

    const classes = await getCourseClasses(courseId);
    const joinClass = pickOpenClass(classes);
    if (!joinClass) {
      return {
        success: false,
        error: "لا توجد دفعة للالتحاق حالياً",
        code: "closed",
      };
    }

    const existingInClass = await getEnrollmentForClass(
      member.id,
      joinClass.id,
    );
    if (existingInClass) {
      return { success: true, enrollment: existingInClass };
    }

    if (needsPhoneVerification(member)) {
      return {
        success: false,
        error: "وثّق رقم هاتفك قبل الالتحاق",
        code: "unverified_phone",
      };
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("enrollments")
      .insert({
        member_id: member.id,
        course_id: courseId,
        class_id: joinClass.id,
        progress_percentage: 0,
        status: "active",
        class_role: "participant",
      })
      .select(
        "id, member_id, course_id, class_id, progress_percentage, status, class_role, created_at, updated_at",
      )
      .single();

    if (error || !data) {
      console.error("Error enrolling:", error);
      return { success: false, error: "تعذر الالتحاق بالدورة" };
    }

    revalidateCoursePaths(courseId);
    return {
      success: true,
      enrollment: {
        id: data.id as number,
        member_id: data.member_id as number,
        course_id: data.course_id as number,
        class_id: (data.class_id as number | null) ?? joinClass.id,
        progress_percentage: Number(data.progress_percentage) || 0,
        status: data.status as Enrollment["status"],
        class_role:
          data.class_role === "supervisor" ? "supervisor" : "participant",
        whatsapp_status: "not_invited",
        created_at: data.created_at as string,
        updated_at: data.updated_at as string,
      },
    };
  } catch {
    return { success: false, error: "حدث خطأ غير متوقع" };
  }
}

export async function unenrollFromCourse(
  courseId: number,
  classId?: number | null,
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const session = await getSession();
    if (!session) return { success: false, error: "غير مصرح" };

    const member = await getMemberForSession(session);
    if (!member) return { success: false, error: "يجب أن تكون عضواً في النادي" };

    const enrollment =
      classId != null
        ? await getEnrollmentForClass(member.id, classId)
        : await getEnrollment(member.id, courseId);
    if (!enrollment || enrollment.course_id !== courseId) {
      return { success: false, error: "لست ملتحقاً بهذه الدفعة" };
    }

    if (enrollment.class_id) {
      const classes = await getCourseClasses(courseId);
      const courseClass = classes.find((item) => item.id === enrollment.class_id);
      if (courseClass && hasLearningStarted(courseClass.learning_starts_at)) {
        return {
          success: false,
          error: "لا يمكن إلغاء الالتحاق بعد بداية التعلم",
        };
      }
    }

    const supabase = await createClient();
    const { error } = await supabase
      .from("enrollments")
      .delete()
      .eq("id", enrollment.id)
      .eq("member_id", member.id);

    if (error) {
      console.error("Error unenrolling from course:", error);
      return { success: false, error: "تعذر إلغاء الالتحاق بالدورة" };
    }

    revalidateCoursePaths(courseId);
    return { success: true };
  } catch {
    return { success: false, error: "حدث خطأ غير متوقع" };
  }
}

async function recalculateProgress(enrollmentId: number, courseId: number) {
  const supabase = await createClient();
  const { data: enrollment } = await supabase
    .from("enrollments")
    .select("class_id")
    .eq("id", enrollmentId)
    .maybeSingle();
  const contents = await getCourseContents(
    courseId,
    (enrollment?.class_id as number | null) ?? null,
  );
  const completed = await getCompletedContentIds(enrollmentId);
  const progress = lessonProgress(completed.size, contents.length);

  const status = progress >= 100 ? "completed" : "active";
  await supabase
    .from("enrollments")
    .update({
      progress_percentage: progress,
      status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", enrollmentId);

  return progress;
}

export async function markContentComplete(
  courseId: number,
  contentId: number,
): Promise<{ success: true; progress: number } | { success: false; error: string }> {
  try {
    const session = await getSession();
    if (!session) return { success: false, error: "غير مصرح" };

    const member = await getMemberForSession(session);
    if (!member) return { success: false, error: "يجب أن تكون عضواً في النادي" };

    const content = await getCourseContentById(contentId);
    if (!content || content.course_id !== courseId || content.class_id == null) {
      return { success: false, error: "هذا الدرس لا ينتمي إلى دفعتك" };
    }

    const enrollment = await getEnrollmentForClass(member.id, content.class_id);
    if (!enrollment) return { success: false, error: "لست ملتحقاً بهذه الدفعة" };
    if (content.type === "exam") {
      return {
        success: false,
        error: "يُكمل التقويم بعد التقييم، وليس يدوياً",
      };
    }
    const blocked = await learningBlockedReason(enrollment);
    if (blocked) return { success: false, error: blocked };
    if (!hasLessonStarted(content)) {
      return { success: false, error: "هذا الدرس لم يبدأ بعد" };
    }

    const supabase = await createClient();
    const { error } = await supabase.from("content_completions").upsert(
      {
        enrollment_id: enrollment.id,
        content_id: contentId,
        completed: true,
        completed_at: new Date().toISOString(),
      },
      { onConflict: "enrollment_id,content_id" },
    );

    if (error) {
      console.error("Error marking complete:", error);
      return { success: false, error: "تعذر تحديث التقدم" };
    }

    const progress = await recalculateProgress(enrollment.id, courseId);
    revalidateCoursePaths(courseId);
    return { success: true, progress };
  } catch {
    return { success: false, error: "حدث خطأ غير متوقع" };
  }
}

export type ExamAnswerPayload = {
  selected_option_ids?: string[];
  answer_text?: string;
};

export async function submitExam(
  courseId: number,
  contentId: number,
  answers: Record<string, ExamAnswerPayload>,
): Promise<
  | { success: true; progress: number; graded: boolean }
  | { success: false; error: string }
> {
  try {
    const session = await getSession();
    if (!session) return { success: false, error: "غير مصرح" };

    const member = await getMemberForSession(session);
    if (!member) return { success: false, error: "يجب أن تكون عضواً في النادي" };

    const content = await getCourseContentById(contentId);
    if (!content || content.course_id !== courseId || content.class_id == null) {
      return { success: false, error: "هذا التقويم لا ينتمي إلى دفعتك" };
    }

    const enrollment = await getEnrollmentForClass(member.id, content.class_id);
    if (!enrollment) return { success: false, error: "لست ملتحقاً بهذه الدفعة" };

    const previous = await getExamSubmissions(contentId, enrollment.id);
    if (previous.length > 0) {
      return { success: false, error: "سبق أن أرسلت إجاباتك على هذا التقويم" };
    }
    const blocked = await learningBlockedReason(enrollment);
    if (blocked) return { success: false, error: blocked };
    if (!hasLessonStarted(content)) {
      return { success: false, error: "هذا التقويم لم يبدأ بعد" };
    }

    const questions = await getExamQuestions(contentId);
    if (questions.length === 0) {
      return { success: false, error: "لا توجد أسئلة في هذا التقويم" };
    }

    const now = new Date().toISOString();
    const answerRows: {
      enrollment_id: number;
      content_id: number;
      question_id: number;
      answer_text: string | null;
      selected_option_ids: string[];
      points_awarded: number | null;
      graded_at: string | null;
      updated_at: string;
    }[] = [];

    let needsManual = false;

    for (const q of questions) {
      const raw = answers[String(q.id)];
      const optionIds = new Set(q.options.map((o) => o.id));
      const selected = (raw?.selected_option_ids ?? []).filter((id) =>
        optionIds.has(id),
      );
      const answerText = (raw?.answer_text ?? "").trim();

      const hasChoiceAnswer =
        isChoiceQuestionType(q.question_type) && selected.length > 0;
      const hasTextAnswer =
        isTextQuestionType(q.question_type) && Boolean(answerText);
      const answered = hasChoiceAnswer || hasTextAnswer;

      if (!answered) {
        if (q.is_optional) continue;
        return {
          success: false,
          error: "أجب عن جميع الأسئلة المطلوبة قبل الإرسال",
        };
      }

      if (
        isChoiceQuestionType(q.question_type) &&
        !q.allow_multiple &&
        selected.length > 1
      ) {
        return { success: false, error: "اختر إجابة واحدة فقط لبعض الأسئلة" };
      }

      const auto = isAutoGradableQuestion(q);
      const manual = needsManualGrade(q);
      // Zero-point answers need no teacher grade.
      const points_awarded = auto
        ? computeAutoPoints(q, selected)
        : q.points <= 0
          ? 0
          : null;
      if (manual) needsManual = true;

      answerRows.push({
        enrollment_id: enrollment.id,
        content_id: contentId,
        question_id: q.id,
        answer_text: isTextQuestionType(q.question_type) ? answerText : null,
        selected_option_ids: isChoiceQuestionType(q.question_type)
          ? selected
          : [],
        points_awarded,
        graded_at: auto || q.points <= 0 ? now : null,
        updated_at: now,
      });
    }

    const score = needsManual
      ? null
      : computeExamScorePercent(
          questions,
          answerRows.map((row) => ({
            question_id: row.question_id,
            points_awarded: row.points_awarded,
          })),
        );

    const supabase = await createClient();
    const { error: answersError } = await supabase
      .from("exam_answers")
      .insert(answerRows);

    if (answersError) {
      console.error("Error saving exam answers:", answersError);
      return { success: false, error: "تعذر حفظ إجابات التقويم" };
    }

    // Lesson counts as completed only once the exam is graded.
    const graded = !needsManual;
    const { error } = await supabase.from("content_completions").upsert(
      {
        enrollment_id: enrollment.id,
        content_id: contentId,
        completed: graded,
        exam_score: score,
        exam_feedback: null,
        exam_graded_at: graded ? now : null,
        completed_at: now,
      },
      { onConflict: "enrollment_id,content_id" },
    );

    if (error) {
      console.error("Error submitting exam:", error);
      return { success: false, error: "تعذر حفظ نتيجة التقويم" };
    }

    const progress = await recalculateProgress(enrollment.id, courseId);
    revalidateCoursePaths(courseId);
    return { success: true, progress, graded };
  } catch {
    return { success: false, error: "حدث خطأ غير متوقع" };
  }
}

async function recomputeExamScore(
  contentId: number,
  enrollmentId: number,
  questions: ExamQuestion[],
) {
  const submissions = await getExamSubmissions(contentId, enrollmentId);
  const submission = submissions[0];
  if (!submission) return null;
  return computeExamScorePercent(questions, submission.answers);
}

export async function gradeExamAnswer(input: {
  course_id: number;
  content_id: number;
  enrollment_id: number;
  question_id: number;
  points: number;
}): Promise<{ success: true; score: number | null } | { success: false; error: string }> {
  try {
    await requirePageEdit("/dashboard/courses");

    const questions = await getExamQuestions(input.content_id);
    const question = questions.find((q) => q.id === input.question_id);
    if (!question || question.content_id !== input.content_id) {
      return { success: false, error: "السؤال غير موجود" };
    }
    if (isAutoGradableQuestion(question)) {
      return { success: false, error: "هذا السؤال يُصحَّح تلقائياً" };
    }
    if (question.points <= 0) {
      return { success: false, error: "هذا السؤال بلا نقاط ولا يحتاج تصحيحاً" };
    }

    const parsed = Number(input.points);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return { success: false, error: "درجة غير صالحة" };
    }
    const points = Math.min(
      question.points,
      Math.round(parsed * 100) / 100,
    );

    const supabase = await createClient();
    const now = new Date().toISOString();
    const { error } = await supabase
      .from("exam_answers")
      .update({
        points_awarded: points,
        graded_at: now,
        updated_at: now,
      })
      .eq("enrollment_id", input.enrollment_id)
      .eq("question_id", input.question_id);

    if (error) {
      console.error("Error grading exam answer:", error);
      return { success: false, error: "تعذر حفظ الدرجة" };
    }

    // Re-grading unpublishes the result until the teacher publishes again.
    await supabase
      .from("content_completions")
      .update({
        exam_graded_at: null,
        exam_score: null,
        completed: false,
      })
      .eq("enrollment_id", input.enrollment_id)
      .eq("content_id", input.content_id);

    await recalculateProgress(input.enrollment_id, input.course_id);

    const score = await recomputeExamScore(
      input.content_id,
      input.enrollment_id,
      questions,
    );

    revalidateCoursePaths(input.course_id);
    revalidatePath(
      `/dashboard/courses/${input.course_id}/exams/${input.content_id}`,
    );
    return { success: true, score };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}

export async function publishExamGrade(input: {
  course_id: number;
  content_id: number;
  enrollment_id: number;
  feedback?: string;
}): Promise<
  | { success: true; score: number | null }
  | { success: false; error: string }
> {
  try {
    await requirePageEdit("/dashboard/courses");

    const questions = await getExamQuestions(input.content_id);
    const submissions = await getExamSubmissions(
      input.content_id,
      input.enrollment_id,
    );
    const submission = submissions[0];
    if (!submission) {
      return { success: false, error: "لا يوجد تسليم لهذا العضو" };
    }

    const pending = submission.answers.filter((answer) => {
      const question = questions.find((q) => q.id === answer.question_id);
      if (!question) return false;
      return needsManualGrade(question) && answer.points_awarded == null;
    });
    if (pending.length > 0) {
      return {
        success: false,
        error: "أكمل تصحيح جميع الإجابات قبل النشر",
      };
    }

    const score = computeExamScorePercent(questions, submission.answers);
    const feedback = (input.feedback ?? "").trim() || null;
    const now = new Date().toISOString();

    const supabase = await createClient();
    const { error } = await supabase
      .from("content_completions")
      .update({
        exam_score: score,
        exam_feedback: feedback,
        exam_graded_at: now,
        completed: true,
      })
      .eq("enrollment_id", input.enrollment_id)
      .eq("content_id", input.content_id);

    if (error) {
      console.error("Error publishing exam grade:", error);
      return { success: false, error: "تعذر نشر النتيجة" };
    }

    await recalculateProgress(input.enrollment_id, input.course_id);

    revalidateCoursePaths(input.course_id);
    revalidatePath(
      `/dashboard/courses/${input.course_id}/exams/${input.content_id}`,
    );
    revalidatePath(`/portal/learning/${input.course_id}/${input.content_id}`);
    return { success: true, score };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}

export async function rateCourse(
  courseId: number,
  rating: number,
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return { success: false, error: "التقييم يجب أن يكون بين 1 و 5" };
    }

    const session = await getSession();
    if (!session) return { success: false, error: "غير مصرح" };

    const member = await getMemberForSession(session);
    if (!member) return { success: false, error: "يجب أن تكون عضواً في النادي" };

    const enrollment = await getEnrollment(member.id, courseId);
    if (!enrollment) return { success: false, error: "لست ملتحقاً بهذه الدورة" };

    const existing = await getMyCourseRating(member.id, courseId);
    if (existing !== null) {
      return { success: false, error: "لقد قيّمت هذه الدورة مسبقاً" };
    }

    const supabase = await createClient();
    const { error } = await supabase.from("course_ratings").upsert(
      {
        course_id: courseId,
        member_id: member.id,
        rating,
      },
      { onConflict: "course_id,member_id" },
    );

    if (error) {
      console.error("Error rating course:", error);
      return { success: false, error: "تعذر حفظ التقييم" };
    }

    const { data: ratings } = await supabase
      .from("course_ratings")
      .select("rating")
      .eq("course_id", courseId);

    const list = ratings ?? [];
    const avg =
      list.length === 0
        ? 0
        : list.reduce((sum, r) => sum + r.rating, 0) / list.length;

    await supabase
      .from("courses")
      .update({
        rating_avg: Math.round(avg * 100) / 100,
        rating_count: list.length,
        updated_at: new Date().toISOString(),
      })
      .eq("id", courseId);

    revalidateCoursePaths(courseId);
    return { success: true };
  } catch {
    return { success: false, error: "حدث خطأ غير متوقع" };
  }
}

function parseClassWindow(input: {
  registration_opens_on: string;
  registration_closes_on: string;
  learning_starts_at: string;
  /** Empty when the class has no set end. */
  learning_ends_on: string;
}):
  | {
      ok: true;
      registrationOpensOn: string;
      registrationClosesOn: string;
      learningStartsAt: string;
      learningEndsOn: string | null;
    }
  | { ok: false; error: string } {
  const registrationOpensOn = parseDateOnly(input.registration_opens_on);
  const registrationClosesOn = parseDateOnly(input.registration_closes_on);
  const learningStartsAt = parseDateOnly(input.learning_starts_at);
  const learningEndsOn = parseDateOnly(input.learning_ends_on);
  if (!registrationOpensOn) {
    return { ok: false, error: "تاريخ فتح التسجيل غير صالح" };
  }
  if (!registrationClosesOn) {
    return { ok: false, error: "تاريخ إغلاق التسجيل غير صالح" };
  }
  if (!learningStartsAt) {
    return { ok: false, error: "تاريخ بداية التعلم غير صالح" };
  }
  if (input.learning_ends_on.trim() && !learningEndsOn) {
    return { ok: false, error: "تاريخ نهاية التعلم غير صالح" };
  }
  if (learningEndsOn && learningEndsOn < learningStartsAt) {
    return {
      ok: false,
      error: "تاريخ نهاية التعلم يجب ألا يسبق بدايته",
    };
  }
  if (registrationOpensOn > registrationClosesOn) {
    return {
      ok: false,
      error: "تاريخ فتح التسجيل يجب أن يسبق تاريخ الإغلاق أو يساويه",
    };
  }
  return {
    ok: true,
    registrationOpensOn,
    registrationClosesOn,
    learningStartsAt,
    learningEndsOn,
  };
}

type ParsedWhatsappLinks = {
  rows: { gender: MemberGender; invite_url: string }[];
  /** Genders left empty: their saved link is removed. */
  removed: MemberGender[];
};

function parseClassWhatsappLinks(
  links: ClassWhatsappLinks,
): ({ ok: true } & ParsedWhatsappLinks) | { ok: false; error: string } {
  const rows: ParsedWhatsappLinks["rows"] = [];
  const removed: MemberGender[] = [];
  for (const gender of ["male", "female"] as const) {
    const value = links[gender].trim();
    if (!value) {
      removed.push(gender);
      continue;
    }
    const inviteUrl = parseWhatsappGroupLink(value);
    if (!inviteUrl) {
      return {
        ok: false,
        error:
          gender === "male"
            ? "رابط مجموعة الرجال غير صالح"
            : "رابط مجموعة النساء غير صالح",
      };
    }
    rows.push({ gender, invite_url: inviteUrl });
  }
  if (rows.length === 2 && rows[0].invite_url === rows[1].invite_url) {
    return { ok: false, error: "الرابطان متطابقان، ولكل مجموعة رابطها" };
  }
  return { ok: true, rows, removed };
}

/** Callers must check edit access and that the class exists. */
async function writeClassWhatsappLinks(
  classId: number,
  { rows, removed }: ParsedWhatsappLinks,
): Promise<boolean> {
  const supabase = await createClient();
  if (rows.length > 0) {
    const { error } = await supabase.from("class_whatsapp_groups").upsert(
      rows.map((row) => ({
        ...row,
        class_id: classId,
        updated_at: new Date().toISOString(),
      })),
      { onConflict: "class_id,gender" },
    );
    if (error) {
      console.error("Error saving WhatsApp links:", error);
      return false;
    }
  }
  if (removed.length > 0) {
    const { error } = await supabase
      .from("class_whatsapp_groups")
      .delete()
      .eq("class_id", classId)
      .in("gender", removed);
    if (error) {
      console.error("Error removing WhatsApp links:", error);
      return false;
    }
  }
  return true;
}

export async function createCourseClass(input: {
  course_id: number;
  registration_opens_on: string;
  registration_closes_on: string;
  learning_starts_at: string;
  learning_ends_on: string;
  whatsapp_links: ClassWhatsappLinks;
}): Promise<{ success: true; id: number } | { success: false; error: string }> {
  try {
    await requirePageEdit("/dashboard/courses");

    const dates = parseClassWindow(input);
    if (!dates.ok) return { success: false, error: dates.error };
    const links = parseClassWhatsappLinks(input.whatsapp_links);
    if (!links.ok) return { success: false, error: links.error };
    const {
      registrationOpensOn,
      registrationClosesOn,
      learningStartsAt,
      learningEndsOn,
    } = dates;

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("course_classes")
      .insert({
        course_id: input.course_id,
        registration_opens_on: registrationOpensOn,
        registration_closes_on: registrationClosesOn,
        learning_starts_at: learningStartsAt,
        learning_ends_on: learningEndsOn,
      })
      .select("id")
      .single();

    if (error || !data) {
      console.error("Error creating course class:", error);
      return { success: false, error: "تعذر فتح الدفعة" };
    }

    if (!(await writeClassWhatsappLinks(data.id as number, links))) {
      // Undo the new class so saving again doesn't open a second one.
      await supabase.from("course_classes").delete().eq("id", data.id);
      return { success: false, error: "تعذر حفظ روابط واتساب" };
    }

    revalidateCoursePaths(input.course_id);
    return { success: true, id: data.id as number };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}

export async function updateCourseClass(input: {
  id: number;
  course_id: number;
  registration_opens_on: string;
  registration_closes_on: string;
  learning_starts_at: string;
  learning_ends_on: string;
  whatsapp_links: ClassWhatsappLinks;
}): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await requirePageEdit("/dashboard/courses");

    const dates = parseClassWindow(input);
    if (!dates.ok) return { success: false, error: dates.error };
    const links = parseClassWhatsappLinks(input.whatsapp_links);
    if (!links.ok) return { success: false, error: links.error };
    const {
      registrationOpensOn,
      registrationClosesOn,
      learningStartsAt,
      learningEndsOn,
    } = dates;

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("course_classes")
      .update({
        registration_opens_on: registrationOpensOn,
        registration_closes_on: registrationClosesOn,
        learning_starts_at: learningStartsAt,
        learning_ends_on: learningEndsOn,
      })
      .eq("id", input.id)
      .eq("course_id", input.course_id)
      .select("id")
      .maybeSingle();

    if (error || !data) {
      console.error("Error updating course class:", error);
      return { success: false, error: "تعذر تعديل الدفعة" };
    }

    if (!(await writeClassWhatsappLinks(input.id, links))) {
      return { success: false, error: "تعذر حفظ روابط واتساب" };
    }

    revalidateCoursePaths(input.course_id);
    return { success: true };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}

export async function deleteCourseClass(
  id: number,
  courseId: number,
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await requirePageEdit("/dashboard/courses");
    const supabase = await createClient();
    const { error } = await supabase.from("course_classes").delete().eq("id", id);
    if (error) {
      console.error("Error deleting course class:", error);
      return { success: false, error: "تعذر حذف الدفعة" };
    }
    revalidateCoursePaths(courseId);
    return { success: true };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}
