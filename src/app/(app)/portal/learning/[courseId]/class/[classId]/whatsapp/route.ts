import { getWhatsappInviteUrl } from "@/lib/class-whatsapp-groups";
import { getEnrollmentForClass } from "@/lib/courses";
import {
  PHONE_VERIFICATION_ANCHOR,
  classWhatsappGroupPath,
} from "@/lib/learning-paths";
import { getMemberForSession, isMemberProfileComplete } from "@/lib/members";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { needsPhoneVerification } from "@/lib/whatsapp/config";
import { redirect } from "next/navigation";

/**
 * Sends an enrolled member to their class's WhatsApp group (men's or women's)
 * and records that they opened the link. The invite URL appears only in this
 * redirect, never in page data.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ courseId: string; classId: string }> },
) {
  const { courseId: rawCourse, classId: rawClass } = await params;
  const courseId = Number(rawCourse);
  const classId = Number(rawClass);
  if (!Number.isInteger(courseId) || !Number.isInteger(classId)) {
    redirect("/portal/learning");
  }

  const path = classWhatsappGroupPath(courseId, classId);
  const session = await getSession();
  if (!session) redirect(`/login?next=${path}`);

  const member = await getMemberForSession(session);
  if (!member || !isMemberProfileComplete(member) || !member.gender) {
    redirect(`/profile?next=${path}`);
  }

  const enrollment = await getEnrollmentForClass(member.id, classId);
  if (
    !enrollment ||
    enrollment.course_id !== courseId ||
    enrollment.status === "dropped"
  ) {
    redirect(`/courses/${courseId}`);
  }

  // Supervisors match join requests by number, so it has to be a real one.
  if (enrollment.whatsapp_status !== "joined" && needsPhoneVerification(member)) {
    redirect(`/profile?next=${path}#${PHONE_VERIFICATION_ANCHOR}`);
  }

  const inviteUrl = await getWhatsappInviteUrl(classId, member.gender);
  if (!inviteUrl) redirect(`/courses/${courseId}`);

  // Never move someone back from "joined".
  const supabase = await createClient();
  const { error } = await supabase
    .from("enrollments")
    .update({
      whatsapp_status: "link_opened",
      updated_at: new Date().toISOString(),
    })
    .eq("id", enrollment.id)
    .in("whatsapp_status", ["not_invited", "invited"]);
  if (error) console.error("Error recording WhatsApp link open:", error);

  return new Response(null, {
    status: 302,
    headers: {
      Location: inviteUrl,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
