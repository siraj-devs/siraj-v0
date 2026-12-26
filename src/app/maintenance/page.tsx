import { PageMessage } from "@/components/page-message";
import Image from "next/image";

export default function Page() {
  return (
    <main className="flex min-h-dvh flex-col">
      <PageMessage
        media={
          <Image
            src="/construction.png"
            alt=""
            width={256}
            height={256}
            priority
            className="size-48 object-contain md:size-64"
          />
        }
        title="الموقع تحت الصيانة"
        description="نعتذر عن الإزعاج، نحن نقوم حالياً بأعمال صيانة على الموقع. الرجاء العودة لاحقاً."
      />
    </main>
  );
}
