import { useSyncExternalStore } from "react"
import { registerSW } from "virtual:pwa-register"

const CHECK_INTERVAL = 5 * 60_000

interface UpdateState {
  /** Há uma versão nova já baixada, esperando para entrar no ar. */
  ready: boolean
  /** Versão publicada no servidor, se deu para ler. */
  latest: string | null
  applying: boolean
  /** Outra aba aplicou a atualização: esta precisa recarregar assim que puder. */
  reloadPending: boolean
}

let state: UpdateState = { ready: false, latest: null, applying: false, reloadPending: false }
const listeners = new Set<() => void>()
function setState(patch: Partial<UpdateState>) { state = { ...state, ...patch }; listeners.forEach((fn) => fn()) }

let registration: ServiceWorkerRegistration | undefined
let activate: (() => Promise<void>) | null = null

async function readLatest() {
  try {
    const response = await fetch("/version.json", { cache: "no-store" })
    const { version } = (await response.json()) as { version: string }
    if (version !== state.latest) setState({ latest: version })
  } catch { /* offline ou servidor reiniciando: o aviso sai sem o número */ }
}

/** Procura uma versão nova. Devolve false se não deu para falar com o servidor. */
export async function checkForUpdate() {
  if (!registration) return false
  try { await registration.update() } catch { return false }
  await readLatest()
  return true
}

/** Registra o service worker e passa a procurar versões novas. Chamado uma vez, pelo app. */
export function startUpdates() {
  if (activate) return
  activate = registerSW({
    onRegisteredSW(_url, current) {
      registration = current
      void readLatest()
      setInterval(() => void checkForUpdate(), CHECK_INTERVAL)
    },
    onNeedRefresh() { setState({ ready: true }); void readLatest() },
    // Quem recarrega é o controllerchange abaixo, para não derrubar um rascunho aberto.
    onNeedReload() {},
  })
  navigator.serviceWorker?.addEventListener("controllerchange", () => {
    // Na primeira instalação o controle também muda, mas não há o que recarregar.
    if (state.applying) location.reload()
    else if (state.ready) setState({ reloadPending: true })
  })
  // Voltar ao app (comum no PWA do celular) ou à rede é a hora de conferir.
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void checkForUpdate() })
  addEventListener("online", () => void checkForUpdate())
}

/** Troca para a versão nova e recarrega o app. */
export function applyUpdate() {
  if (state.applying) return
  setState({ applying: true })
  void activate?.()
  setTimeout(() => location.reload(), 4000) // reserva, se o controllerchange não vier
}

/** O servidor tem outra versão (mesmo que ainda esteja baixando). */
export const hasUpdate = () => state.ready || (state.latest !== null && state.latest !== __APP_VERSION__)

export function useUpdate() {
  return useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn) }, () => state)
}
