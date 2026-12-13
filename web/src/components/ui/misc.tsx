import * as RSwitch from "@radix-ui/react-switch"
import * as RTooltip from "@radix-ui/react-tooltip"
import { motion } from "motion/react"
import type { ReactNode } from "react"

import { MOTION } from "@/lib/motion"
import { cn } from "@/lib/utils"

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return <kbd className={cn("inline-flex h-5 min-w-5 items-center justify-center rounded-xs bg-sunken px-1 font-mono text-[11px] font-medium text-ink-3 ring-1 ring-line-subtle ring-inset", className)}>{children}</kbd>
}

export function Tooltip({ label, children, side = "bottom" }: { label: ReactNode; children: ReactNode; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <RTooltip.Root delayDuration={350}>
      <RTooltip.Trigger asChild>{children}</RTooltip.Trigger>
      <RTooltip.Portal>
        <RTooltip.Content side={side} sideOffset={6} className="z-[90] flex items-center gap-2 rounded-sm bg-[#1c1c1e] px-2 py-1 text-[12px] font-medium text-white shadow-md data-[state=delayed-open]:animate-[pop-in_var(--spring-pop-ms)_var(--spring-pop)] dark:bg-[#3a3a3c]">
          {label}
        </RTooltip.Content>
      </RTooltip.Portal>
    </RTooltip.Root>
  )
}

/** Switch estilo iOS (verde quando ligado, como no sistema). */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label?: string }) {
  return (
    <RSwitch.Root checked={checked} onCheckedChange={onChange} aria-label={label} className="relative h-[31px] w-[51px] shrink-0 rounded-full bg-sunken outline-none transition-colors duration-200 data-[state=checked]:bg-sys-green focus-visible:ring-3 focus-visible:ring-accent/40">
      <RSwitch.Thumb className="block size-[27px] translate-x-[2px] rounded-full bg-white shadow-[0_3px_8px_rgb(0_0_0/.15),0_3px_1px_rgb(0_0_0/.06)] transition-transform duration-[var(--spring-pop-ms)] ease-[var(--spring-pop)] data-[state=checked]:translate-x-[22px]" />
    </RSwitch.Root>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cn("inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent opacity-80", className)} aria-hidden />
}

export function StatusDot({ color, className }: { color: string; className?: string }) {
  return <span className={cn("inline-block size-2 shrink-0 rounded-full", className)} style={{ background: color }} aria-hidden />
}

/** Emblema da marca (momentos de marca: login, vazio, cabeçalhos de seção). */
export function Emblem({ children, color = "var(--accent)", className }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <motion.span
      initial={{ y: -22, rotate: -8, scale: 0.65, opacity: 0 }}
      animate={{ y: 0, rotate: 0, scale: 1, opacity: 1 }}
      whileHover={{ y: -2, scale: 1.06, rotate: -3 }}
      transition={MOTION.springDrop}
      className={cn("grid size-14 place-items-center rounded-[26%] text-white [&_svg]:size-7", className)}
      style={{ background: `linear-gradient(145deg, color-mix(in srgb, ${color} 80%, white), ${color})`, boxShadow: `0 10px 26px color-mix(in srgb, ${color} 40%, transparent), inset 0 1px 0 rgb(255 255 255 / .35)` }}
    >
      {children}
    </motion.span>
  )
}

export function EmptyState({ icon, title, children, action, color }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode; color?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <Emblem color={color}>{icon}</Emblem>
      <h3 className="mt-2 font-display text-[20px] font-bold tracking-[var(--tracking-display)]">{title}</h3>
      {children ? <p className="max-w-sm text-[14px] text-ink-3">{children}</p> : null}
      {action}
    </div>
  )
}

/** Título de seção no estilo das listas agrupadas do iOS. */
export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return <h3 className={cn("px-1 pb-1.5 text-[12px] font-semibold tracking-wider text-ink-3 uppercase", className)}>{children}</h3>
}
