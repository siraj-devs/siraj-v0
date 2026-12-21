/** Supabase Storage bucket for uploaded task files (see 20261221120000_class_task_attachments.sql). */
export const TASK_ATTACHMENT_BUCKET = "class-tasks";

/** Same as the bucket's file_size_limit; stays under the 5mb server action limit. */
export const TASK_ATTACHMENT_MAX_BYTES = 4 * 1024 * 1024;

export const TASK_ATTACHMENT_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
] as const;

export const TASK_ATTACHMENT_ACCEPT = [
  ...TASK_ATTACHMENT_TYPES,
  ".pdf",
  ".doc",
  ".docx",
  ".ppt",
  ".pptx",
].join(",");

const MAX_URL_LENGTH = 2000;
const MAX_NAME_LENGTH = 200;

export function isAllowedTaskAttachmentType(type: string) {
  return (TASK_ATTACHMENT_TYPES as readonly string[]).includes(type);
}

/** Storage object path when `url` points at our bucket, otherwise null. */
export function taskAttachmentPath(
  url: string | null | undefined,
): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${TASK_ATTACHMENT_BUCKET}/`;
  const index = url.indexOf(marker);
  if (index < 0) return null;
  const path = decodeURIComponent(
    url.slice(index + marker.length).split("?")[0],
  );
  return path || null;
}

export function normalizeTaskAttachment(
  url: string | null | undefined,
  name: string | null | undefined,
):
  | {
      ok: true;
      value: { attachment_url: string | null; attachment_name: string | null };
    }
  | { ok: false; error: string } {
  const trimmedUrl = (url ?? "").trim();
  if (!trimmedUrl) {
    return { ok: true, value: { attachment_url: null, attachment_name: null } };
  }
  if (trimmedUrl.length > MAX_URL_LENGTH) {
    return { ok: false, error: "رابط المرفق طويل جداً" };
  }
  try {
    const parsed = new URL(trimmedUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { ok: false, error: "رابط المرفق غير صالح" };
    }
  } catch {
    return { ok: false, error: "رابط المرفق غير صالح" };
  }
  const trimmedName = (name ?? "").trim().slice(0, MAX_NAME_LENGTH);
  return {
    ok: true,
    value: { attachment_url: trimmedUrl, attachment_name: trimmedName || null },
  };
}

/** Short label for an attachment button: the file name, "Drive", or the host. */
export function taskAttachmentLabel(url: string, name: string | null) {
  if (name) return name;
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host.endsWith("drive.google.com") || host.endsWith("docs.google.com")) {
      return "ملف Google Drive";
    }
    if (host.endsWith("youtube.com") || host === "youtu.be") {
      return "فيديو YouTube";
    }
    return host;
  } catch {
    return "المرفق";
  }
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
