"use client";

import {
  addMeetingGuest,
  addMeetingMember,
  createMeeting,
  deleteMeeting,
  removeMeetingAttendee,
  updateMeeting,
  type ClubMeeting,
  type MeetingFtOption,
  type MeetingMemberOption,
} from "@/app/actions/meetings";
import { ConfirmDeleteModal } from "@/components/confirm-delete-modal";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { FormDialog } from "@/components/dashboard/form-dialog";
import { FormSection } from "@/components/dashboard/form-section";
import { ListRowActions } from "@/components/dashboard/list-row-actions";
import { SearchFilterBar, matchesSelection } from "@/components/dashboard/search-filter-bar";
import { SegmentedChoiceField } from "@/components/dashboard/segmented-choice-field";
import { InitialsAvatar } from "@/components/courses/initials-avatar";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CalendarClock,
  History,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
  UserRound,
  Users,
} from "lucide-react";
import { RemoteAvatar } from "@/components/remote-avatar";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

/** Select items can't have an empty value. */
const NO_FT = "none";

type MeetingFormState = {
  name: string;
  date: string;
  description: string;
  start_time: string;
  end_time: string;
};

type GuestFormState = {
  name: string;
  ft_connection: string;
};

function todayInputValue() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

const emptyMeetingForm = (): MeetingFormState => ({
  name: "",
  date: todayInputValue(),
  description: "",
  start_time: "10:00",
  end_time: "11:00",
});

const emptyGuestForm = (): GuestFormState => ({
  name: "",
  ft_connection: "",
});

function formatDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Date(year, month - 1, day).toLocaleDateString("ar-MA", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function formatTime(value: string) {
  return value.slice(0, 5);
}

export function MeetingsManager({
  meetings,
  members,
  ftConnections,
  canManage,
}: {
  meetings: ClubMeeting[];
  members: MeetingMemberOption[];
  ftConnections: MeetingFtOption[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [timing, setTiming] = useState<string[]>([]);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [modal, setModal] = useState<"create" | "edit" | "attendees" | null>(
    null,
  );
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<MeetingFormState>(emptyMeetingForm);
  const [guestForm, setGuestForm] = useState<GuestFormState>(emptyGuestForm);
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [attendeeTab, setAttendeeTab] = useState<"member" | "guest">("member");
  const [deleting, setDeleting] = useState<ClubMeeting | null>(null);

  useEffect(() => {
    if (!openMenuId && !modal) return;
    const onKey = (e: KeyboardEvent) => {
      // An open select closes itself first and marks the event as handled.
      if (e.key !== "Escape" || e.defaultPrevented) return;
      setOpenMenuId(null);
      closeModal();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openMenuId, modal]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const today = todayInputValue();
    return meetings.filter((meeting) => {
      const when = meeting.date >= today ? "upcoming" : "past";
      if (!matchesSelection(timing, when)) return false;
      if (!q) return true;
      return (
        meeting.name.toLowerCase().includes(q) ||
        (meeting.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [meetings, query, timing]);

  const activeMeeting =
    meetings.find((m) => m.id === editingId) ?? null;

  const availableMembers = useMemo(() => {
    if (!activeMeeting) return members;
    const taken = new Set(
      activeMeeting.attendees
        .filter((a) => a.member_id != null)
        .map((a) => a.member_id as number),
    );
    return members.filter((m) => !taken.has(m.id));
  }, [members, activeMeeting]);

  function openCreate() {
    if (!canManage) return;
    setForm(emptyMeetingForm());
    setEditingId(null);
    setModal("create");
    setOpenMenuId(null);
  }

  function openEdit(meeting: ClubMeeting) {
    if (!canManage) return;
    setForm({
      name: meeting.name,
      date: meeting.date,
      description: meeting.description ?? "",
      start_time: meeting.start_time,
      end_time: meeting.end_time,
    });
    setEditingId(meeting.id);
    setModal("edit");
    setOpenMenuId(null);
  }

  function openAttendees(meeting: ClubMeeting) {
    setEditingId(meeting.id);
    setGuestForm(emptyGuestForm());
    setSelectedMemberId("");
    setAttendeeTab("member");
    setModal("attendees");
    setOpenMenuId(null);
  }

  function closeModal() {
    setModal(null);
    setEditingId(null);
    setForm(emptyMeetingForm());
    setGuestForm(emptyGuestForm());
    setSelectedMemberId("");
  }

  function onSubmitMeeting(event: FormEvent) {
    event.preventDefault();
    if (!canManage) return;

    const payload = {
      name: form.name,
      date: form.date,
      description: form.description || null,
      start_time: form.start_time,
      end_time: form.end_time,
    };

    startTransition(async () => {
      const result =
        modal === "edit" && editingId
          ? await updateMeeting({ id: editingId, ...payload })
          : await createMeeting(payload);

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(modal === "edit" ? "تم تحديث اللقاء" : "تم إنشاء اللقاء");
      closeModal();
      router.refresh();
    });
  }

  function onConfirmDelete() {
    if (!canManage || !deleting) return;
    startTransition(async () => {
      const result = await deleteMeeting(deleting.id);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("تم حذف اللقاء");
      setDeleting(null);
      router.refresh();
    });
  }

  function onAddMember(event: FormEvent) {
    event.preventDefault();
    if (!canManage || !editingId || !selectedMemberId) return;

    startTransition(async () => {
      const result = await addMeetingMember({
        meeting_id: editingId,
        member_id: Number(selectedMemberId),
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("تمت إضافة العضو");
      setSelectedMemberId("");
      router.refresh();
    });
  }

  function onAddGuest(event: FormEvent) {
    event.preventDefault();
    if (!canManage || !editingId) return;

    startTransition(async () => {
      const result = await addMeetingGuest({
        meeting_id: editingId,
        name: guestForm.name,
        ft_connection: guestForm.ft_connection
          ? Number(guestForm.ft_connection)
          : null,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("تمت إضافة الضيف");
      setGuestForm(emptyGuestForm());
      router.refresh();
    });
  }

  function onRemoveAttendee(id: number) {
    if (!canManage) return;
    startTransition(async () => {
      const result = await removeMeetingAttendee(id);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("تمت الإزالة");
      router.refresh();
    });
  }

  const MAX_ATTENDEES = 7;
  const attendeeCount = meetings.reduce((sum, m) => sum + m.attendees.length, 0);
  const guestCount = meetings.reduce(
    (sum, m) => sum + m.attendees.filter((a) => a.kind === "guest").length,
    0,
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 pb-16 md:gap-10">
      <DashboardHeader
        eyebrow="تنظيم النادي"
        title="اللقاءات"
        description="أنشئ اللقاءات، حدّد الوقت، وسجّل حضور الأعضاء والضيوف."
        action={
          canManage && (
            <Button onClick={openCreate}>
              <Plus />
              لقاء جديد
            </Button>
          )
        }
        stats={[
          {
            key: "all",
            label: "اللقاءات",
            value: meetings.length,
            icon: <CalendarClock />,
          },
          {
            key: "attendees",
            label: "مجموع الحضور",
            value: attendeeCount,
            icon: <Users />,
          },
          {
            key: "guests",
            label: "منهم ضيوف",
            value: guestCount,
            icon: <UserPlus />,
          },
        ]}
      />

      <SearchFilterBar
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder="ابحث بالاسم أو الوصف…"
        menuTitle="تصفية اللقاءات"
        onReset={() => setTiming([])}
        groups={[
          {
            title: "الوقت",
            selected: timing,
            onChange: setTiming,
            options: [
              { key: "upcoming", label: "قادمة", tone: "sky", icon: <CalendarClock /> },
              { key: "past", label: "منتهية", tone: "slate", icon: <History /> },
            ],
          },
        ]}
      />

      {filtered.length > 0 ? (
        <ul className="space-y-3">
          {filtered.map((meeting) => (
            <li
              key={meeting.id}
              className="relative rounded-2xl border border-border/70 bg-background/80 p-4 sm:px-5 sm:py-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-kufam text-lg text-foreground">
                      {meeting.name}
                    </h3>
                    <Badge variant="muted">
                      <Users />
                      {meeting.attendees.length} حضور
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(meeting.date)} · {formatTime(meeting.start_time)}{" "}
                    – {formatTime(meeting.end_time)}
                  </p>
                  {meeting.description ? (
                    <p className="max-w-3xl text-sm leading-7 text-foreground/70">
                      {meeting.description}
                    </p>
                  ) : null}
                </div>

                <div className="relative shrink-0 self-start">
                  <ListRowActions
                    items={[
                      {
                        key: "attendees",
                        label: "الحضور",
                        icon: <Users className="size-3.5" />,
                        onClick: () => openAttendees(meeting),
                      },
                      ...(canManage
                        ? [
                            {
                              key: "edit",
                              label: "تعديل",
                              icon: <Pencil className="size-3.5" />,
                              onClick: () => openEdit(meeting),
                            },
                            {
                              key: "delete",
                              label: "حذف",
                              icon: <Trash2 className="size-3.5" />,
                              variant: "destructive" as const,
                              disabled: pending,
                              onClick: () => setDeleting(meeting),
                            },
                          ]
                        : []),
                    ]}
                    open={openMenuId === meeting.id}
                    onToggle={() =>
                      setOpenMenuId(
                        openMenuId === meeting.id ? null : meeting.id,
                      )
                    }
                    onClose={() => setOpenMenuId(null)}
                    menuPlacement="down"
                    ariaLabel="خيارات اللقاء"
                  />
                </div>
              </div>

              {meeting.attendees.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2 border-t border-border/70 pt-4">
                  {meeting.attendees.slice(0, MAX_ATTENDEES).map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center gap-2 rounded-full border border-border/70 bg-background px-2.5 py-1 text-xs"
                      title={a.kind === "guest" ? "ضيف" : "عضو"}
                    >
                      <RemoteAvatar
                        src={a.avatar}
                        alt=""
                        className="size-5 rounded-full object-cover"
                        fallback={
                          <span className="flex size-5 items-center justify-center rounded-full bg-primary/10 text-[10px] text-gold-800">
                            {a.name.charAt(0)}
                          </span>
                        }
                      />
                      <span className="max-w-24 truncate">{a.name}</span>
                    </div>
                  ))}
                  {meeting.attendees.length > MAX_ATTENDEES && (
                    <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                      +{meeting.attendees.length - MAX_ATTENDEES}
                    </span>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          size="page"
          icon={<CalendarClock />}
          title={meetings.length === 0 ? "لا لقاءات بعد" : "لا نتائج"}
          description={
            meetings.length === 0
              ? "تظهر لقاءات النادي هنا فور إضافتها."
              : "لا يوجد لقاء يطابق البحث أو التصفية."
          }
          action={
            meetings.length === 0 ? (
              canManage && (
                <Button size="sm" onClick={openCreate}>
                  <Plus />
                  لقاء جديد
                </Button>
              )
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setQuery("");
                  setTiming([]);
                }}
              >
                مسح الفلاتر
              </Button>
            )
          }
        />
      )}

      {canManage && (modal === "create" || modal === "edit") && (
        <FormDialog
          title={modal === "create" ? "لقاء جديد" : "تعديل اللقاء"}
          description="حدّد الاسم والتاريخ ووقت البداية والنهاية."
          onClose={closeModal}
          onSubmit={onSubmitMeeting}
          pending={pending}
          submitLabel="حفظ"
        >
          <div className="space-y-2">
            <Label htmlFor="meeting-name">الاسم</Label>
            <Input
              id="meeting-name"
              required
              autoFocus
              value={form.name}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, name: e.target.value }))
              }
              placeholder="مثال: اجتماع الفريق الأسبوعي"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="meeting-date">التاريخ</Label>
            <Input
              id="meeting-date"
              type="date"
              required
              value={form.date}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, date: e.target.value }))
              }
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="meeting-start">البداية</Label>
              <Input
                id="meeting-start"
                type="time"
                required
                value={form.start_time}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    start_time: e.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="meeting-end">النهاية</Label>
              <Input
                id="meeting-end"
                type="time"
                required
                value={form.end_time}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, end_time: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="meeting-desc">الوصف (اختياري)</Label>
            <Input
              id="meeting-desc"
              value={form.description}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
              placeholder="موضوع اللقاء أو ملاحظات…"
            />
          </div>
        </FormDialog>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleting)}
        title="حذف اللقاء"
        description={
          deleting ? `هل تريد حذف لقاء «${deleting.name}»؟` : ""
        }
        pending={pending}
        onCancel={() => {
          if (!pending) setDeleting(null);
        }}
        onConfirm={onConfirmDelete}
      />

      {modal === "attendees" && activeMeeting && (
        <FormDialog
          title="حضور اللقاء"
          description={activeMeeting.name}
          onClose={closeModal}
          pending={pending}
          cancelLabel="إغلاق"
          maxWidthClassName="max-w-lg"
        >
          {canManage && (
            <FormSection icon={<UserPlus />} title="إضافة حضور">
              <SegmentedChoiceField
                legend="من الحاضر؟"
                name="attendee-kind"
                value={attendeeTab}
                onChange={setAttendeeTab}
                options={[
                  {
                    value: "member",
                    label: "عضو",
                    icon: <UserRound />,
                    activeClassName:
                      "border-primary/40 bg-primary/10 text-foreground",
                  },
                  {
                    value: "guest",
                    label: "ضيف",
                    icon: <UserPlus />,
                    activeClassName:
                      "border-primary/40 bg-primary/10 text-foreground",
                  },
                ]}
              />

              {attendeeTab === "member" ? (
                <form onSubmit={onAddMember} className="space-y-2">
                  <Label htmlFor="add-member">العضو</Label>
                  <div className="flex gap-2">
                    <Select
                      value={selectedMemberId}
                      onValueChange={setSelectedMemberId}
                    >
                      <SelectTrigger
                        id="add-member"
                        className="min-w-0 bg-background"
                      >
                        <SelectValue placeholder="اختر عضواً…" />
                      </SelectTrigger>
                      <SelectContent>
                        {availableMembers.map((m) => (
                          <SelectItem key={m.id} value={String(m.id)}>
                            {m.name}
                            {m.login ? ` (@${m.login})` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={pending || !selectedMemberId}
                      className="shrink-0"
                    >
                      <Plus />
                      إضافة
                    </Button>
                  </div>
                </form>
              ) : (
                <form onSubmit={onAddGuest} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="guest-name">اسم الضيف</Label>
                    <Input
                      id="guest-name"
                      required
                      value={guestForm.name}
                      onChange={(e) =>
                        setGuestForm((prev) => ({
                          ...prev,
                          name: e.target.value,
                        }))
                      }
                      className="bg-background"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="guest-ft">حساب 42 (اختياري)</Label>
                    <Select
                      value={guestForm.ft_connection || NO_FT}
                      onValueChange={(value) =>
                        setGuestForm((prev) => ({
                          ...prev,
                          ft_connection: value === NO_FT ? "" : value,
                        }))
                      }
                    >
                      <SelectTrigger id="guest-ft" className="bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NO_FT}>بدون ربط</SelectItem>
                        {ftConnections.map((c) => (
                          <SelectItem key={c.id} value={String(c.id)}>
                            {c.login}
                            {c.name ? ` — ${c.name}` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button type="submit" size="sm" disabled={pending}>
                    <Plus />
                    إضافة
                  </Button>
                </form>
              )}
            </FormSection>
          )}

          <FormSection
            icon={<Users />}
            title="قائمة الحضور"
            aside={
              <Badge variant="muted">{activeMeeting.attendees.length}</Badge>
            }
          >
            {activeMeeting.attendees.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                لا حضور بعد.
              </p>
            ) : (
              <ul className="space-y-2">
                {activeMeeting.attendees.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <RemoteAvatar
                        src={a.avatar}
                        alt=""
                        className="size-9 shrink-0 rounded-xl object-cover"
                        fallback={
                          <InitialsAvatar
                            name={a.name}
                            className="size-9 rounded-xl text-xs"
                          />
                        }
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {a.name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {a.kind === "member" ? "عضو" : "ضيف"}
                          {a.login ? (
                            <>
                              {" · "}
                              <Link
                                href={`https://profile.intra.42.fr/users/${a.login}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="transition-colors hover:text-primary"
                              >
                                <bdi>@{a.login}</bdi>
                              </Link>
                            </>
                          ) : null}
                        </p>
                      </div>
                    </div>
                    {canManage && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={pending}
                        onClick={() => onRemoveAttendee(a.id)}
                        aria-label={`إزالة ${a.name}`}
                        title="إزالة"
                        className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </FormSection>
        </FormDialog>
      )}
    </div>
  );
}
