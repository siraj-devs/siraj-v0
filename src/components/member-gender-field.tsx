"use client";

import { Label } from "@/components/ui/label";
import {
  MEMBER_GENDER_LABELS,
  type MemberGender,
} from "@/lib/profile-fields";
import { cn } from "@/lib/utils";

export function MemberGenderField({
  value,
  onChange,
  disabled = false,
}: {
  value: MemberGender | "";
  onChange: (gender: MemberGender) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label>
        الجنس{" "}
        <span className="text-destructive" aria-hidden>
          *
        </span>
      </Label>
      <div role="radiogroup" aria-label="الجنس" className="grid grid-cols-2 gap-2">
        {(Object.keys(MEMBER_GENDER_LABELS) as MemberGender[]).map((gender) => {
          const selected = value === gender;
          return (
            <button
              key={gender}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              onClick={() => onChange(gender)}
              className={cn(
                "rounded-xl border px-3 py-2.5 text-sm transition-all disabled:opacity-60",
                selected
                  ? "border-primary/50 bg-primary/8 font-medium text-foreground"
                  : "border-border/80 bg-background/70 text-muted-foreground hover:border-primary/30 hover:text-foreground",
              )}
            >
              {MEMBER_GENDER_LABELS[gender]}
            </button>
          );
        })}
      </div>
    </div>
  );
}
