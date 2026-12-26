import { splitMemberName } from "@/lib/profile-fields";
import { cn } from "@/lib/utils";

/** First letters of the first and last name; profile photos are not shown here. */
function memberInitials(name: string) {
  const { first_name, last_name } = splitMemberName(name);
  const letters = [first_name, last_name]
    .map((part) => Array.from(part)[0] ?? "")
    .filter(Boolean);
  // ZWNJ keeps Arabic letters in their isolated form instead of joining them.
  return letters.length > 0 ? letters.join("\u200c") : "؟";
}

export function InitialsAvatar({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-2xl bg-primary/10 font-kufam text-gold-800",
        className,
      )}
    >
      {memberInitials(name)}
    </span>
  );
}
