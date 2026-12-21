import { taskAttachmentLabel } from "@/lib/tasks/attachments";
import { cn } from "@/lib/utils";
import { ExternalLink, FileText, Link2 } from "lucide-react";

/**
 * Opens a task attachment or a lesson source in a new tab.
 * Uploaded files (with a name) get a file icon; links get a link icon.
 */
export function AttachmentLink({
  url,
  name = null,
  action = "فتح المرفق",
  className,
}: {
  url: string;
  name?: string | null;
  /** Verb phrase for screen readers, e.g. "فتح المصدر". */
  action?: string;
  className?: string;
}) {
  const label = taskAttachmentLabel(url, name);
  const Icon = name ? FileText : Link2;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${action}: ${label} (يفتح في نافذة جديدة)`}
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-lg border border-border/70 bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        className,
      )}
    >
      <Icon className="size-3.5 shrink-0 text-gold-800" aria-hidden />
      <span className="truncate">{label}</span>
      <ExternalLink
        className="size-3 shrink-0 text-muted-foreground"
        aria-hidden
      />
    </a>
  );
}
