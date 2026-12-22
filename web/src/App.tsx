import { QueryClientProvider } from "@tanstack/react-query"
import * as RTooltip from "@radix-ui/react-tooltip"
import { AnimatePresence, motion, MotionConfig } from "motion/react"
import { lazy, Suspense, useEffect } from "react"
import { Toaster, toast } from "sonner"
import { useRegisterSW } from "virtual:pwa-register/react"

import { CommandPalette } from "@/components/CommandPalette"
import { PostEditor } from "@/components/PostEditor"
import { Shell } from "@/components/Shell"
import { Teleprompter } from "@/components/Teleprompter"
import { queryClient } from "@/lib/api"
import { useHashRoute, useIsMobile } from "@/lib/hooks"
import { viewTransition, viewVariants } from "@/lib/motion"
import { usePrefs } from "@/lib/prefs"
import { AppProvider, useApp } from "@/lib/store"
import { Board } from "@/views/Board"
import { Calendar } from "@/views/Calendar"
import { News } from "@/views/News"
import { Strategy } from "@/views/Strategy"

const DesignSystem = lazy(() => import("@/views/DesignSystem").then((m) => ({ default: m.DesignSystem })))
const VIEWS = { quadro: Board, calendario: Calendar, novidades: News, estrategia: Strategy, design: DesignSystem }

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

/** Nova versão do app disponível: avisa e atualiza quando o usuário quiser. */
function UpdatePrompt() {
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, registration) { if (registration) setInterval(() => registration.update(), 60 * 60 * 1000) },
  })
  useEffect(() => {
    if (!needRefresh) return
    toast("Nova versão disponível", {
      id: "pwa-update",
      duration: Infinity,
      action: {
        label: "Atualizar",
        onClick: async () => {
          let reloaded = false
          const reload = () => { if (!reloaded) { reloaded = true; window.location.reload() } }
          navigator.serviceWorker?.addEventListener("controllerchange", reload, { once: true })
          try { await updateServiceWorker(true) } catch { /* fallback abaixo recarrega */ }
          setTimeout(reload, 1200)
        },
      },
    })
  }, [needRefresh, updateServiceWorker])
  return null
}
