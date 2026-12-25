"use client"

import * as React from "react"
import { Check, Minus } from "lucide-react"

import { cn } from "@/lib/utils"

export interface CheckboxProps
  extends Omit<React.ComponentPropsWithoutRef<"input">, "type"> {
  /** Some, but not all, of what this box stands for is selected. */
  indeterminate?: boolean
}

const MARK =
  "pointer-events-none absolute size-3.5 scale-50 text-primary-foreground opacity-0 transition duration-150 motion-reduce:transition-none"

/** A native checkbox (keyboard, forms, screen readers) with the app's look. */
function Checkbox({
  className,
  indeterminate = false,
  ...props
}: CheckboxProps) {
  const ref = React.useRef<HTMLInputElement>(null)

  // Only settable from script, and the browser clears it on every click.
  React.useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate
  })

  return (
    <span
      className={cn(
        "relative inline-flex size-5 shrink-0 items-center justify-center",
        className
      )}
    >
      <input
        ref={ref}
        type="checkbox"
        className="peer m-0 size-full cursor-pointer appearance-none rounded-md border border-foreground/25 bg-background shadow-sm transition-colors duration-150 checked:border-primary checked:bg-primary indeterminate:border-primary indeterminate:bg-primary enabled:hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
        {...props}
      />
      <Check
        aria-hidden
        strokeWidth={3}
        className={cn(
          MARK,
          "peer-checked:scale-100 peer-checked:opacity-100 peer-indeterminate:opacity-0"
        )}
      />
      <Minus
        aria-hidden
        strokeWidth={3}
        className={cn(
          MARK,
          "peer-indeterminate:scale-100 peer-indeterminate:opacity-100"
        )}
      />
    </span>
  )
}

export { Checkbox }
