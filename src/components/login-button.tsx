"use client";

import {
  DiscordIcon,
  FortyTwoIcon,
  GoogleIcon,
} from "@/components/member-brand-icons";
import { Button } from "@/components/ui/button";
import { encodeOAuthState } from "@/lib/oauth-state";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

export default function LoginButton({
  size = "default",
  provider = "42",
  next = "/",
}: {
  size?: "default" | "sm" | "lg";
  provider?: "42" | "discord" | "google";
  next?: string;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async () => {
    setIsLoading(true);
    try {
      const state = encodeOAuthState({ redirect: next });
      const base =
        provider === "discord"
          ? "/api/auth/discord"
          : provider === "google"
            ? "/api/auth/google"
            : "/api/auth/42";
      router.push(`${base}?state=${state}`);
    } catch (error) {
      console.error("Login error:", error);
      toast.error("حدث خطأ أثناء تسجيل الدخول. يرجى المحاولة مرة أخرى.");
    } finally {
      setIsLoading(false);
    }
  };

  const label =
    provider === "discord"
      ? "المتابعة باستخدام ديسكورد"
      : provider === "google"
        ? "المتابعة باستخدام Google"
        : "المتابعة باستخدام 42";

  return (
    <Button
      onClick={handleLogin}
      disabled={isLoading}
      variant="outline"
      size={size}
      aria-busy={isLoading}
      className="h-12 w-full justify-center gap-3 text-base font-medium"
    >
      {isLoading ? (
        "جاري التحميل..."
      ) : (
        <>
          {provider === "discord" ? (
            <DiscordIcon className="size-5 text-foreground" />
          ) : provider === "google" ? (
            <GoogleIcon className="size-5" />
          ) : (
            <FortyTwoIcon className="size-5 text-foreground" />
          )}
          {label}
        </>
      )}
    </Button>
  );
}
