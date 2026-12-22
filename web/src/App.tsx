import { QueryClientProvider } from "@tanstack/react-query"
import * as RTooltip from "@radix-ui/react-tooltip"
import { AnimatePresence, motion, MotionConfig } from "motion/react"
import { lazy, Suspense, useEffect } from "react"
import { Toaster, toast } from "sonner"

import { CommandPalette } from "@/components/CommandPalette"
import { PostEditor } from "@/components/PostEditor"
import { Shell } from "@/components/Shell"
import { Teleprompter } from "@/components/Teleprompter"
import { queryClient } from "@/lib/api"
import { useHashRoute, useIsMobile } from "@/lib/hooks"
import { viewTransition, viewVariants } from "@/lib/motion"
import { usePrefs } from "@/lib/prefs"
import { AppProvider, useApp } from "@/lib/store"
import { applyUpdate, startUpdates, useUpdate } from "@/lib/update"
import { Board } from "@/views/Board"
import { Calendar } from "@/views/Calendar"
import { News } from "@/views/News"
import { Strategy } from "@/views/Strategy"

const DesignSystem = lazy(() => import("@/views/DesignSystem").then((m) => ({ default: m.DesignSystem })))
const VIEWS = { quadro: Board, calendario: Calendar, novidades: News, estrategia: Strategy, design: DesignSystem }
const UPDATE_TOAST = "pwa-update"

export function App() {
  const { reducedMotion, theme } = usePrefs()
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion={reducedMotion ? "always" : "user"}>
        <RTooltip.Provider>
          <AppProvider>
            <Routes />
            <PostEditor />
            <Teleprompter />
            <CommandPalette />
            <UpdatePrompt />
            <ToasterResponsive theme={theme} />
          </AppProvider>
        </RTooltip.Provider>
      </MotionConfig>
    </QueryClientProvider>
  )
}

function Routes() {
  const { view, params } = useHashRoute()
  const { openEditor } = useApp()
  // Atalho do PWA "Novo post" (#/quadro?novo=1).
  useEffect(() => { if (params.get("novo") === "1") { openEditor(null); history.replaceState(null, "", "#/quadro") } }, [params, openEditor])
  const View = VIEWS[view]
  useEffect(() => { scrollTo({ top: 0 }) }, [view])
  return (
    <Shell>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={view} variants={viewVariants} initial="initial" animate="animate" exit="exit" transition={viewTransition} className="flex min-h-0 flex-1 flex-col">
          <Suspense fallback={<div className="skeleton h-64" />}><View /></Suspense>
        </motion.div>
      </AnimatePresence>
    </Shell>
  )
}

function ToasterResponsive({ theme }: { theme: "system" | "light" | "dark" }) {
  const mobile = useIsMobile()
  return <Toaster theme={theme} position={mobile ? "top-center" : "bottom-right"} offset={mobile ? "calc(env(safe-area-inset-top) + 8px)" : 20} gap={8} visibleToasts={3} swipeDirections={mobile ? ["top", "left", "right"] : ["right", "bottom"]} />
}

/** Aviso de versão nova. Espera o editor e o teleprompter fecharem: atualizar recarrega o app. */
function UpdatePrompt() {
  const { ready, latest, applying, reloadPending } = useUpdate()
  const { editor, prompter } = useApp()
  const busy = Boolean(editor || prompter)
  useEffect(startUpdates, [])
  useEffect(() => { if (reloadPending && !busy) location.reload() }, [reloadPending, busy])
  useEffect(() => {
    if (!ready || busy || applying) { toast.dismiss(UPDATE_TOAST); return }
    toast("Atualização disponível", {
      id: UPDATE_TOAST,
      duration: Infinity,
      description: <span className="block text-[11px] whitespace-nowrap">{latest ? <>Nova: {latest}<br /></> : null}Atual: {__APP_VERSION__}</span>,
      action: { label: "Atualizar", onClick: applyUpdate },
      cancel: { label: "Depois", onClick: () => {} },
    })
  }, [ready, latest, busy, applying])
  return null
}
