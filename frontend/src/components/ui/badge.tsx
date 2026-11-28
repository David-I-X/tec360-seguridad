import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-none border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1.5 [&>svg]:pointer-events-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] transition-colors motion-reduce:transition-none overflow-hidden",
  {
    variants: {
      variant: {
        default:
          "border-[1.5px] border-[#0B0B0D] dark:border-[#E2E8F0] bg-[#5A29E4] text-[#FFFFFF] [a&]:hover:underline",
        amber:
          "border-[1.5px] border-[#0B0B0D] bg-[#E9A100] text-[#0B0B0D]",
        secondary:
          "border-[#64748B] bg-[#E8ECF4] text-[#0B0B0D] dark:bg-[#232429] dark:text-[#E2E8F0] [a&]:hover:bg-[#C8D0DF] dark:[a&]:hover:bg-[#2B2E38]",
        destructive:
          "border-[1.5px] border-[#0B0B0D] dark:border-[#E2E8F0] bg-[#D91E36] text-[#FFFFFF] [a&]:hover:underline",
        outline:
          "border-[#64748B] bg-transparent text-[#0B0B0D] dark:text-[#E2E8F0] [a&]:hover:bg-[#C8D0DF] dark:[a&]:hover:bg-[#232429]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "span"

  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
