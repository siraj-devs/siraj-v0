"use server";

import { requirePageEdit } from "@/lib/auth-guards";
import {
  TASK_ATTACHMENT_BUCKET,
  TASK_ATTACHMENT_MAX_BYTES,
  isAllowedTaskAttachmentType,
  taskAttachmentPath,
} from "@/lib/tasks/attachments";
import { getMemberForSession } from "@/lib/members";
import { getSession } from "@/lib/session";
import { casablancaDate, parseDateOnly } from "@/lib/tasks/dates";
import {
  completionBlockReason,
  validateClassTaskInput,
  type ClassTaskInput,
} from "@/lib/tasks/recurrence";
import type { TaskSchedule } from "@/lib/tasks/types";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

const TASK_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ActionResult = { success: true } | { success: false; error: string };

function revalidateTaskPaths(courseId?: number) {
  revalidatePath("/portal/tasks");
  if (courseId) revalidatePath(`/dashboard/courses/${courseId}`);
}

function completionError(error: { message?: string; code?: string } | null) {
  const message = error?.message ?? "";
  if (error?.code === "23505" || message.includes("task_completions_unique")) {
    return null;
  }
  if (message.includes("task_completion_future")) {
    return "لا يمكن إنجاز مهمة في تاريخ لاحق";
  }
  if (message.includes("task_completion_grace")) {
    return "انتهت مهلة الإنجاز لهذه المهمة";
  }
  if (message.includes("task_completion_before_start")) {
    return "يبدأ تتبع المهام من تاريخ انطلاق الدراسة";
  }
  if (message.includes("task_completion_not_due")) {
    return "هذه المهمة غير مطلوبة في هذا التاريخ";
  }
  if (message.includes("task_completion_not_enrolled")) {
    return "لست ملتحقاً بهذه الدفعة";
  }
  return "تعذر حفظ الإنجاز";
}

async function assertClassInCourse(classId: number, courseId: number) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("course_classes")
    .select("id, course_id")
    .eq("id", classId)
    .maybeSingle();
  if (error) {
    console.error("Error loading class for task:", error);
    return false;
  }
  return Boolean(data && Number(data.course_id) === courseId);
}

/** Uploaded task files live under `<classId>/` in the class-tasks bucket. */
function ownedUploadPath(url: string | null | undefined, classId: number) {
  const path = taskAttachmentPath(url);
  return path && path.startsWith(`${classId}/`) ? path : null;
}

async function removeTaskUpload(path: string) {
  const supabase = await createClient();
  const { error } = await supabase.storage
    .from(TASK_ATTACHMENT_BUCKET)
    .remove([path]);
  if (error) console.error("Error removing task attachment:", error);
}

/** Step 1 of saving a task with a file: upload it, then pass the URL to saveClassTask. */
export async function uploadClassTaskAttachment(
  formData: FormData,
): Promise<
  { success: true; url: string; name: string } | { success: false; error: string }
