import { cva, type VariantProps } from "class-variance-authority"
import type { HTMLAttributes } from "react"

import { cn } from "@/lib/utils"

export const badgeVariants = cva("inline-flex items-center gap-1 whitespace-nowrap rounded-full font-medium [&_svg]:size-3", {
  variants: {
    tone: {
      neutral: "bg-sunken text-ink-2",
      accent: "bg-accent-soft text-accent-text",
      ai: "bg-ai-soft text-ai-text",
      success: "bg-sys-green/16 text-success",
      warning: "bg-sys-orange/16 text-warning",
      danger: "bg-danger-soft text-danger",
      outline: "text-ink-3 ring-1 ring-line ring-inset",
    },
    size: { sm: "h-5 px-1.5 text-[11px]", md: "h-6 px-2 text-[12px]" },
  },
  defaultVariants: { tone: "neutral", size: "md" },
})

export function Badge({ className, tone, size, ...props }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone, size }), className)} {...props} />
}
