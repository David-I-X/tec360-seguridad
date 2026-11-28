"use client"

import * as React from "react"
import { Progress as ProgressPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

function Progress({
  className,
  value,
  ...props
}: React.ComponentProps<typeof ProgressPrimitive.Root>) {
  const clampedValue = Math.min(100, Math.max(0, value ?? 0))

  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      value={clampedValue}
      className={cn(
        "relative h-2 w-full overflow-hidden rounded-none border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317]",
        className
      )}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className={cn(
          "h-full w-full flex-1 bg-[#5A29E4] transition-transform motion-reduce:transition-none",
          clampedValue > 0 && "dark:border-y dark:border-r-2 dark:border-[#E2E8F0]"
        )}
        style={{ transform: `translateX(-${100 - clampedValue}%)` }}
      />
    </ProgressPrimitive.Root>
  )
}

export { Progress }
