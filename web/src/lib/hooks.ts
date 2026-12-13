import { useCallback, useEffect, useState, useSyncExternalStore } from "react"

export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (fn) => { const mq = matchMedia(query); mq.addEventListener("change", fn); return () => mq.removeEventListener("change", fn) },
    () => matchMedia(query).matches,
  )
}

/** Celular/tablet em retrato: navegação inferior, folhas de baixo para cima e listas. */
export const useIsMobile = () => useMediaQuery("(max-width: 899px)")

export type View = "quadro" | "calendario" | "novidades" | "estrategia" | "design"
const VIEWS: View[] = ["quadro", "calendario", "novidades", "estrategia", "design"]

function readHash() {
  const [path, query = ""] = location.hash.replace(/^#\/?/, "").split("?")
  const view = (VIEWS.includes(path as View) ? path : "quadro") as View
  return { view, params: new URLSearchParams(query) }
}

/** Roteamento por hash (#/quadro, #/calendario?…): funciona offline e em atalhos do PWA. */
export function useHashRoute() {
  const [route, setRoute] = useState(readHash)
  useEffect(() => {
    const onChange = () => setRoute(readHash())
    addEventListener("hashchange", onChange)
    return () => removeEventListener("hashchange", onChange)
  }, [])
  const navigate = useCallback((view: View) => { location.hash = `/${view}` }, [])
  return { ...route, navigate }
}

export function useOnline() {
  return useSyncExternalStore(
    (fn) => { addEventListener("online", fn); addEventListener("offline", fn); return () => { removeEventListener("online", fn); removeEventListener("offline", fn) } },
    () => navigator.onLine,
  )
}

interface BeforeInstallPromptEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let deferredInstall: BeforeInstallPromptEvent | null = null
const installListeners = new Set<() => void>()
addEventListener("beforeinstallprompt", (event) => { event.preventDefault(); deferredInstall = event as BeforeInstallPromptEvent; installListeners.forEach((fn) => fn()) })
addEventListener("appinstalled", () => { deferredInstall = null; installListeners.forEach((fn) => fn()) })

/** Instalação do PWA: prompt nativo (Chrome/Edge/Android) ou instruções (iOS Safari). */
export function useInstall() {
  const available = useSyncExternalStore((fn) => { installListeners.add(fn); return () => installListeners.delete(fn) }, () => Boolean(deferredInstall))
  const standalone = useMediaQuery("(display-mode: standalone)") || (navigator as { standalone?: boolean }).standalone === true
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  const install = async () => { if (!deferredInstall) return false; await deferredInstall.prompt(); const { outcome } = await deferredInstall.userChoice; deferredInstall = null; return outcome === "accepted" }
  return { canPrompt: available, standalone, ios, install }
}
