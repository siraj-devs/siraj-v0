"use client";

import { submitJoinForm } from "@/app/actions/submit-form";
import DecorativeLines from "@/components/DecorativeLines";
import { FormSection } from "@/components/dashboard/form-section";
import { TeamIcon } from "@/components/team-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, REQUIRED_MARK } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TagInput } from "@/components/ui/tag-input";
import { Textarea } from "@/components/ui/textarea";
import { INVALID_PHONE_MESSAGE, isValidPhone } from "@/lib/phone";
import {
  SUBMISSION_AVAILABILITY_LABELS,
  SUBMISSION_TEAM_LABELS,
} from "@/lib/submission-labels";
import { cn } from "@/lib/utils";
import { MessageSquareText, UserRound, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

interface UserData {
  id: string;
  name: string;
  email?: string;
  login: string;
  image?: string | null;
}

export function JoinForm({ userData }: { userData?: UserData }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [tel, setTel] = useState("");
  const [team, setTeam] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [about, setAbout] = useState("");
  const [availability, setavailability] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleArabicNameChange = (value: string) => {
    if (
      /^[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\s]*$/.test(
        value,
      )
    ) {
      setName(value);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedName = name.trim();

    if (
      !userData?.id ||
      !trimmedName ||
      !email ||
      !team ||
      skills.length === 0 ||
      !about
    ) {
      toast.error("يرجى ملء جميع الحقول الإلزامية");
      return;
    }

    if (
      !/^[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\s]+$/.test(
        trimmedName,
      )
    ) {
      toast.error("الاسم الكامل يجب أن يكون بالعربية فقط");
      return;
    }

    if (!isValidPhone(tel)) {
      toast.error(INVALID_PHONE_MESSAGE);
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await submitJoinForm({
        name: trimmedName,
        email,
        tel,
        team,
        skills,
        about,
        availability,
        notes,
      });

      if (result.success) {
        toast.success("تم إرسال طلبك بنجاح!");
        router.refresh();
      } else {
        toast.error(result.message);
      }
    } catch {
      toast.error("حدث خطأ أثناء إرسال الطلب. يرجى المحاولة مرة أخرى.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl py-10 pb-16 md:py-14">
      <div className="mb-10 md:mb-14">
        <DecorativeLines
          as="h1"
          eyebrow="إنضم إلينا"
          title="هل ترغب في أن تكون جزءًا من سراج؟"
          description="يسعدنا اهتمامك! يرجى ملء النموذج التالي حتى نتعرف عليك أكثر ونوجهك إلى الفريق الأنسب لمهاراتك واهتماماتك."
        />
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <p className="text-sm text-muted-foreground">
          الخانات المعلّمة بـ <span className="text-destructive">*</span>{" "}
          إلزامية.
        </p>

        <FormSection
          titleAs="h2"
          icon={<UserRound />}
          title="المعلومات الشخصية"
          className="space-y-5 sm:p-6"
        >
          <div className="grid gap-2">
            <Label htmlFor="name" className={REQUIRED_MARK}>
              الاسم الكامل
            </Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => handleArabicNameChange(e.target.value)}
              className="h-10 bg-background"
              placeholder="أحمد العلوي"
              required
              autoComplete="name"
              aria-describedby="name-hint"
            />
            <p id="name-hint" className="text-xs text-muted-foreground">
              يُسمح فقط بالحروف العربية.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="tel" className={REQUIRED_MARK}>
                رقم الهاتف
              </Label>
              <Input
                id="tel"
                type="tel"
                maxLength={10}
                value={tel}
                onChange={(e) => {
                  if (/^[0-9]*$/.test(e.target.value)) setTel(e.target.value);
                }}
                className="h-10 bg-background"
                placeholder="06XX1XXX7X"
                dir="ltr"
                required
                autoComplete="tel-national"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="email" className={REQUIRED_MARK}>
                البريد الإلكتروني
              </Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-10 bg-background"
                placeholder="ahmed@alaoui.ma"
                dir="ltr"
                required
                autoComplete="email"
              />
            </div>
          </div>
        </FormSection>

        <FormSection
          titleAs="h2"
          icon={<Users />}
          title="الفريق والمهارات"
          className="space-y-5 sm:p-6"
        >
          <div className="grid gap-2">
            <Label htmlFor="team" className={REQUIRED_MARK}>
              الفريق الذي ترغب في الانضمام إليه
            </Label>
            <Select value={team} onValueChange={setTeam} required>
              <SelectTrigger
                id="team"
                className="h-10 cursor-pointer gap-2 bg-background text-base md:text-sm [&>span]:flex-1 [&>span]:text-start"
              >
                {team && (
                  <TeamIcon
                    team={team}
                    className="size-4 shrink-0 text-primary"
                  />
                )}
                <SelectValue placeholder="اختر الفريق">
                  {SUBMISSION_TEAM_LABELS[team]}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {Object.entries(SUBMISSION_TEAM_LABELS).map(
                  ([value, label]) => (
                    <SelectItem
                      key={value}
                      value={value}
                      className="cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <TeamIcon
                          team={value}
                          className="size-4 shrink-0 text-primary"
                        />
                        {label}
                      </span>
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="skills" className={REQUIRED_MARK}>
              المهارات أو الأدوات التي تتقنها
            </Label>
            <TagInput
              id="skills"
              tags={skills}
              onTagsChange={setSkills}
              placeholder="تصميم جرافيك، مونتاج فيديو..."
              maxTags={10}
              maxLength={30}
            />
          </div>
        </FormSection>

        <FormSection
          titleAs="h2"
          icon={<MessageSquareText />}
          title="نبذة عنك ووقتك"
          className="space-y-5 sm:p-6"
        >
          <div className="grid gap-2">
            <Label htmlFor="about" className={REQUIRED_MARK}>
              نبذة مختصرة عنك، شغفك، هواياتك؟
            </Label>
            <Textarea
              id="about"
              value={about}
              maxLength={250}
              onChange={(e) => setAbout(e.target.value)}
              className="min-h-32 resize-none bg-background leading-7"
              placeholder="أحب التصميم والإبداع، أتطلع إلى تطوير مهاراتي في تجربة المستخدم..."
              aria-describedby="about-hint"
            />
            <p
              id="about-hint"
              className="flex items-start justify-between gap-4 text-xs text-muted-foreground"
            >
              <span>
                شاركنا نبذة قصيرة عنك، ما يثير شغفك، وطموحاتك المستقبلية.
              </span>
              <span dir="ltr" className="shrink-0 tabular-nums">
                {about.length}/250
              </span>
            </p>
          </div>

          <div className="grid gap-2">
            <Label id="availability-label" className={REQUIRED_MARK}>
              الوقت الذي يمكنك تخصيصه أسبوعيًا؟
            </Label>
            <RadioGroup
              dir="rtl"
              value={availability}
              onValueChange={setavailability}
              aria-labelledby="availability-label"
              className="gap-2.5 sm:grid-cols-3"
            >
              {Object.entries(SUBMISSION_AVAILABILITY_LABELS).map(
                ([value, label]) => (
                  <label
                    key={value}
                    htmlFor={value}
                    className={cn(
                      "flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-3 text-sm transition-colors",
                      availability === value
                        ? "border-primary/60 bg-primary/8 text-foreground"
                        : "border-border bg-background text-foreground/80 hover:border-primary/30 hover:bg-muted/40",
                    )}
                  >
                    <RadioGroupItem
                      value={value}
                      id={value}
                      className="shrink-0"
                    />
                    {label}
                  </label>
                ),
              )}
            </RadioGroup>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="notes">ملاحظات إضافية أو اقتراحات</Label>
            <Textarea
              id="notes"
              value={notes}
              maxLength={250}
              onChange={(e) => setNotes(e.target.value)}
              className="min-h-32 resize-none bg-background leading-7"
              placeholder="شاركنا ملاحظاتك أو أي أفكار قد تساعدنا في تحسين تجربتك..."
              aria-describedby="notes-hint"
            />
            <p
              id="notes-hint"
              className="flex items-start justify-between gap-4 text-xs text-muted-foreground"
            >
              <span>اختياري: يمكنك إضافة أي معلومات إضافية تراها مهمة.</span>
              <span dir="ltr" className="shrink-0 tabular-nums">
                {notes.length}/250
              </span>
            </p>
          </div>
        </FormSection>

        <div className="flex flex-col items-center gap-6 pt-4">
          <p className="max-w-md text-center text-sm leading-7 text-muted-foreground">
            جميع المعلومات التي تقدمها سرية، وتُستخدم فقط لأغراض تقييم الانضمام،
            ولن تتم مشاركتها مع أي طرف ثالث.
          </p>
          <Button
            type="submit"
            size="lg"
            disabled={
              isSubmitting ||
              !userData?.id ||
              !availability ||
              !tel ||
              !name.trim() ||
              !email ||
              !team ||
              skills.length === 0 ||
              !about
            }
          >
            {isSubmitting ? "جاري الإرسال..." : "إرسال الطلب"}
          </Button>
        </div>
      </form>
    </div>
  );
}
