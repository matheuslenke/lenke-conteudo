import { cva, type VariantProps } from "class-variance-authority"
import { forwardRef, type ButtonHTMLAttributes } from "react"

import { cn } from "@/lib/utils"

export const buttonVariants = cva(
  "tactile inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap font-semibold outline-none focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent-ring disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-[1.05em] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // Uma ação principal por tela.
        // Uma por tela: vermelho da foto, sombra dura amarela que afunda no clique (arcade).
        primary: "arcade bg-accent text-white [--arcade-shadow:var(--amarelo)] hover:bg-accent-hover active:bg-accent-press",
        // Superfície com contorno de linha e sombra dura neutra.
        secondary: "arcade bg-surface text-ink-1 ring-1 ring-line ring-inset hover:bg-surface-2 hover:ring-line-strong",
        tinted: "bg-accent-soft text-accent-text hover:bg-accent/20",
        // Azul apoia: tudo que passa pelo assistente (MCP) e ações de dado.
        ai: "arcade bg-surface text-ai-text ring-2 ring-ai ring-inset [--arcade-shadow:var(--line)]",
        ghost: "text-ink-2 hover:bg-sunken hover:text-ink-1",
        plain: "text-accent-text underline-offset-4 hover:underline",
        // Destruir nunca parece CTA: sem preenchimento, sem sombra, contorno tracejado.
        destructive: "text-danger outline-dashed outline-1 -outline-offset-1 outline-danger/60 hover:bg-danger-soft",
      },
      size: {
        sm: "h-8 px-2.5 text-[13px]",
        md: "h-9 px-3.5 text-[14px] max-md:h-11 max-md:px-4 max-md:text-[16px]",
        lg: "h-11 px-5 text-[16px] max-md:h-12",
        icon: "size-9 max-md:size-11 [&_svg]:size-[18px]",
        "icon-sm": "size-8 [&_svg]:size-4",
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
