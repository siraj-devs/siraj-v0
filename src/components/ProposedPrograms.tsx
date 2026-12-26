import { getProposedPrograms, type ProgramLinks } from "@/app/actions/content";
import DecorativeLines from "@/components/DecorativeLines";
import { Rosette } from "@/components/islamic-motif";
import { SocialIcon } from "@/components/social-icon";
import { toArabicIndic } from "@/lib/utils";
import { Globe } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

function ProgramLinksRow({ links }: { links: ProgramLinks }) {
  const items = [
    {
      key: "website",
      href: links.website,
      label: "الموقع",
      icon: <Globe className="size-4" />,
    },
    {
      key: "telegram",
      href: links.telegram,
      label: "تيليجرام",
      icon: <SocialIcon label="telegram" title="" className="size-4" />,
    },
    {
      key: "whatsapp",
      href: links.whatsapp,
      label: "واتساب",
      icon: <SocialIcon label="whatsapp" title="" className="size-4" />,
    },
    {
      key: "instagram",
      href: links.instagram,
      label: "إنستغرام",
      icon: <SocialIcon label="instagram" title="" className="size-4" />,
    },
    {
      key: "facebook",
      href: links.facebook,
      label: "فيسبوك",
      icon: <SocialIcon label="facebook" title="" className="size-4" />,
    },
    {
      key: "twitter",
      href: links.twitter,
      label: "X",
      icon: <SocialIcon label="x" title="" className="size-4" />,
    },
    {
      key: "youtube",
      href: links.youtube,
      label: "يوتيوب",
      icon: <SocialIcon label="youtube" title="" className="size-4" />,
    },
  ].flatMap((item) => {
    const href = item.href;
    if (!href) return [];
    return [{ key: item.key, label: item.label, icon: item.icon, href }];
  });

  if (items.length === 0) return null;

  return (
    <div className="relative mt-6 flex flex-wrap items-center justify-center gap-2">
      {items.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={item.label}
          title={item.label}
          className="flex size-10 items-center justify-center rounded-full border border-border/80 text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
        >
          {item.icon}
        </Link>
      ))}
    </div>
  );
}

function ProposedProgramCard({
  index,
  imageSrc,
  title,
  description,
  links,
}: {
  index: number;
  imageSrc: string | null;
  title: string;
  description: string;
  links: ProgramLinks;
}) {
  return (
    <div className="group relative flex h-full flex-col items-center overflow-hidden rounded-2xl border border-border/80 bg-background/60 px-6 py-12 text-center shadow-[0_4px_24px_-16px_color-mix(in_oklch,var(--foreground)_8%,transparent)] transition-all duration-300 motion-safe:hover:-translate-y-1 hover:border-primary/35 hover:shadow-[0_18px_60px_-28px_color-mix(in_oklch,var(--primary)_28%,transparent)] md:px-8 md:py-14">
      <Rosette className="pointer-events-none absolute -right-6 -bottom-6 size-28 text-primary/5 transition-transform duration-500 motion-safe:group-hover:rotate-12" />

      <div className="relative mb-8">
        <div
          aria-hidden
          className="absolute inset-0 scale-125 rounded-full opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style={{
            background:
              "radial-gradient(circle, color-mix(in oklch, var(--primary) 35%, transparent) 0%, transparent 70%)",
          }}
        />
        {imageSrc ? (
          <Image
            width={140}
            height={140}
            src={imageSrc}
            alt={title}
            className="relative size-28 rounded-full border border-primary/20 object-cover transition-transform duration-300 motion-safe:group-hover:scale-105 md:size-32"
          />
        ) : (
          <div className="relative flex size-28 items-center justify-center rounded-full border border-primary/20 bg-muted font-kufam text-2xl text-muted-foreground md:size-32">
            {toArabicIndic(index)}
          </div>
        )}
      </div>
      <h3 className="relative mb-3 font-kufam text-xl font-medium text-foreground md:text-2xl">
        {title}
      </h3>
      <p className="relative max-w-sm text-base leading-8 text-foreground/70 md:text-lg">
        {description}
      </p>
      <ProgramLinksRow links={links} />
    </div>
  );
}

export default async function ProposedPrograms() {
  let programs: Awaited<ReturnType<typeof getProposedPrograms>> = [];
  try {
    programs = await getProposedPrograms();
  } catch (error) {
    console.error("Failed to load proposed programs:", error);
  }

  if (programs.length === 0) return null;

  return (
    <section
      id="programs"
      className="flex scroll-mt-24 flex-col gap-10 md:gap-14 lg:scroll-mt-28"
    >
      <DecorativeLines
        index={3}
        eyebrow="ماذا نقترح؟"
        title="البرامج المقترحة"
      />
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
        {programs.map((program, i) => (
          <ProposedProgramCard
            key={program.id}
            index={i + 1}
            imageSrc={program.image}
            title={program.name}
            description={program.description}
            links={program.links}
          />
        ))}
      </div>
    </section>
  );
}
