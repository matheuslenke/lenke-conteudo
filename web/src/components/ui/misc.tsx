import * as RSwitch from "@radix-ui/react-switch"
import * as RTooltip from "@radix-ui/react-tooltip"
import { motion } from "motion/react"
import type { ReactNode } from "react"

import { DuckDrop } from "@/components/Duck"
import { MOTION } from "@/lib/motion"
import { cn } from "@/lib/utils"

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return <kbd className={cn("inline-flex h-5 min-w-5 items-center justify-center bg-sunken px-1 font-mono text-[11px] font-medium text-ink-3 shadow-[inset_0_-2px_0_var(--line)]", className)}>{children}</kbd>
}

export function Tooltip({ label, children, side = "bottom" }: { label: ReactNode; children: ReactNode; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <RTooltip.Root delayDuration={350}>
      <RTooltip.Trigger asChild>{children}</RTooltip.Trigger>
      <RTooltip.Portal>
        <RTooltip.Content side={side} sideOffset={6} className="z-[90] flex items-center gap-2 bg-preto px-2 py-1 font-mono text-[11.5px] font-medium text-branco-gelo shadow-[3px_3px_0_var(--amarelo)] data-[state=delayed-open]:animate-[pop-in_var(--spring-pop-ms)_var(--spring-pop)] dark:bg-[#1e1e2a]">
          {label}
        </RTooltip.Content>
      </RTooltip.Portal>
    </RTooltip.Root>
  )
}

/** Chave de pixel: trilho e polegar quadrados; ligada fica no vermelho da marca. */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label?: string }) {
  return (
    <RSwitch.Root checked={checked} onCheckedChange={onChange} aria-label={label} className="relative h-[28px] w-[48px] shrink-0 bg-sunken shadow-[inset_0_0_0_2px_var(--line)] outline-none transition-colors duration-150 data-[state=checked]:bg-accent data-[state=checked]:shadow-none focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent-ring">
      <RSwitch.Thumb className="block size-[20px] translate-x-[4px] bg-white shadow-[2px_2px_0_rgb(7_7_11/.35)] transition-transform duration-150 ease-[var(--ease-steps)] data-[state=checked]:translate-x-[24px]" />
    </RSwitch.Root>
  )
}

/** Carregando em pixel: três blocos que acendem em sequência (passos, sem interpolar). */
export function Spinner({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex size-4 items-center justify-center gap-[2px]", className)} aria-hidden>
      {[0, 1, 2].map((i) => <span key={i} className="size-[3px] animate-[pixel-blink_900ms_steps(1,end)_infinite] bg-current" style={{ animationDelay: `${i * 150}ms` }} />)}
    </span>
  )
}

export function StatusDot({ color, className }: { color: string; className?: string }) {
  return <span className={cn("inline-block size-2 shrink-0 rounded-none", className)} style={{ background: color }} aria-hidden />
}

/** Emblema da marca: bloco em degrau com sombra dura amarela (login, vazio, cabeçalhos). */
export function Emblem({ children, color = "var(--accent)", className }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <motion.span
      initial={{ y: -22, rotate: -8, scale: 0.65, opacity: 0 }}
      animate={{ y: 0, rotate: 0, scale: 1, opacity: 1 }}
      whileHover={{ y: -2, scale: 1.06, rotate: -3 }}
      transition={MOTION.springDrop}
      className={cn("inline-block drop-shadow-[4px_4px_0_var(--amarelo)]", className)}
    >
      <span className="px-steps grid size-14 place-items-center text-white [&_svg]:size-7" style={{ background: color }}>{children}</span>
    </motion.span>
  )
}

/** Estado vazio ganha o patinho: humor onde a interface normalmente só frustra. */
export function EmptyState({ title, children, action, variant = "default" }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode; color?: string; variant?: "default" | "glasses" }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <DuckDrop variant={variant} width={80} />
      <h3 className="mt-3 pixel-label text-[13px] text-duck-text">{title}</h3>
      {children ? <p className="max-w-sm text-[14px] text-ink-3">{children}</p> : null}
      {action}
    </div>
  )
}

/** Rótulo de seção em fonte pixel (Silkscreen): curto, nunca frase. */
export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return <h3 className={cn("px-1 pb-1.5 pixel-label text-[12px] text-duck-text", className)}>{children}</h3>
}
