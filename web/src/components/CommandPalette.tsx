import * as Dialog from "@radix-ui/react-dialog"
import { Command } from "cmdk"
import { Moon, Palette, Plus, RefreshCw, Search, Sun } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { useEffect } from "react"
import { toast } from "sonner"

import { usePosts, useRefreshNews } from "@/lib/api"
import { useHashRoute, useIsMobile } from "@/lib/hooks"
import { MOTION } from "@/lib/motion"
import { resolvedTheme, setPrefs } from "@/lib/prefs"
import { useApp } from "@/lib/store"
import { STATUS_COLOR, STATUS_LABEL } from "@/lib/types"

import { NAV } from "./nav"
import { Kbd, StatusDot } from "./ui/misc"

const item = "flex h-10 cursor-default items-center gap-3 rounded-md px-3 text-[14px] text-ink-1 outline-none select-none data-[selected=true]:bg-accent data-[selected=true]:text-white [&_svg]:size-4 [&_svg]:text-ink-3 data-[selected=true]:[&_svg]:text-white/90 max-md:h-12 max-md:text-[16px]"
const group = "px-1 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-ink-3 [&_[cmdk-group-heading]]:uppercase"

/** ⌘K: navegar, criar e abrir posts pelo teclado. */
export function CommandPalette() {
  const { commandOpen, setCommandOpen, openEditor } = useApp()
  const { navigate } = useHashRoute()
  const { data: posts } = usePosts()
  const refresh = useRefreshNews()
  const mobile = useIsMobile()

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes((event.target as HTMLElement)?.tagName) || (event.target as HTMLElement)?.isContentEditable
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setCommandOpen(!commandOpen) }
      else if (!typing && !event.metaKey && !event.ctrlKey && !event.altKey && !document.querySelector("[role=dialog]")) {
        if (event.key === "n") { event.preventDefault(); openEditor(null) }
        const nav = NAV.find((n) => n.key === event.key)
        if (nav) navigate(nav.view)
      }
    }
    addEventListener("keydown", onKey)
    return () => removeEventListener("keydown", onKey)
  }, [commandOpen, setCommandOpen, openEditor, navigate])

  const run = (fn: () => void) => () => { setCommandOpen(false); fn() }

  return (
    <Dialog.Root open={commandOpen} onOpenChange={setCommandOpen}>
      <AnimatePresence>
        {commandOpen ? (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount><motion.div className="fixed inset-0 z-[70] bg-black/25 dark:bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} /></Dialog.Overlay>
            <Dialog.Content asChild forceMount>
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: mobile ? 0 : -8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }} transition={MOTION.springPop}
                className="glass-thick fixed top-[max(12vh,env(safe-area-inset-top))] left-1/2 z-[71] w-[min(620px,calc(100vw-24px))] -translate-x-1/2 overflow-hidden rounded-xl shadow-lg"
              >
                <Dialog.Title className="sr-only">Buscar ou executar</Dialog.Title>
                <Command loop className="flex max-h-[min(70dvh,520px)] flex-col">
                  <div className="flex items-center gap-2.5 border-b border-line-subtle px-4">
                    <Search className="size-[18px] text-ink-3" />
                    <Command.Input autoFocus placeholder="Buscar posts, ir para…, criar…" className="h-13 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-3" />
                    <Kbd className="max-md:hidden">esc</Kbd>
                  </div>
                  <Command.List className="overflow-y-auto overscroll-contain p-1.5">
                    <Command.Empty className="py-10 text-center text-[14px] text-ink-3">Nada encontrado.</Command.Empty>
                    <Command.Group heading="Ações" className={group}>
                      <Command.Item className={item} onSelect={run(() => openEditor(null))}><Plus />Novo post<Kbd className="ml-auto">N</Kbd></Command.Item>
                      <Command.Item className={item} onSelect={run(() => { navigate("novidades"); refresh.mutate(undefined, { onSuccess: (r) => toast.success(`${r.reduce((s, x) => s + (x.novos ?? 0), 0)} novidades novas`) }) })}><RefreshCw />Buscar novidades agora</Command.Item>
                      <Command.Item className={item} onSelect={run(() => setPrefs({ theme: resolvedTheme() === "dark" ? "light" : "dark" }))}>{resolvedTheme() === "dark" ? <Sun /> : <Moon />}Alternar tema</Command.Item>
                    </Command.Group>
                    <Command.Group heading="Ir para" className={group}>
                      {NAV.map(({ view, label, icon: Icon, key }) => <Command.Item key={view} className={item} onSelect={run(() => navigate(view))}><Icon />{label}<Kbd className="ml-auto">{key}</Kbd></Command.Item>)}
                      <Command.Item className={item} onSelect={run(() => navigate("design"))}><Palette />Design system</Command.Item>
                    </Command.Group>
                    {posts?.length ? (
                      <Command.Group heading="Posts" className={group}>
                        {posts.map((post) => (
                          <Command.Item key={post.id} value={`${post.title} ${post.hook} ${post.id}`} className={item} onSelect={run(() => openEditor(post.id))}>
                            <StatusDot color={STATUS_COLOR[post.status]} /><span className="min-w-0 flex-1 truncate">{post.title}</span><span className="text-[12px] opacity-60">{STATUS_LABEL[post.status]}</span>
                          </Command.Item>
                        ))}
                      </Command.Group>
                    ) : null}
                  </Command.List>
                </Command>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        ) : null}
      </AnimatePresence>
    </Dialog.Root>
  )
}
