import { LogOut, Monitor, Moon, Palette, Plus, Search, Sun, WifiOff } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { useEffect, useState, type ReactNode } from "react"

import { useOverview, usePillars } from "@/lib/api"
import { useHashRoute, useIsMobile, useOnline, type View } from "@/lib/hooks"
import { MOTION } from "@/lib/motion"
import { setPrefs, usePrefs } from "@/lib/prefs"
import { useApp } from "@/lib/store"
import { cn, haptic } from "@/lib/utils"

import { NAV, VIEW_TITLE } from "./nav"
import { Button } from "./ui/button"
import { Kbd, StatusDot, Tooltip } from "./ui/misc"

const isMac = /mac|iphone|ipad/i.test(navigator.platform)

export function Shell({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  const mobile = useIsMobile()
  const { view } = useHashRoute()
  const online = useOnline()
  return (
    <div className="flex min-h-dvh">
      {mobile ? null : <Sidebar view={view} />}
      <div className="flex min-w-0 flex-1 flex-col">
        {mobile ? <MobileHeader view={view} actions={actions} /> : <TopBar view={view} actions={actions} />}
        <AnimatePresence initial={false}>
          {online ? null : (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: MOTION.smoothEase }} className="overflow-hidden">
              <div className="flex items-center justify-center gap-2 bg-sys-orange/16 py-1.5 text-[13px] font-medium text-warning"><WifiOff className="size-4" /> Offline: mostrando a última versão salva.</div>
            </motion.div>
          )}
        </AnimatePresence>
        <main className={cn("flex min-w-0 flex-1 flex-col", mobile ? "px-4 pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+16px)]" : "px-6 pt-4 pb-8")}>{children}</main>
      </div>
      {mobile ? <TabBar view={view} /> : null}
    </div>
  )
}

// ---------- desktop ----------

function Sidebar({ view }: { view: View }) {
  const { data: overview } = useOverview()
  const { data: pillars } = usePillars()
  const { filters, setFilters } = useApp()
  const active = overview ? Object.entries(overview.por_status).filter(([status]) => status !== "arquivado" && status !== "publicado").reduce((sum, [, n]) => sum + n, 0) : undefined
  const counts: Partial<Record<View, number | undefined>> = { quadro: active, novidades: overview?.novidades_nao_lidas_7_dias }

  return (
    <aside className="glass-thin sticky top-0 z-30 flex h-dvh w-[var(--sidebar-w)] shrink-0 flex-col">
      <div className="flex h-[var(--bar-h)] shrink-0 items-center gap-2.5 border-b border-line-subtle px-4">
        <BrandMark />
        <div className="min-w-0 leading-tight">
          <div className="font-display text-[15px] font-bold tracking-[var(--tracking-tight)]">Conteúdo Lenke</div>
          <div className="font-mono text-[11px] text-ink-3">@lenke.ai · LinkedIn</div>
        </div>
      </div>

      <nav className="flex flex-col gap-0.5 p-2.5" aria-label="Seções">
        {NAV.map(({ view: target, label, icon: Icon, key }) => {
          const selected = view === target
          return (
            <a key={target} href={`#/${target}`} aria-current={selected ? "page" : undefined} className={cn("tactile group relative flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[14px] font-medium outline-none", selected ? "text-ink-1" : "text-ink-2 hover:bg-sunken/60 hover:text-ink-1")}>
              {selected ? <motion.span layoutId="sidebar-active" transition={MOTION.springPop} className="absolute inset-0 rounded-md bg-surface shadow-sm ring-1 ring-line-subtle dark:bg-surface-3" /> : null}
              <Icon className={cn("relative size-[18px]", selected ? "text-accent-text" : "text-ink-3 group-hover:text-ink-2")} />
              <span className="relative flex-1">{label}</span>
              {counts[target] ? <span className="relative font-mono text-[11px] text-ink-3 tabular-nums">{counts[target]}</span> : <Kbd className="relative opacity-0 transition-opacity group-hover:opacity-100">{key}</Kbd>}
            </a>
          )
        })}
      </nav>

      <div className="mt-2 flex min-h-0 flex-1 flex-col overflow-y-auto px-2.5">
        <div className="px-2.5 pb-1 text-[11px] font-semibold tracking-wider text-ink-3 uppercase">Pilares</div>
        {pillars?.map((pillar) => {
          const selected = filters.pillar === pillar.id
          return (
            <button key={pillar.id} onClick={() => setFilters({ pillar: selected ? "" : pillar.id })} className={cn("tactile flex h-8 items-center gap-2.5 rounded-md px-2.5 text-left text-[13px]", selected ? "bg-accent-soft font-semibold text-accent-text" : "text-ink-2 hover:bg-sunken/60")}>
              <StatusDot color={pillar.color} />
              <span className="min-w-0 flex-1 truncate">{pillar.name}</span>
              <span className="font-mono text-[11px] text-ink-3 tabular-nums">{pillar.posts}</span>
            </button>
          )
        })}
      </div>

      <div className="flex flex-col gap-2 border-t border-line-subtle p-2.5">
        <ThemeSwitch />
        <div className="flex gap-1">
          <a href="#/design" className={cn("tactile flex h-8 flex-1 items-center gap-2 rounded-md px-2.5 text-[13px] text-ink-2 hover:bg-sunken/60", view === "design" && "bg-sunken text-ink-1")}><Palette className="size-4 text-ink-3" /> Design system</a>
          <Tooltip label="Sair"><a href="/logout" className="tactile grid size-8 place-items-center rounded-md text-ink-3 hover:bg-sunken/60 hover:text-ink-1" aria-label="Sair"><LogOut className="size-4" /></a></Tooltip>
        </div>
      </div>
    </aside>
  )
}

