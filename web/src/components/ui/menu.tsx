import * as DM from "@radix-ui/react-dropdown-menu"
import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

export const Menu = DM.Root
export const MenuTrigger = DM.Trigger
export const MenuSub = DM.Sub

const panel = "glass-thick z-[80] min-w-[200px] origin-[var(--radix-dropdown-menu-content-transform-origin)] overflow-hidden rounded-lg p-1 shadow-lg data-[state=open]:animate-[pop-in_var(--spring-pop-ms)_var(--spring-pop)]"
const item = "flex h-9 cursor-default items-center gap-2.5 rounded-sm px-2.5 text-[14px] outline-none select-none data-[disabled]:opacity-40 data-[highlighted]:bg-accent data-[highlighted]:text-white max-md:h-11 max-md:text-[16px] [&_svg]:size-4 [&_svg]:text-current"

export function MenuContent({ children, align = "end", className }: { children: ReactNode; align?: "start" | "end" | "center"; className?: string }) {
  return <DM.Portal><DM.Content align={align} sideOffset={6} collisionPadding={10} className={cn(panel, className)}>{children}</DM.Content></DM.Portal>
}

export function MenuItem({ children, onSelect, destructive, disabled }: { children: ReactNode; onSelect?: () => void; destructive?: boolean; disabled?: boolean }) {
  return <DM.Item disabled={disabled} onSelect={onSelect} className={cn(item, destructive && "text-danger data-[highlighted]:bg-danger")}>{children}</DM.Item>
}

export function MenuSubTrigger({ children }: { children: ReactNode }) {
  return <DM.SubTrigger className={cn(item, "data-[state=open]:bg-sunken")}>{children}</DM.SubTrigger>
}
export function MenuSubContent({ children }: { children: ReactNode }) {
  return <DM.Portal><DM.SubContent sideOffset={6} collisionPadding={10} className={panel}>{children}</DM.SubContent></DM.Portal>
}

export const MenuSeparator = () => <DM.Separator className="my-1 h-px bg-line-subtle" />
export const MenuLabel = ({ children }: { children: ReactNode }) => <DM.Label className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wider text-ink-3 uppercase">{children}</DM.Label>
