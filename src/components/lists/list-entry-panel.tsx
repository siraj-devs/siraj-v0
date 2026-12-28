"use client";

import {
  addListEntryNote,
  deleteListEntryNote,
  updateListEntryNote,
  updateListEntryPriority,
  type ListEntry,
  type ListEntryNote,
} from "@/app/actions/lists";
import { ConfirmDeleteModal } from "@/components/confirm-delete-modal";
import { InitialsAvatar } from "@/components/courses/initials-avatar";
import { FormDialog } from "@/components/dashboard/form-dialog";
import { FormSection } from "@/components/dashboard/form-section";
import {
  StatusBadge,
  type BadgeTone,
} from "@/components/dashboard/status-badge";
import { RemoteAvatar } from "@/components/remote-avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  LIST_ENTRY_PRIORITIES,
  LIST_ENTRY_PRIORITY_LABELS,
  noteCountLabel,
  type ListEntryPriority,
} from "@/lib/list-entry";
import { campusLabelAr } from "@/lib/network-labels";
import { cn } from "@/lib/utils";
import {
  SealIcon,
  StarFourIcon,
  StarIcon,
  type Icon,
} from "@phosphor-icons/react";
import {
  Calendar,
  Flag,
  MapPin,
  MessageSquare,
  MessageSquarePlus,
  Pencil,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

const PRIORITY_TONE: Record<Exclude<ListEntryPriority, "none">, BadgeTone> = {
  high: "rose",
  medium: "amber",
  low: "sky",
};

const PRIORITY_ICON: Record<Exclude<ListEntryPriority, "none">, Icon> = {
  high: SealIcon,
  medium: StarIcon,
  low: StarFourIcon,
};

const PRIORITY_STYLES: Record<ListEntryPriority, string> = {
  none: "border-border bg-muted/40 text-muted-foreground",
  high: "border-rose-500/30 bg-rose-500/10 text-rose-900",
  medium: "border-amber-500/30 bg-amber-500/10 text-amber-950",
  low: "border-sky-500/30 bg-sky-500/10 text-sky-900",
};

function formatNoteTime(iso: string) {
  return new Date(iso).toLocaleString("ar-MA", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/** The mark of a priority, the same in badges, filters and stats. */
export function PriorityIcon({
  priority,
  className,
}: {
  priority: ListEntryPriority;
  className?: string;
}) {
  if (priority === "none") return <Flag className={className} aria-hidden />;
  const Icon = PRIORITY_ICON[priority];
  return <Icon className={className} weight="fill" aria-hidden />;
}

export function PriorityBadge({
  priority,
  size = "md",
}: {
  priority: ListEntryPriority;
  size?: "sm" | "md";
}) {
  if (priority === "none") return null;
  const iconSize = size === "sm" ? "size-3" : "size-3.5";
  return (
    <StatusBadge
      tone={PRIORITY_TONE[priority]}
      icon={<PriorityIcon priority={priority} className={iconSize} />}
      label={LIST_ENTRY_PRIORITY_LABELS[priority]}
      size={size}
      iconOnly
    />
  );
}

export function NotesCountChip({
  count,
  size = "md",
}: {
  count: number;
  size?: "sm" | "md";
}) {
  if (count <= 0) return null;
  const iconSize = size === "sm" ? "size-3" : "size-3.5";
  return (
    <StatusBadge
      tone="slate"
      icon={<MessageSquare className={iconSize} />}
      label={noteCountLabel(count)}
      size={size}
    />
  );
}

export function ListEntryPanel({
  listId,
  entry,
  canManage,
  currentMemberId,
  mode,
  onClose,
}: {
  listId: string;
  entry: ListEntry;
  canManage: boolean;
  currentMemberId: number | null;
  mode: "notes" | "priority";
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [priority, setPriority] = useState<ListEntryPriority>(entry.priority);
  const [noteBody, setNoteBody] = useState("");
  const [editingNote, setEditingNote] = useState<ListEntryNote | null>(null);
  const [editBody, setEditBody] = useState("");
  const [deletingNote, setDeletingNote] = useState<ListEntryNote | null>(null);

  useEffect(() => {
    setPriority(entry.priority);
    setNoteBody("");
    setEditingNote(null);
    setEditBody("");
    setDeletingNote(null);
  }, [entry]);

  function onPriorityChange(next: ListEntryPriority) {
    if (!canManage || next === priority) return;
    const previous = priority;
    setPriority(next);
    startTransition(async () => {
      const result = await updateListEntryPriority({
        listId,
        entryId: entry.id,
        priority: next,
      });
      if (!result.success) {
        setPriority(previous);
        toast.error(result.error);
        return;
      }
      toast.success("تم تحديث الأولوية");
      router.refresh();
    });
  }

  function onAddNote(event: FormEvent) {
    event.preventDefault();
    if (!canManage) return;
    const body = noteBody.trim();
    if (!body) return;
    startTransition(async () => {
      const result = await addListEntryNote({
        listId,
        entryId: entry.id,
        body,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      setNoteBody("");
      toast.success("تمت إضافة الملاحظة");
      router.refresh();
    });
  }

  function onSaveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editingNote) return;
    const body = editBody.trim();
    if (!body) return;
    startTransition(async () => {
      const result = await updateListEntryNote({
        listId,
        noteId: editingNote.id,
        body,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      setEditingNote(null);
      setEditBody("");
      toast.success("تم تعديل الملاحظة");
      router.refresh();
    });
  }

  function onConfirmDeleteNote() {
    if (!deletingNote) return;
    startTransition(async () => {
      const result = await deleteListEntryNote({
        listId,
        noteId: deletingNote.id,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      setDeletingNote(null);
      toast.success("تم حذف الملاحظة");
      router.refresh();
    });
  }

  const campus = campusLabelAr(entry.campus);

  return (
    <>
      <FormDialog
        title={entry.name}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link
              href={`https://profile.intra.42.fr/users/${encodeURIComponent(entry.login)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="underline-offset-2 transition hover:text-foreground hover:underline"
            >
              <bdi>@{entry.login}</bdi>
            </Link>
            {campus && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" />
                {campus}
              </span>
            )}
            {entry.pool_year != null && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="size-3.5" />
                {entry.pool_year}
              </span>
            )}
          </span>
        }
        media={
          <RemoteAvatar
            src={entry.avatar}
            alt=""
            className="size-14 shrink-0 rounded-2xl object-cover"
            fallback={
              <InitialsAvatar name={entry.name} className="size-14 text-lg" />
            }
          />
        }
        onClose={onClose}
        pending={pending}
        cancelLabel="إغلاق"
        maxWidthClassName="max-w-lg"
      >
        {mode === "priority" ? (
          <FormSection
            icon={<Flag />}
            title="الأولوية"
            hint={canManage ? "تُحفظ فور اختيارها." : undefined}
          >
            {canManage ? (
              <div className="grid grid-cols-2 gap-2">
                {LIST_ENTRY_PRIORITIES.map((value) => {
                  const selected = priority === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      disabled={pending}
                      aria-pressed={selected}
                      onClick={() => onPriorityChange(value)}
                      className={cn(
                        "flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                        selected
                          ? PRIORITY_STYLES[value]
                          : "border-border bg-background text-muted-foreground hover:bg-muted/40",
                      )}
                    >
                      <PriorityIcon
                        priority={value}
                        className="size-4 shrink-0"
                      />
                      {LIST_ENTRY_PRIORITY_LABELS[value]}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {priority === "none"
                  ? "بدون أولوية"
                  : LIST_ENTRY_PRIORITY_LABELS[priority]}
              </p>
            )}
          </FormSection>
        ) : (
          <FormSection
            icon={<MessageSquare />}
            title="الملاحظات"
            hint="يراها كل من يطّلع على اللائحة."
            aside={<NotesCountChip count={entry.notes.length} size="sm" />}
          >
            {entry.notes.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                لا ملاحظات بعد على هذا الحساب.
              </p>
            ) : (
              <ul className="space-y-3">
                {entry.notes.map((note) => {
                  const isMine = currentMemberId === note.member_id;
                  const canEditNote = canManage && isMine;
                  const canDeleteNote = canManage;
                  const isEditing = editingNote?.id === note.id;

                  return (
                    <li
                      key={note.id}
                      className="rounded-2xl border border-border/70 bg-background p-3"
                    >
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <RemoteAvatar
                            src={note.member_avatar}
                            alt={note.member_name}
                            className="size-8 shrink-0 rounded-xl object-cover"
                            fallback={
                              <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 font-kufam text-xs text-gold-800">
                                {note.member_name.slice(0, 1)}
                              </div>
                            }
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">
                              {note.member_name}{" "}
                              {isMine ? (
                                <span className="ms-1 text-xs font-normal text-gold-800">
                                  أنت
                                </span>
                              ) : null}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {formatNoteTime(note.created_at)}
                              {note.updated_at !== note.created_at
                                ? " · معدّلة"
                                : ""}
                            </p>
                          </div>
                        </div>
                        {(canEditNote || canDeleteNote) && !isEditing && (
                          <div className="flex shrink-0 items-center gap-1">
                            {canEditNote && (
                              <button
                                type="button"
                                aria-label="تعديل الملاحظة"
                                title="تعديل الملاحظة"
                                className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-background hover:text-foreground"
                                onClick={() => {
                                  setEditingNote(note);
                                  setEditBody(note.body);
                                }}
                              >
                                <Pencil className="size-3.5" />
                              </button>
                            )}
                            {canDeleteNote && (
                              <button
                                type="button"
                                aria-label="حذف الملاحظة"
                                title="حذف الملاحظة"
                                className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                                onClick={() => setDeletingNote(note)}
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {isEditing ? (
                        <form onSubmit={onSaveEdit} className="space-y-2">
                          <Textarea
                            value={editBody}
                            onChange={(e) => setEditBody(e.target.value)}
                            aria-label="نص الملاحظة"
                            rows={3}
                            required
                            disabled={pending}
                          />
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={pending}
                              onClick={() => {
                                setEditingNote(null);
                                setEditBody("");
                              }}
                            >
                              إلغاء
                            </Button>
                            <Button type="submit" size="sm" disabled={pending}>
                              {pending ? "جاري الحفظ…" : "حفظ"}
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <p className="text-sm leading-7 break-words whitespace-pre-wrap text-foreground/85">
                          {note.body}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {canManage && (
              <form
                onSubmit={onAddNote}
                className="space-y-2 border-t border-border/60 pt-4"
              >
                <Textarea
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                  placeholder="أضف ملاحظة عن هذا الحساب…"
                  aria-label="ملاحظة جديدة"
                  className="bg-background"
                  rows={3}
                  required
                  disabled={pending}
                />
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    size="sm"
                    className="gap-1.5"
                    disabled={pending || !noteBody.trim()}
                  >
                    <MessageSquarePlus className="size-3.5" />
                    {pending ? "جاري الإضافة…" : "إضافة ملاحظة"}
                  </Button>
                </div>
              </form>
            )}
          </FormSection>
        )}
      </FormDialog>

      <ConfirmDeleteModal
        open={Boolean(deletingNote)}
        title="حذف الملاحظة"
        description="هل تريد حذف هذه الملاحظة؟"
        pending={pending}
        onCancel={() => {
          if (!pending) setDeletingNote(null);
        }}
        onConfirm={onConfirmDeleteNote}
      />
    </>
  );
}
