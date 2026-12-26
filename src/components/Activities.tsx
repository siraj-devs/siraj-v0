import {
  BookOpenIcon,
  HandCoinsIcon,
  MoonStarsIcon,
  TrophyIcon,
} from "@phosphor-icons/react/ssr";
import type { ReactNode } from "react";

/** Pointed arch, drawn from the bottom of a 160×200 box. */
const ARCH = "M0 200V92C0 52 46 40 80 0C114 40 160 52 160 92V200Z";

/** Outer to inner. */
const ARCH_LAYERS = [
  { scale: 1, className: "fill-primary/10" },
  { scale: 0.75, className: "fill-primary/20" },
];

/** Shrinks an arch toward the middle of its base, so every layer shares it. */
function archTransform(scale: number) {
  return `translate(80 200) scale(${scale}) translate(-80 -200)`;
}

/** A small lamp niche in the corner of the card, quiet next to the text. */
function LampArch({ icon }: { icon: ReactNode }) {
  return (
    <div className="relative h-24 w-20 shrink-0 self-end lg:h-32 lg:w-28">
      <svg
        viewBox="0 0 160 200"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full"
        aria-hidden
      >
        {ARCH_LAYERS.map((layer) => (
          <path
            key={layer.scale}
            d={ARCH}
            transform={archTransform(layer.scale)}
            className={layer.className}
          />
        ))}
      </svg>
      <div className="absolute inset-x-0 bottom-4 flex justify-center text-gold-800 lg:bottom-6 [&_svg]:size-6 lg:[&_svg]:size-7">
        {icon}
      </div>
    </div>
  );
}

function ActivityCard({
  title,
  description,
  icon,
  className,
}: {
  title: string;
  description: string;
  icon: ReactNode;
  className: string;
}) {
  return (
    <li
      className={`flex justify-between gap-4 overflow-hidden rounded-3xl border border-border/60 ps-6 pe-4 pt-7 sm:pt-8 lg:gap-8 lg:ps-8 lg:pe-8 ${className}`}
    >
      <div className="pb-7 sm:pb-8">
        <h3 className="font-kufam text-xl font-medium text-foreground md:text-2xl">
          {title}
        </h3>
        <p className="mt-3 max-w-sm text-base leading-8 text-foreground/70">
          {description}
        </p>
      </div>
      <LampArch icon={icon} />
    </li>
  );
}

const ACTIVITIES = [
  {
    title: "أمسيات تربوية",
    description:
      "عقد مجالس ولقاءات أسبوعية مخصصة لتدارس آيات الذكر الحكيم وأحاديث النبي عليه الصلاة والسلام بهدف تعزيز الوعي.",
    icon: <MoonStarsIcon weight="fill" />,
  },
  {
    title: "المبادرات الخيرية",
    description:
      "تنظيم حملات لجمع التبرعات لصالح مشاريع لكفالة الأيتام، أو لتوفير الماء عبر حفر الآبار، أو لترميم وإصلاح مدارس بالقرى.",
    icon: <HandCoinsIcon weight="fill" />,
  },
  {
    title: "حلق القرآن",
    description:
      "الإشراف على حلقات منتظمة لتحفيظ القرآن الكريم، مع التركيز على إتقان أحكام التجويد.",
    icon: <BookOpenIcon weight="fill" />,
  },
  {
    title: "المسابقات القرآنية",
    description:
      "إقامة مسابقات بين الطلبة في تلاوة القرآن الكريم، حيث نكتشف الأصوات ونكرم أهل القرآن",
    icon: <TrophyIcon weight="fill" />,
  },
];

/** Neighbours never share a tint: alternate in one column, checkerboard in two. */
const TINTS = [
  "bg-gold-100",
  "bg-gold-50",
  "bg-gold-100 sm:bg-gold-50",
  "bg-gold-50 sm:bg-gold-100",
];

export default function Activities() {
  return (
    <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:gap-7">
      {ACTIVITIES.map((activity, index) => (
        <ActivityCard
          key={activity.title}
          title={activity.title}
          description={activity.description}
          icon={activity.icon}
          className={TINTS[index % TINTS.length]}
        />
      ))}
    </ul>
  );
}
