import { CalendarDays, Compass, Newspaper, SquareKanban, type LucideIcon } from "lucide-react"

import type { View } from "@/lib/hooks"

export const NAV: { view: View; label: string; icon: LucideIcon; key: string }[] = [
  { view: "quadro", label: "Quadro", icon: SquareKanban, key: "1" },
  { view: "calendario", label: "Calendário", icon: CalendarDays, key: "2" },
  { view: "novidades", label: "Novidades", icon: Newspaper, key: "3" },
  { view: "estrategia", label: "Estratégia", icon: Compass, key: "4" },
]

export const VIEW_TITLE: Record<View, string> = { quadro: "Quadro", calendario: "Calendário", novidades: "Novidades", estrategia: "Estratégia", design: "Design system" }
