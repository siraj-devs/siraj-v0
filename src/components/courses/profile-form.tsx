"use client";

import {
  type MemberDcConnection,
  type MemberFtConnection,
  type MemberGoogleConnection,
  saveMyProfile,
  unlinkMyConnection,
} from "@/app/actions/profiles";
import type { PhoneVerificationState } from "@/app/actions/phone-verification";
import { PhoneVerification } from "@/components/courses/phone-verification";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { FormSection } from "@/components/dashboard/form-section";
import {
  DiscordIcon,
  FortyTwoIcon,
  GoogleIcon,
} from "@/components/member-brand-icons";
import { MemberGenderField } from "@/components/member-gender-field";
import { PhoneStatusBadge } from "@/components/phone-status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, REQUIRED_MARK } from "@/components/ui/label";
import {
  PHONE_VERIFICATION_ANCHOR,
  isClassWhatsappGroupPath,
} from "@/lib/learning-paths";
import type { AppMember } from "@/lib/members";
import {
  INVALID_PHONE_MESSAGE,
  isValidPhone,
  samePhone,
} from "@/lib/phone";
import {
  isArabicNamePart,
  isMemberGender,
  type MemberGender,
} from "@/lib/profile-fields";
import { encodeOAuthState } from "@/lib/oauth-state";
import { RemoteAvatar } from "@/components/remote-avatar";
import { Phone, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { toast } from "sonner";

type Provider = "42" | "discord" | "google";

/** One login account: its name, or a button to link it. */
function LinkedAccount({
  label,
  icon,
  avatar,
  value,
  canUnlink,
  pending,
  onLink,
  onUnlink,
}: {
  label: string;
  icon: ReactNode;
  avatar?: string | null;
  /** Null when no account is linked. */
  value: string | null;
  canUnlink: boolean;
  pending: boolean;
  onLink: () => void;
  onUnlink: () => void;
}) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/80 px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted text-foreground [&_svg]:size-5">
          <RemoteAvatar
            src={avatar}
            alt=""
            className="size-10 rounded-xl object-cover"
            fallback={icon}
          />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <bdi
            className={`block truncate font-medium ${
              value ? "text-foreground" : "text-muted-foreground"
            }`}
          >
            {value ?? "غير مربوط"}
          </bdi>
        </div>
      </div>
      {value == null ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="shrink-0"
          disabled={pending}
          onClick={onLink}
        >
          ربط
        </Button>
      ) : canUnlink ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
          disabled={pending}
          onClick={onUnlink}
        >
          إلغاء الربط
        </Button>
      ) : null}
    </div>
  );
}

const LINK_ERROR_MESSAGES: Record<string, string> = {
  unauthenticated: "يجب تسجيل الدخول أولاً لربط الحساب",
  not_member: "أكمل ملفك قبل ربط حساب إضافي",
  already_linked: "هذا النوع من الحساب مربوط مسبقاً",
  connection_taken: "هذا الحساب مرتبط بعضو آخر",
  update_failed: "تعذر ربط الحساب",
  oauth_error: "فشل التفويض من مزود الحساب",
  no_code: "لم يكتمل التفويض",
  user_info_error: "تعذر جلب بيانات الحساب",
  connection_failed: "تعذر حفظ الاتصال",
};

