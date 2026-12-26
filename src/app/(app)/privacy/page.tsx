import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "سياسة الخصوصية | سراج",
  description: "البيانات التي تحفظها منصة سراج، وسبب حفظها، وكيف تطلب حذفها.",
};

const SECTIONS: { title: string; paragraphs?: string[]; items?: string[] }[] = [
  {
    title: "ما نحفظه",
    items: [
      "بيانات ملفك: الاسم والجنس ورقم الهاتف.",
      "بيانات الحساب الذي تسجّل الدخول به (42 أو ديسكورد أو Google): المعرّف والاسم والصورة، والبريد الإلكتروني إن وفّره الحساب.",
      "مشاركتك في الأنشطة: الدورات التي التحقت بها، وتقدّمك في الدروس والمهام، وإجاباتك في التقويمات، وتقييمك للدورات.",
      "ما تكتبه في طلب الانضمام إلى النادي.",
    ],
  },
  {
    title: "لماذا نحفظه",
    items: [
      "لتسجيل دخولك وإدارة عضويتك.",
      "لمتابعة تعلّمك ومساعدة المشرفين على مرافقتك.",
      "للتواصل معك وإضافتك إلى مجموعة واتساب الخاصة بدفعتك.",
    ],
  },
  {
    title: "توثيق رقم الهاتف عبر واتساب",
    paragraphs: [
      "عندما تختار توثيق رقمك، ترسل رمزاً من واتساب إلى رقم سراج، فنعرف الرقم الذي أُرسل منه ونقارنه برقم ملفك. ويمكن لإدارة النادي توثيق رقمك يدوياً، فنسجّل من وثّقه. نحفظ الرقم وتاريخ توثيقه، ولا نحفظ نص رسالتك. تمر الرسالة عبر خدمة واتساب للأعمال التابعة لشركة Meta.",
    ],
  },
  {
    title: "من يطّلع عليه",
    items: [
      "إدارة النادي ومن تمنحه صلاحية الاطلاع على بيانات الأعضاء.",
      "مشرفو دفعتك: اسمك ورقم هاتفك وتقدّمك.",
      "مزوّدو الخدمات التي تعمل بها المنصة، مثل الاستضافة وقاعدة البيانات وإحصاءات الزيارات وواتساب.",
    ],
    paragraphs: ["لا نبيع بياناتك."],
  },
  {
    title: "التعديل والحذف",
    paragraphs: [
      "يمكنك تعديل اسمك ورقمك من ملفك الشخصي في أي وقت. ولحذف حسابك وبياناتك، تواصل مع إدارة النادي عبر حساباتنا الموجودة أسفل الصفحة.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <article className="mx-auto w-full max-w-2xl py-12 md:py-16">
      <header className="space-y-3">
        <h1 className="font-kufam text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
          سياسة الخصوصية
        </h1>
        <p className="leading-8 text-muted-foreground">
          سراج منصة نادٍ طلابي. توضح هذه الصفحة البيانات التي نحفظها عنك وسبب
          حفظها.
        </p>
        <p className="text-sm text-muted-foreground">
          آخر تحديث: <time dateTime="2026-12-25">25 دجنبر 2026</time>
        </p>
      </header>

      <div className="mt-10 space-y-10">
        {SECTIONS.map((section) => (
          <section key={section.title} className="space-y-3">
            <h2 className="font-kufam text-xl font-medium text-foreground">
              {section.title}
            </h2>
            {section.items && (
              <ul className="list-disc space-y-2 ps-5 leading-8 text-foreground/80 marker:text-primary">
                {section.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
            {section.paragraphs?.map((paragraph) => (
              <p key={paragraph} className="leading-8 text-foreground/80">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>
    </article>
  );
}
