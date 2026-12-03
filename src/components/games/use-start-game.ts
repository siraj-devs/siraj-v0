"use client";

import { startGame } from "@/app/actions/games";
import {
  closeHostTab,
  navigateHostTab,
  reserveHostTab,
} from "@/components/games/open-host-tab";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";

/**
 * Client side of "Start game". One attempt key per start intent:
 * - while a request is pending, further clicks are ignored;
 * - if our request or the play app's response may have been lost (network
 *   error here, or timeout / 5xx reported as `reuseKey`), the retry reuses
 *   the key so the play app replays the game it may already have created;
 * - after a definite failure (401, 422, rejected snapshot), the retry starts
 *   a fresh attempt with a new key.
 */
export function useStartGame() {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const pendingRef = useRef(false);
  const attemptRef = useRef<{ templateId: string; key: string } | null>(null);

  const start = useCallback(async function run(templateId: string) {
    if (pendingRef.current) return;
    const tab = reserveHostTab();
    pendingRef.current = true;
    setPendingId(templateId);

    if (attemptRef.current?.templateId !== templateId) {
      attemptRef.current = { templateId, key: crypto.randomUUID() };
    }

    const retry = { label: "إعادة المحاولة", onClick: () => void run(templateId) };

    try {
      const result = await startGame(templateId, attemptRef.current.key);
      if (result.success) {
        attemptRef.current = null;
        toast.success(`تم تشغيل اللعبة — الرمز ${result.pin}`);
        navigateHostTab(tab, result.hostUrl);
        router.refresh();
        pendingRef.current = false;
        setPendingId(null);
        return;
      }
      closeHostTab(tab);
      if (!result.reuseKey) attemptRef.current = null;
      toast.error(result.error, result.retryable ? { action: retry } : undefined);
    } catch {
      closeHostTab(tab);
      toast.error("انقطع الاتصال أثناء تشغيل اللعبة.", { action: retry });
    }

    pendingRef.current = false;
    setPendingId(null);
  }, [router]);

  return { start, pendingId };
}
