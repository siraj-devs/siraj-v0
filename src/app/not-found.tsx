import { PageMessage } from "@/components/page-message";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function Page() {
  return (
    <main className="flex min-h-dvh flex-col">
      <PageMessage
        title="خطأ 404"
        description="الصفحة التي تبحث عنها غير موجودة."
      >
        <Button asChild>
          <Link href="/">الرجوع إلى الرئيسية</Link>
        </Button>
      </PageMessage>
    </main>
  );
}
