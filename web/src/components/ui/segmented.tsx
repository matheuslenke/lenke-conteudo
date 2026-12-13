import { motion } from "motion/react"
import { useId, type ReactNode } from "react"

import { MOTION } from "@/lib/motion"
import { cn, haptic } from "@/lib/utils"

/** Segmented control da Apple: o indicador desliza com springTab (layoutId). */
export function Segmented<T extends string>({ value, onChange, options, className, size = "md" }: { value: T; onChange: (value: T) => void; options: { value: T; label: ReactNode; count?: number }[]; className?: string; size?: "sm" | "md" }) {
  const id = useId()
  return (
    <div role="tablist" className={cn("inline-flex rounded-[10px] bg-sunken p-[2px]", className)}>
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            role="tab"
            aria-selected={active}
            onClick={() => { haptic(); onChange(option.value) }}
            className={cn("relative flex flex-1 items-center justify-center gap-1.5 rounded-[8px] px-3 font-medium whitespace-nowrap outline-none transition-colors duration-150", size === "sm" ? "h-7 text-[13px]" : "h-8 text-[13px] max-md:h-9 max-md:text-[14px]", active ? "text-ink-1" : "text-ink-3 hover:text-ink-1")}
          >
            {active ? <motion.span layoutId={`seg-${id}`} transition={MOTION.springTab} className="absolute inset-0 rounded-[8px] bg-surface shadow-sm ring-1 ring-black/[.04] dark:bg-surface-3" /> : null}
            <span className="relative z-10 flex items-center gap-1.5">
              {option.label}
              {option.count !== undefined ? <span className="font-mono text-[11px] text-ink-3 tabular-nums">{option.count}</span> : null}
            </span>
          </button>
        )
      })}
    </div>
  )
}
