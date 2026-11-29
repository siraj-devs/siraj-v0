"use client";

import { rejoinGameSession } from "@/app/actions/games";
import { Button } from "@/components/ui/button";
import { Loader2, MonitorPlay } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

/** "Rejoin as host": fetches a fresh short-lived host URL and opens it. */
export function RejoinGameButton({
  sessionId,
  size = "sm",
}: {
  sessionId: string;
  size?: "sm" | "default";
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function rejoin() {
    if (pending) return;
    setPending(true);
    try {
      const result = await rejoinGameSession(sessionId);
      if (result.success) {
        window.location.assign(result.hostUrl);
        return;
      }
      toast.error(result.error);
      if (result.ended) router.refresh();
    } catch {
      toast.error("انقطع الاتصال. أعد المحاولة.");
    }
    setPending(false);
  }

  return (
    <Button
      type="button"
      size={size}
      className="gap-2"
      disabled={pending}
      onClick={() => void rejoin()}
    >
      {pending ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <MonitorPlay className="size-4" />
      )}
      العودة كمضيف
    </Button>
  );
}