function TopBar({ view, actions }: { view: View; actions?: ReactNode }) {
  const { setCommandOpen, openEditor } = useApp()
  return (
    <header className="glass-thin sticky top-0 z-20 flex h-[var(--bar-h)] shrink-0 items-center gap-3 border-b border-line-subtle px-6">
      <AnimatePresence mode="wait" initial={false}>
        <motion.h1 key={view} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15, ease: MOTION.smoothEase }} className="font-display text-[20px] font-bold tracking-[var(--tracking-display)]">
          {VIEW_TITLE[view]}
        </motion.h1>
      </AnimatePresence>
      <div className="flex flex-1 items-center justify-end gap-2">
        {actions}
        <button onClick={() => setCommandOpen(true)} className="tactile flex h-9 w-64 items-center gap-2 rounded-md bg-sunken/70 px-3 text-left text-[13px] text-ink-3 hover:bg-sunken max-lg:w-auto">
          <Search className="size-4" /><span className="flex-1 max-lg:hidden">Buscar ou executar…</span><Kbd className="max-lg:hidden">{isMac ? "⌘" : "Ctrl"} K</Kbd>
        </button>
        <Tooltip label={<>Novo post <Kbd className="bg-white/15 text-white ring-0">N</Kbd></>}>
          <Button variant="primary" onClick={() => openEditor(null)}><Plus /> Novo post</Button>
        </Tooltip>
      </div>
    </header>
  )
}

export function ThemeSwitch() {
  const { theme } = usePrefs()
  const options = [
    { value: "light" as const, icon: Sun, label: "Claro" },
    { value: "system" as const, icon: Monitor, label: "Automático" },
    { value: "dark" as const, icon: Moon, label: "Escuro" },
  ]
  return (
    <div role="radiogroup" aria-label="Tema" className="flex rounded-[10px] bg-sunken p-[2px]">
      {options.map(({ value, icon: Icon, label }) => (
        <Tooltip key={value} label={label} side="top">
          <button role="radio" aria-checked={theme === value} aria-label={label} onClick={() => setPrefs({ theme: value })} className={cn("relative grid h-7 flex-1 place-items-center rounded-[8px] text-ink-3 transition-colors", theme === value && "text-ink-1")}>
            {theme === value ? <motion.span layoutId="theme-switch" transition={MOTION.springTab} className="absolute inset-0 rounded-[8px] bg-surface shadow-sm dark:bg-surface-3" /> : null}
            <Icon className="relative size-4" />
          </button>
        </Tooltip>
      ))}
    </div>
  )
}