export function ProfileForm({
  member,
  complete,
  ftConnection,
  dcConnection,
  googleConnection,
  sessionProvider,
  redirectTo,
  linkedProvider,
  linkError,
  phoneVerification,
}: {
  member: AppMember | null;
  complete: boolean;
  ftConnection: MemberFtConnection | null;
  dcConnection: MemberDcConnection | null;
  googleConnection: MemberGoogleConnection | null;
  sessionProvider: Provider;
  redirectTo?: string;
  linkedProvider?: Provider;
  linkError?: string;
  /** Null when the club's WhatsApp isn't connected. */
  phoneVerification: PhoneVerificationState | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [firstName, setFirstName] = useState(member?.first_name ?? "");
  const [lastName, setLastName] = useState(member?.last_name ?? "");
  const [phone, setPhone] = useState(
    // Back to the new number they were verifying before a reload.
    (phoneVerification && "newPhone" in phoneVerification
      ? phoneVerification.newPhone
      : null) ??
      member?.phone ??
      "",
  );
  // Never saved from the form: it is replaced once the new one is verified.
  const [justVerified, setJustVerified] = useState<string | null>(null);
  const verifiedPhone =
    justVerified ?? (member?.phone_verified_at ? member.phone : null);
  const replacingPhone =
    verifiedPhone != null && !samePhone(phone, verifiedPhone);
  const [gender, setGender] = useState<MemberGender | "">(member?.gender ?? "");

  useEffect(() => {
    if (linkedProvider) {
      toast.success(
        linkedProvider === "42"
          ? "تم ربط حساب 42 بنجاح"
          : linkedProvider === "discord"
            ? "تم ربط حساب ديسكورد بنجاح"
            : "تم ربط حساب Google بنجاح",
      );
      router.replace("/profile");
      return;
    }
    if (linkError) {
      toast.error(LINK_ERROR_MESSAGES[linkError] ?? "تعذر ربط الحساب");
      router.replace("/profile");
    }
  }, [linkedProvider, linkError, router]);

  const canSubmit = useMemo(() => {
    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    const trimmedPhone = (verifiedPhone ?? phone).trim();

    if (
      !isArabicNamePart(trimmedFirst) ||
      !isArabicNamePart(trimmedLast) ||
      !isValidPhone(trimmedPhone) ||
      !isMemberGender(gender)
    ) {
      return false;
    }

    if (member) {
      const sameAsCurrent =
        trimmedFirst === member.first_name.trim() &&
        trimmedLast === member.last_name.trim() &&
        trimmedPhone === (member.phone ?? "").trim() &&
        gender === member.gender;
      if (sameAsCurrent) return false;
    }

    return true;
  }, [firstName, lastName, phone, verifiedPhone, gender, member]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;

    startTransition(async () => {
      if (!isMemberGender(gender)) return;
      const result = await saveMyProfile({
        first_name: firstName,
        last_name: lastName,
        phone: verifiedPhone ?? phone,
        gender,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("تم حفظ الملف");
      router.refresh();
      if (redirectTo) router.push(redirectTo);
    });
  }

  const phoneVerified = verifiedPhone != null && !replacingPhone;
  const phoneInvalid = phone.trim() !== "" && !isValidPhone(phone);

  // They were sent here on the way to their class's WhatsApp group.
  const whatsappGroupPath =
    redirectTo && isClassWhatsappGroupPath(redirectTo) ? redirectTo : null;

  const onPhoneVerified = useCallback(
    (verified: string) => {
      setPhone(verified);
      setJustVerified(verified);
      toast.success("تم توثيق رقمك");
      if (whatsappGroupPath) {
        // A full navigation: it ends in WhatsApp, outside the app.
        window.location.assign(whatsappGroupPath);
        return;
      }
      router.refresh();
    },
    [router, whatsappGroupPath],
  );

  function startLink(provider: Provider) {
    const state = encodeOAuthState({ redirect: "/profile", link: true });
    const base =
      provider === "discord"
        ? "/api/auth/discord"
        : provider === "google"
          ? "/api/auth/google"
          : "/api/auth/42";
    router.push(`${base}?state=${state}`);
  }

  function onUnlink(provider: Provider) {
    startTransition(async () => {
      const result = await unlinkMyConnection(provider);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(
        provider === "42"
          ? "تم إلغاء ربط حساب 42"
          : provider === "discord"
            ? "تم إلغاء ربط حساب ديسكورد"
            : "تم إلغاء ربط حساب Google",
      );
      router.refresh();
    });
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 pb-16 md:gap-10">
      <DashboardHeader
        eyebrow="حسابك"
        title="الملف الشخصي"
        description="الاسم بالعربية والجنس ورقم الهاتف كافية لاستخدام الدورات."
      />

      {complete && member && (
        <section className="space-y-4 rounded-3xl border border-border/70 bg-background/80 p-4 sm:p-8">
          <div>
            <h2 className="font-kufam text-xl font-semibold text-foreground">
              الحسابات المرتبطة
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              يمكنك ربط حساب 42 وديسكورد وGoogle بنفس العضوية دون تسجيل خروج.
              إلغاء الربط متاح للحساب الذي لم تسجّل الدخول به.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <LinkedAccount
              label="حساب 42"
              icon={<FortyTwoIcon />}
              avatar={ftConnection?.avatar}
              value={ftConnection ? `@${ftConnection.login}` : null}
              canUnlink={sessionProvider !== "42"}
              pending={pending}
              onLink={() => startLink("42")}
              onUnlink={() => onUnlink("42")}
            />
            <LinkedAccount
              label="ديسكورد"
              icon={<DiscordIcon />}
              avatar={dcConnection?.avatar}
              value={dcConnection ? `@${dcConnection.username}` : null}
              canUnlink={sessionProvider !== "discord"}
              pending={pending}
              onLink={() => startLink("discord")}
              onUnlink={() => onUnlink("discord")}
            />
            <LinkedAccount
              label="Google"
              icon={<GoogleIcon />}
              avatar={googleConnection?.avatar}
              value={
                googleConnection
                  ? (googleConnection.email ?? googleConnection.name ?? "مربوط")
                  : null
              }
              canUnlink={sessionProvider !== "google"}
              pending={pending}
              onLink={() => startLink("google")}
              onUnlink={() => onUnlink("google")}
            />
          </div>
        </section>
      )}

      <form
        onSubmit={onSubmit}
        className="space-y-5 rounded-3xl border border-border/70 bg-background/80 p-4 sm:p-8"
      >
        <h2 className="font-kufam text-xl font-semibold text-foreground">
          بياناتك
        </h2>

        <FormSection
          icon={<UserRound />}
          title="البيانات الأساسية"
          hint="الاسم بالعربية والجنس."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label className={REQUIRED_MARK} htmlFor="profile-first-name">الاسم الأول</Label>
              <Input
                id="profile-first-name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                required
                disabled={pending}
                autoFocus
                placeholder="مثال: أحمد"
                dir="rtl"
              />
              {firstName.trim() && !isArabicNamePart(firstName) ? (
                <p className="text-xs text-destructive">
                  الاسم الأول يجب أن يكون بالعربية فقط
                </p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label className={REQUIRED_MARK} htmlFor="profile-last-name">اسم العائلة</Label>
              <Input
                id="profile-last-name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                required
                disabled={pending}
                placeholder="مثال: العلوي"
                dir="rtl"
              />
              {lastName.trim() && !isArabicNamePart(lastName) ? (
                <p className="text-xs text-destructive">
                  اسم العائلة يجب أن يكون بالعربية فقط
                </p>
              ) : null}
            </div>
          </div>

          <MemberGenderField value={gender} onChange={setGender} disabled={pending} />
        </FormSection>

        <FormSection
          icon={<Phone />}
          title="رقم الهاتف"
          hint="يلزم توثيقه للالتحاق بدورة."
          aside={member ? <PhoneStatusBadge verified={phoneVerified} /> : undefined}
        >
          <div className="space-y-2">
            <Label className={REQUIRED_MARK} htmlFor="profile-phone">الرقم</Label>
            <Input
              id="profile-phone"
              type="tel"
              dir="ltr"
              className="text-end"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              minLength={8}
              disabled={pending}
              aria-invalid={phoneInvalid}
              aria-describedby={phoneInvalid ? "profile-phone-error" : undefined}
            />
            {phoneInvalid && (
              <p
                id="profile-phone-error"
                className="text-xs leading-5 text-destructive"
              >
                {INVALID_PHONE_MESSAGE}
              </p>
            )}
            {replacingPhone && !phoneVerification && (
              <p className="text-xs leading-5 text-muted-foreground">
                تغيير الرقم الموثّق غير متاح حالياً، وسيبقى رقمك الحالي.
              </p>
            )}
          </div>

          {member && !phoneVerified && phoneVerification && (
            <div
              id={PHONE_VERIFICATION_ANCHOR}
              className="scroll-mt-28 space-y-3"
            >
              {whatsappGroupPath && !verifiedPhone && (
                <p
                  role="status"
                  className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-7 text-amber-900"
                >
                  وثّق رقمك لتنضم إلى مجموعة واتساب. ستُفتح المجموعة تلقائياً بعد
                  التوثيق.
                </p>
              )}
              <PhoneVerification
                initialState={phoneVerification}
                verifiedPhone={verifiedPhone}
                formPhone={phone}
                blocked={
                  !isValidPhone(phone)
                    ? "invalid"
                    : !verifiedPhone && phone.trim() !== (member.phone ?? "").trim()
                      ? "unsaved"
                      : null
                }
                onVerified={onPhoneVerified}
                onKeepCurrent={() => setPhone(verifiedPhone ?? "")}
              />
            </div>
          )}
        </FormSection>

        <Button
          type="submit"
          disabled={pending || !canSubmit}
          className="w-full sm:w-auto"
        >
          {pending ? "جاري الحفظ…" : member ? "حفظ التعديلات" : "حفظ الملف"}
        </Button>
      </form>
    </div>
  );
}
