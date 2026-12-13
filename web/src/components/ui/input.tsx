import { forwardRef, useLayoutEffect, useRef, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react"

import { cn } from "@/lib/utils"

const field = "w-full bg-surface-2 px-3 text-[14px] text-ink-1 ring-1 ring-line ring-inset outline-none transition-[box-shadow,background-color] duration-150 placeholder:text-ink-4 hover:ring-line-strong focus:bg-surface focus:ring-2 focus:ring-accent-ring focus:shadow-[3px_3px_0_var(--accent-ring)]"

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(field, "h-9 max-md:h-11", className)} {...props} />
))
Input.displayName = "Input"

/** Textarea que cresce com o conteúdo. */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { minRows?: number }>(({ className, minRows = 3, value, ...props }, forwarded) => {
  const local = useRef<HTMLTextAreaElement | null>(null)
  useLayoutEffect(() => {
    const el = local.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${el.scrollHeight + 2}px`
  }, [value])
  return (
    <textarea
      ref={(el) => { local.current = el; if (typeof forwarded === "function") forwarded(el); else if (forwarded) forwarded.current = el }}
      rows={minRows}
      value={value}
      className={cn(field, "resize-none py-2 leading-relaxed", className)}
      {...props}
    />
  )
})
Textarea.displayName = "Textarea"

export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)}>
      <span className="flex items-baseline gap-2 font-mono text-[11.5px] font-medium tracking-[.08em] text-ink-2 uppercase">
        {label}
        {hint ? <span className="font-normal tracking-normal text-ink-3 normal-case">{hint}</span> : null}
      </span>
      {children}
    </label>
  )
}
