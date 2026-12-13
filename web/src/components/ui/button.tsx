import { cva, type VariantProps } from "class-variance-authority"
import { forwardRef, type ButtonHTMLAttributes } from "react"

import { cn } from "@/lib/utils"

export const buttonVariants = cva(
  "tactile inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap font-semibold outline-none disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-[1.05em] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // Uma ação principal por tela.
        primary: "bg-accent text-white shadow-accent hover:bg-accent-hover active:bg-accent-press",
        secondary: "bg-surface text-ink-1 shadow-xs ring-1 ring-line hover:ring-line-strong hover:bg-surface-2",
        tinted: "bg-accent-soft text-accent-text hover:brightness-110",
        ai: "bg-ai-soft text-ai-text hover:brightness-110",
        ghost: "text-ink-2 hover:bg-sunken hover:text-ink-1",
        plain: "text-accent-text hover:opacity-75",
        destructive: "bg-danger-soft text-danger hover:brightness-110",
      },
      size: {
        sm: "h-8 rounded-sm px-2.5 text-[13px]",
        md: "h-9 rounded-md px-3.5 text-[14px] max-md:h-11 max-md:px-4 max-md:text-[16px]",
        lg: "h-11 rounded-md px-5 text-[16px] max-md:h-12",
        icon: "size-9 rounded-sm max-md:size-11 [&_svg]:size-[18px]",
        "icon-sm": "size-8 rounded-sm [&_svg]:size-4",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
)

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, type = "button", ...props }, ref) => (
  <button ref={ref} type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
))
Button.displayName = "Button"
