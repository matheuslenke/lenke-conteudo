import * as Dialog from "@radix-ui/react-dialog"
import { X } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import type { ReactNode } from "react"
import { Drawer } from "vaul"

import { useIsMobile } from "@/lib/hooks"
import { MOTION } from "@/lib/motion"
import { cn } from "@/lib/utils"

import { Button } from "./button"

interface SheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: string
  headerActions?: ReactNode
  footer?: ReactNode
  children: ReactNode
  /** "side": inspetor à direita no desktop. "center": modal centralizado. */
  variant?: "side" | "center"
  width?: number
}

/**
 * Folha adaptativa: no celular é uma folha de baixo para cima (Vaul, arrastar para fechar);
 * no desktop é um inspetor à direita (deslize de 200ms com ease suave) ou um modal central.
 */
export function Sheet({ open, onOpenChange, title, description, headerActions, footer, children, variant = "side", width = 520 }: SheetProps) {
  const mobile = useIsMobile()

  if (mobile) {
    return (
      <Drawer.Root open={open} onOpenChange={onOpenChange} repositionInputs={false}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-[60] bg-black/40" />
          <Drawer.Content className="px-steps-top fixed inset-x-0 bottom-0 z-[61] flex max-h-[94dvh] flex-col bg-surface outline-none">
            <div className="mx-auto mt-2.5 mb-1 flex shrink-0 gap-[3px]" aria-hidden>{[0, 1, 2, 3, 4].map((i) => <span key={i} className="size-[5px] bg-line-strong" />)}</div>
            <header className="flex shrink-0 items-center gap-2 px-4 pt-1 pb-2">
              <Drawer.Title className="min-w-0 flex-1 truncate font-display text-[18px] font-bold tracking-[var(--tracking-display)]">{title}</Drawer.Title>
              {description ? <Drawer.Description className="sr-only">{description}</Drawer.Description> : null}
              {headerActions}
              <Drawer.Close asChild><Button variant="ghost" size="icon" aria-label="Fechar"><X /></Button></Drawer.Close>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4" data-vaul-no-drag>{children}</div>
            {footer ? <footer className="flex shrink-0 items-center gap-2 border-t border-line-subtle px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">{footer}</footer> : null}
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    )
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open ? (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div className="fixed inset-0 z-[60] bg-black/25 dark:bg-black/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: MOTION.smoothEase }} />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount aria-describedby={description ? undefined : undefined}>
              <motion.div
                className={cn("glass-thick fixed z-[61] flex flex-col outline-none", variant === "side" ? "inset-y-3 right-3 ring-1 ring-line shadow-[-6px_6px_0_var(--shadow-ink)]" : "top-1/2 left-1/2 max-h-[86dvh] ring-1 ring-line shadow-[6px_6px_0_var(--amarelo)]")}
                style={variant === "side" ? { width: `min(${width}px, calc(100vw - 24px))` } : { width: `min(${width}px, calc(100vw - 32px))`, x: "-50%", y: "-50%" }}
                initial={variant === "side" ? { x: 40, opacity: 0 } : { scale: 0.96, opacity: 0 }}
                animate={variant === "side" ? { x: 0, opacity: 1 } : { scale: 1, opacity: 1 }}
                exit={variant === "side" ? { x: 40, opacity: 0 } : { scale: 0.97, opacity: 0 }}
                transition={variant === "side" ? { duration: 0.2, ease: MOTION.smoothEase } : MOTION.springPop}
              >
                <header className="flex h-[var(--bar-h)] shrink-0 items-center gap-2 border-b border-line-subtle pr-3 pl-5">
                  <Dialog.Title className="min-w-0 flex-1 truncate font-display text-[17px] font-bold tracking-[var(--tracking-display)]">{title}</Dialog.Title>
                  {description ? <Dialog.Description className="sr-only">{description}</Dialog.Description> : null}
                  {headerActions}
                  <Dialog.Close asChild><Button variant="ghost" size="icon-sm" aria-label="Fechar"><X /></Button></Dialog.Close>
                </header>
                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
                {footer ? <footer className="flex shrink-0 items-center gap-2 border-t border-line-subtle px-5 py-3">{footer}</footer> : null}
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        ) : null}
      </AnimatePresence>
    </Dialog.Root>
  )
}
