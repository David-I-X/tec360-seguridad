"use client"

import { cn } from "@/lib/utils"
import { HTMLMotionProps, motion } from "framer-motion"

interface GlassCardProps extends HTMLMotionProps<"div"> {
    children: React.ReactNode
    className?: string
    gradient?: boolean
}

export function GlassCard({ children, className, gradient = false, ...props }: GlassCardProps) {
    return (
        <motion.div
            className={cn(
                "relative overflow-hidden rounded-none border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] shadow-none transition-colors motion-reduce:transition-none",
                gradient && "bg-[#E8ECF4] dark:bg-[#121317]",
                className
            )}
            {...props}
        >
            {children}
        </motion.div>
    )
}
