import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "neu-inset-light dark:neu-inset-dark flex field-sizing-content min-h-16 w-full resize-y rounded-[6px] border border-[#64748B] px-3 py-2 text-base md:text-sm text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1] selection:bg-[#5A29E4] selection:text-[#FFFFFF] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] aria-invalid:border-[#D91E36] dark:aria-invalid:border-[#D91E36] disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
