import { JoinForm } from "@/components/join-form";
import { PageMessage } from "@/components/page-message";
import { Button } from "@/components/ui/button";
import { checkFormCompletionStatus } from "@/lib/form-status";
import { getSession } from "@/lib/session";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function Page() {
  const formStatus = await checkFormCompletionStatus();
  const session = await getSession();
  // If user is not logged in, redirect to login
  if (!formStatus.isLoggedIn) redirect("/login");
  // If user has already submitted the form, show the success message
  if (formStatus.hasSubmittedForm)
    return (
      <PageMessage
        title="شكراً لتقديمك!"
        description="سنتواصل معك قريباً بعد مراجعة طلبك بإذن الله."
      >
        <Button asChild>
          <Link href="/">الرجوع إلى الرئيسية</Link>
        </Button>
      </PageMessage>
    );

  return <JoinForm userData={session?.user} />;
}