> {
  try {
    await requirePageEdit("/dashboard/courses");
    const courseId = Number(formData.get("courseId"));
    const classId = Number(formData.get("classId"));
    if (!Number.isInteger(courseId) || !Number.isInteger(classId)) {
      return { success: false, error: "معرّف غير صالح" };
    }
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return { success: false, error: "اختر ملفًا للرفع" };
    }
    if (file.size > TASK_ATTACHMENT_MAX_BYTES) {
      return { success: false, error: "حجم الملف أكبر من 4 ميغابايت" };
    }
    if (!isAllowedTaskAttachmentType(file.type)) {
      return {
        success: false,
        error: "نوع الملف غير مدعوم. ارفع PDF أو صورة أو ملف Word أو PowerPoint",
      };
    }
    if (!(await assertClassInCourse(classId, courseId))) {
      return { success: false, error: "الدفعة غير موجودة" };
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
    const path = `${classId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const supabase = await createClient();
    const { error } = await supabase.storage
      .from(TASK_ATTACHMENT_BUCKET)
      .upload(path, Buffer.from(await file.arrayBuffer()), {
        contentType: file.type,
        upsert: false,
      });
    if (error) {
      console.error("Error uploading task attachment:", error);
      return { success: false, error: "تعذر رفع الملف" };
    }
    const { data } = supabase.storage
      .from(TASK_ATTACHMENT_BUCKET)
      .getPublicUrl(path);
    return { success: true, url: data.publicUrl, name: file.name };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "غير مصرح",
    };
  }
}

/** Removes a file uploaded for a task that was then never saved. */
export async function discardClassTaskAttachment(input: {
  classId: number;
  url: string;
}): Promise<ActionResult> {
  try {
    await requirePageEdit("/dashboard/courses");
    const path = ownedUploadPath(input.url, input.classId);
    if (!path) return { success: false, error: "الملف غير موجود" };
    const supabase = await createClient();
    const { count } = await supabase
      .from("class_tasks")
      .select("id", { count: "exact", head: true })
      .eq("attachment_url", input.url);
    if ((count ?? 0) > 0) return { success: true };
    await removeTaskUpload(path);
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "غير مصرح",
    };
  }
}

export async function saveClassTask(
  input: ClassTaskInput & {
    courseId: number;
    classId: number;
    taskId?: string | null;
  },
): Promise<ActionResult> {
  try {
    await requirePageEdit("/dashboard/courses");
    if (!Number.isInteger(input.courseId) || !Number.isInteger(input.classId)) {
      return { success: false, error: "معرّف غير صالح" };
    }
    if (input.taskId && !TASK_ID.test(input.taskId)) {
      return { success: false, error: "المهمة غير موجودة" };
    }

    const validation = validateClassTaskInput(input);
    if (!validation.ok) return { success: false, error: validation.error };

    const ownsClass = await assertClassInCourse(input.classId, input.courseId);
    if (!ownsClass) return { success: false, error: "الدفعة غير موجودة" };

    // A file name marks an upload; it must be one of this class's files.
    if (
      validation.value.attachment_name &&
      !ownedUploadPath(validation.value.attachment_url, input.classId)
    ) {
      return { success: false, error: "الملف المرفق غير صالح" };
    }

    const supabase = await createClient();
    if (validation.value.lesson_id != null) {
      const { data: lesson, error: lessonError } = await supabase
        .from("course_contents")
        .select("id, class_id")
        .eq("id", validation.value.lesson_id)
        .maybeSingle();
      if (lessonError) {
        console.error("Error loading lesson for task:", lessonError);
        return { success: false, error: "تعذر حفظ المهمة" };
      }
      if (!lesson || Number(lesson.class_id) !== input.classId) {
        return { success: false, error: "الدرس لا يتبع هذه الدفعة" };
      }
    }

    if (input.taskId) {
      const { data: existing, error: existingError } = await supabase
        .from("class_tasks")
        .select("id, class_id, attachment_url")
        .eq("id", input.taskId)
        .maybeSingle();
      if (existingError) {
        console.error("Error loading task:", existingError);
        return { success: false, error: "تعذر حفظ المهمة" };
      }
      if (!existing || Number(existing.class_id) !== input.classId) {
        return { success: false, error: "المهمة غير موجودة" };
      }

      // Schedule edits keep every task_completions row.
      const { error } = await supabase
        .from("class_tasks")
        .update({
          ...validation.value,
          updated_at: new Date().toISOString(),
        })
        .eq("id", input.taskId);
      if (error) {
        console.error("Error updating class task:", error);
        return { success: false, error: "تعذر حفظ المهمة" };
      }

      const previousUpload = ownedUploadPath(
        existing.attachment_url as string | null,
        input.classId,
      );
      if (
        previousUpload &&
        existing.attachment_url !== validation.value.attachment_url
      ) {
        await removeTaskUpload(previousUpload);
      }
    } else {
      const { data: last, error: positionError } = await supabase
        .from("class_tasks")
        .select("position")
        .eq("class_id", input.classId)
        .order("position", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (positionError) {
        console.error("Error reading task position:", positionError);
        return { success: false, error: "تعذر حفظ المهمة" };
      }
      const { error } = await supabase.from("class_tasks").insert({
        ...validation.value,
        class_id: input.classId,
        position: (Number(last?.position) || 0) + 1,
      });
      if (error) {
        console.error("Error creating class task:", error);
        return { success: false, error: "تعذر حفظ المهمة" };
      }
    }

    revalidateTaskPaths(input.courseId);
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "غير مصرح",
    };
  }
}

export async function setClassTaskActive(input: {
  courseId: number;
  classId: number;
  taskId: string;
  isActive: boolean;
}): Promise<ActionResult> {
  try {
    await requirePageEdit("/dashboard/courses");
    if (!TASK_ID.test(input.taskId)) {
      return { success: false, error: "المهمة غير موجودة" };
    }
    const ownsClass = await assertClassInCourse(input.classId, input.courseId);
    if (!ownsClass) return { success: false, error: "الدفعة غير موجودة" };

    const supabase = await createClient();
    const { data: existing, error: existingError } = await supabase
      .from("class_tasks")
      .select("id, class_id")
      .eq("id", input.taskId)
      .maybeSingle();
    if (existingError) {
      console.error("Error loading task:", existingError);
      return { success: false, error: "تعذر تحديث المهمة" };
    }
    if (!existing || Number(existing.class_id) !== input.classId) {
      return { success: false, error: "المهمة غير موجودة" };
    }

    const { error } = await supabase
      .from("class_tasks")
      .update({
        is_active: input.isActive,
        updated_at: new Date().toISOString(),
      })
      .eq("id", input.taskId);
    if (error) {
      console.error("Error updating task active flag:", error);
      return { success: false, error: "تعذر تحديث المهمة" };
    }

    revalidateTaskPaths(input.courseId);
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "غير مصرح",
    };
  }
}

function scheduleOf(row: Record<string, unknown>): TaskSchedule {
  return {
    recurrence: row.recurrence === "weekly" ? "weekly" : "once",
    weekdays: Array.isArray(row.weekdays)
      ? row.weekdays.map((day) => Number(day))
      : null,
    due_date: parseDateOnly(typeof row.due_date === "string" ? row.due_date : null),
    start_date: parseDateOnly(
      typeof row.start_date === "string" ? row.start_date : null,
    ),
    end_date: parseDateOnly(typeof row.end_date === "string" ? row.end_date : null),
    is_active: row.is_active !== false,
  };
}

export async function setTaskCompletion(input: {
  taskId: string;
  occurrenceDate: string;
  completed: boolean;
}): Promise<ActionResult> {
  try {
    const session = await getSession();
    if (!session) return { success: false, error: "غير مصرح" };
    const member = await getMemberForSession(session);
    if (!member) return { success: false, error: "يجب أن تكون عضواً في النادي" };
    if (!TASK_ID.test(input.taskId)) {
      return { success: false, error: "المهمة غير موجودة" };
    }

    const supabase = await createClient();
    const { data: taskRow, error: taskError } = await supabase
      .from("class_tasks")
      .select(
        "id, class_id, recurrence, weekdays, due_date, start_date, end_date, is_active",
      )
      .eq("id", input.taskId)
      .maybeSingle();
    if (taskError) {
      console.error("Error loading task for completion:", taskError);
      return { success: false, error: "تعذر حفظ الإنجاز" };
    }
    if (!taskRow) return { success: false, error: "المهمة غير موجودة" };

    const { data: enrollment, error: enrollmentError } = await supabase
      .from("enrollments")
      .select("id")
      .eq("member_id", member.id)
      .eq("class_id", taskRow.class_id)
      .neq("status", "dropped")
      .maybeSingle();
    if (enrollmentError) {
      console.error("Error checking task enrollment:", enrollmentError);
      return { success: false, error: "تعذر حفظ الإنجاز" };
    }
    if (!enrollment) return { success: false, error: "لست ملتحقاً بهذه الدفعة" };

    const { data: courseClass } = await supabase
      .from("course_classes")
      .select("course_id, learning_starts_at")
      .eq("id", taskRow.class_id)
      .maybeSingle();

    const task = scheduleOf(taskRow as Record<string, unknown>);
    const today = casablancaDate();
    const blocked = completionBlockReason(
      task,
      input.occurrenceDate,
      today,
      courseClass?.learning_starts_at ?? null,
    );
    if (blocked) return { success: false, error: blocked };

    const occurrenceDate = parseDateOnly(input.occurrenceDate);
    if (!occurrenceDate) return { success: false, error: "تاريخ غير صالح" };

    if (input.completed) {
      const { error } = await supabase.from("task_completions").insert({
        task_id: input.taskId,
        student_id: member.id,
        occurrence_date: occurrenceDate,
      });
      if (error) {
        const mapped = completionError(error);
        if (mapped) {
          console.error("Error inserting task completion:", error);
          return { success: false, error: mapped };
        }
      }
    } else {
      const { error } = await supabase
        .from("task_completions")
        .delete()
        .eq("task_id", input.taskId)
        .eq("student_id", member.id)
        .eq("occurrence_date", occurrenceDate);
      if (error) {
        console.error("Error deleting task completion:", error);
        return { success: false, error: "تعذر التراجع عن الإنجاز" };
      }
    }

    revalidateTaskPaths(
      courseClass ? Number(courseClass.course_id) : undefined,
    );
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "غير مصرح",
    };
  }
}