export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-[28%] text-white shadow-accent" style={{ width: size, height: size, background: "linear-gradient(145deg, #9a7dff, #6538f0 55%, #4a1fd0)", boxShadow: "inset 0 1px 0 rgb(255 255 255 / .35), 0 4px 14px rgb(101 56 240 / .35)" }}>
      <svg viewBox="0 0 24 24" width={size * 0.5} height={size * 0.5} fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M8 5v14h9" /></svg>
    </span>
  )
}

// ---------- celular ----------

/** Cabeçalho estilo iOS: título grande que vira barra compacta de vidro ao rolar. */
function MobileHeader({ view, actions }: { view: View; actions?: ReactNode }) {
  const { setCommandOpen, openEditor } = useApp()
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(scrollY > 34)
    onScroll()
    addEventListener("scroll", onScroll, { passive: true })
    return () => removeEventListener("scroll", onScroll)
  }, [])
  return (
    <>
      <div className={cn("sticky top-0 z-20 flex items-center gap-1 px-2 pt-safe transition-[background,box-shadow] duration-200", scrolled ? "glass-thin border-b border-line-subtle" : "bg-transparent")}>
        <div className="flex h-11 flex-1 items-center pl-2">
          <motion.span animate={{ opacity: scrolled ? 1 : 0, y: scrolled ? 0 : 6 }} transition={{ duration: 0.18, ease: MOTION.smoothEase }} className="font-display text-[17px] font-semibold">{VIEW_TITLE[view]}</motion.span>
        </div>
        {actions}
        <Button variant="ghost" size="icon" aria-label="Buscar" onClick={() => setCommandOpen(true)}><Search /></Button>
        <Button variant="plain" size="icon" aria-label="Novo post" onClick={() => { haptic(); openEditor(null) }}><Plus className="!size-6" /></Button>
      </div>
      <div className="px-4 pt-1 pb-3">
        <h1 className="font-display text-[34px] leading-[41px] font-bold tracking-[var(--tracking-display)]">{VIEW_TITLE[view]}</h1>
      </div>
    </>
  )
}

function TabBar({ view }: { view: View }) {
  const { data: overview } = useOverview()
  return (
    <nav aria-label="Seções" className="glass-thick fixed inset-x-0 bottom-0 z-40 border-t border-line-subtle pb-safe">
      <div className="mx-auto flex h-[var(--tabbar-h)] max-w-lg">
        {NAV.map(({ view: target, label, icon: Icon }) => {
          const selected = view === target
          const badge = target === "novidades" ? overview?.novidades_nao_lidas_7_dias : undefined
          return (
            <a key={target} href={`#/${target}`} onClick={() => haptic(6)} aria-current={selected ? "page" : undefined} className={cn("relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors", selected ? "text-accent-text" : "text-ink-3")}>
              <motion.span animate={{ scale: selected ? 1.08 : 1 }} transition={MOTION.springPop} className="relative">
                <Icon className="size-6" strokeWidth={selected ? 2.3 : 1.8} />
                {badge ? <span className="absolute -top-1 -right-2.5 min-w-4 rounded-full bg-sys-red px-1 text-center font-mono text-[10px] leading-4 font-semibold text-white">{badge > 99 ? "99+" : badge}</span> : null}
              </motion.span>
              {label}
            </a>
          )
        })}
      </div>
    </nav>
  )
}
