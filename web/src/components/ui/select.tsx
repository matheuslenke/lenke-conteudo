import * as RSelect from "@radix-ui/react-select"
import { Check, ChevronDown } from "lucide-react"
import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

export interface Option { value: string; label: string; icon?: ReactNode }

export function Select({ value, onChange, options, placeholder, className, ariaLabel }: { value: string; onChange: (value: string) => void; options: Option[]; placeholder?: string; className?: string; ariaLabel?: string }) {
  return (
    <RSelect.Root value={value} onValueChange={onChange}>
      <RSelect.Trigger aria-label={ariaLabel} className={cn("tactile inline-flex h-9 w-full items-center justify-between gap-2 bg-surface-2 px-3 text-left text-[14px] ring-1 ring-line ring-inset outline-none hover:ring-line-strong focus-visible:ring-2 focus-visible:ring-accent-ring data-[placeholder]:text-ink-4 max-md:h-11", className)}>
        <span className="min-w-0 flex-1 truncate"><RSelect.Value placeholder={placeholder} /></span>
        <RSelect.Icon><ChevronDown className="size-4 text-ink-3" /></RSelect.Icon>
      </RSelect.Trigger>
      <RSelect.Portal>
        <RSelect.Content position="popper" sideOffset={6} className="glass-thick z-[80] max-h-[min(360px,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] origin-[var(--radix-select-content-transform-origin)] overflow-hidden p-1 ring-1 ring-line shadow-[4px_4px_0_var(--shadow-ink)] data-[state=open]:animate-[pop-in_var(--spring-pop-ms)_var(--spring-pop)]">
          <RSelect.Viewport>
            {options.map((option) => (
              <RSelect.Item key={option.value} value={option.value} className="relative flex h-9 cursor-default items-center gap-2 pr-8 pl-2.5 text-[14px] outline-none select-none data-[highlighted]:bg-accent data-[highlighted]:text-white max-md:h-11">
                {option.icon}
                <RSelect.ItemText>{option.label}</RSelect.ItemText>
                <RSelect.ItemIndicator className="absolute right-2.5"><Check className="size-4" /></RSelect.ItemIndicator>
              </RSelect.Item>
            ))}
          </RSelect.Viewport>
        </RSelect.Content>
      </RSelect.Portal>
    </RSelect.Root>
  )
}
