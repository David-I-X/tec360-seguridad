import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("rounded-none bg-[#C8D0DF] dark:bg-[#232429] motion-safe:animate-pulse", className)}
      {...props}
    />
  )
}

export { Skeleton }
