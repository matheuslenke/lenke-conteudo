import { cva, type VariantProps } from "class-variance-authority"
import type { HTMLAttributes } from "react"

import { cn } from "@/lib/utils"

export const badgeVariants = cva("inline-flex items-center gap-1 whitespace-nowrap font-medium [&_svg]:size-3", {
  variants: {
    tone: {
      neutral: "bg-sunken text-ink-2",
      accent: "bg-accent-soft text-accent-text",
      ai: "bg-ai-soft text-ai-text",
      duck: "bg-duck-soft text-duck-text",
      success: "bg-sys-green/16 text-success",
      warning: "bg-duck-soft text-warning",
      danger: "bg-danger-soft text-danger",
      outline: "text-ink-3 ring-1 ring-line ring-inset",
      // Tag de pilar/série no estilo da marca: fonte pixel, marcador quadrado.
      pixel: "bg-surface-2 text-ink-1 ring-1 ring-line ring-inset font-pixel uppercase tracking-[.02em] font-normal",
    },
    size: { sm: "h-5 px-1.5 text-[11px]", md: "h-6 px-2 text-[12px]", lg: "h-8 px-3 text-[11.5px]" },
  },
  defaultVariants: { tone: "neutral", size: "md" },
})

export function Badge({ className, tone, size, ...props }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone, size }), className)} {...props} />
}
