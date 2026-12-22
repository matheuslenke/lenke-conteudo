import * as Dialog from "@radix-ui/react-dialog"
import { FlipHorizontal2, ListVideo, Minus, PanelRightClose, PanelRightOpen, Pause, Play, Plus, SkipBack, SkipForward, X } from "lucide-react"
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react"

import { useLivePost } from "@/lib/api"
import { useMediaQuery, useOnline } from "@/lib/hooks"
import { useApp, type PrompterTarget } from "@/lib/store"
import { cn, fmtShort } from "@/lib/utils"

import { Button } from "./ui/button"
import { Segmented } from "./ui/segmented"

interface Line { text: string; words: number }
interface Settings { wpm: number; size: number; mirror: boolean; stepwise: boolean; panel: boolean }
type Phase = "paused" | "counting" | "running"

const KEY = "lenke-teleprompter"
const DEFAULTS: Settings = { wpm: 150, size: 56, mirror: false, stepwise: false, panel: true }
const LIMITS = { wpm: [80, 240], size: [28, 120] } as const
const COUNTDOWN = 3

function loadSettings(): Settings {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") } } catch { return DEFAULTS }
}

/** Roteiro → falas: um parágrafo por fala. Títulos (#), citações (>) e linhas [entre colchetes] são anotações e ficam de fora. */
export function parseScript(script: string): Line[] {
  return script.split(/\n\s*\n/).map((block) => {
    const text = block.split("\n").map((line) => line.trim())
      .filter((line) => line && !/^(#+\s|>|\[.*\]$|-{3,}$)/.test(line))
      .map((line) => line.replace(/^([-*]|\d+[.)])\s+/, "").replace(/\*+|__|`/g, ""))
      .join(" ")
    return { text, words: text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length }
  }).filter((line) => line.words > 0)
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds) % 60).padStart(2, "0")}`

/** Teleprompter em tela cheia. No iPad, um painel com falas, notas e ajustes fica junto do texto. */
export function Teleprompter() {
  const { prompter, closePrompter } = useApp()
  return (
    <Dialog.Root open={Boolean(prompter)} onOpenChange={(open) => { if (!open) closePrompter() }}>
      <Dialog.Portal>
        <Dialog.Content
          data-theme="dark"
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => { event.preventDefault(); (event.currentTarget as HTMLElement).focus() }}
          className="fixed inset-0 z-[85] flex overflow-hidden portrait:flex-col bg-preto text-branco-gelo outline-none select-none"
        >
          <Dialog.Title className="sr-only">Teleprompter: {prompter?.title}</Dialog.Title>
          {prompter ? <Stage target={prompter} onClose={closePrompter} /> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Stage({ target, onClose }: { target: NonNullable<PrompterTarget>; onClose: () => void }) {
  const { data } = useLivePost(target.id)
  // O cartão e o cache podem estar atrasados: vale a versão mais nova.
  const post = data && data.updated_at >= (target.updated_at ?? "") ? data : target
  const [settings, setSettings] = useState(loadSettings)
  const [phase, setPhase] = useState<Phase>("paused")
  const [script, setScript] = useState(post.script)
  const [updated, setUpdated] = useState(false)
  const lines = useMemo(() => parseScript(script), [script])
  // iPad: sobra tela para um painel fixo, ao lado (paisagem) ou embaixo (retrato).
  const tablet = useMediaQuery("(min-width: 700px) and (min-height: 600px)")
  const docked = tablet && settings.panel
  const [count, setCount] = useState(COUNTDOWN)
  const [index, setIndex] = useState(0)

  const content = useRef<HTMLDivElement>(null)
  const pos = useRef(0)
  /** Topo de cada fala, em px; o último item é o fim do texto. */
  const tops = useRef<number[]>([0])
  const drag = useRef<{ y: number; pos: number; moved: boolean } | null>(null)

  const total = lines.reduce((sum, line) => sum + line.words, 0)

  // O texto nunca troca no meio da leitura: a versão nova entra na próxima pausa.
  useEffect(() => {
    if (phase !== "paused" || post.script === script) return
    setScript(post.script)
    setUpdated(true)
  }, [phase, post.script, script])

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(settings)) }, [settings])

  const lineAt = useCallback((y: number) => {
    let i = 0
    while (i < tops.current.length - 2 && tops.current[i + 1] <= y) i++
    return i
  }, [])

  const moveTo = useCallback((y: number) => {
    const end = tops.current[tops.current.length - 1]
    pos.current = Math.max(0, Math.min(end, y))
    if (content.current) content.current.style.transform = `translate3d(0, ${-pos.current}px, 0)`
    setIndex(lineAt(pos.current))
  }, [lineAt])

  // Mede as falas; se o texto, a fonte ou a orientação mudar, continua no mesmo ponto da mesma fala.
  useLayoutEffect(() => {
    const el = content.current
    if (!el) return
    const measure = () => {
      const old = tops.current
      const i = Math.min(lineAt(pos.current), Math.max(0, el.children.length - 1))
      const height = (old[i + 1] ?? 0) - (old[i] ?? 0)
      const fraction = height > 0 ? (pos.current - old[i]) / height : 0
      tops.current = [...Array.from(el.children, (child) => (child as HTMLElement).offsetTop), el.offsetHeight]
      moveTo(tops.current[i] + fraction * ((tops.current[i + 1] ?? 0) - tops.current[i]))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [lineAt, moveTo, settings.size, lines])

  // Contagem antes de rolar: dá tempo de olhar para a lente.
  useEffect(() => {
    if (phase !== "counting") return
    const timer = setTimeout(() => { if (count > 1) setCount(count - 1); else setPhase("running") }, 1000)
    return () => clearTimeout(timer)
  }, [phase, count])

  // Rolagem: cada fala passa no tempo que leva para ser dita no ritmo escolhido.
  useEffect(() => {
    if (phase !== "running") return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const elapsed = Math.min(now - last, 100) / 1000
      last = now
      if (!drag.current?.moved) {
        const i = lineAt(pos.current)
        const next = tops.current[i + 1]
        const speed = (next - tops.current[i]) / ((lines[i].words / settings.wpm) * 60)
        const target = pos.current + speed * elapsed
        const finished = target >= next && (settings.stepwise || i === lines.length - 1)
        moveTo(finished ? next : target)
        if (finished) { setPhase("paused"); return }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [phase, lines, settings.wpm, settings.stepwise, lineAt, moveTo])

  // Mantém a tela acesa; o sistema solta a trava quando o app sai da frente.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let closed = false
    const acquire = async () => {
      if (document.visibilityState !== "visible") return
      try {
        const next = await navigator.wakeLock?.request("screen")
        if (closed) next?.release()
        else lock = next ?? null
      } catch { /* sem suporte ou bateria fraca: segue sem a trava */ }
    }
    acquire()
    document.addEventListener("visibilitychange", acquire)
    return () => { closed = true; document.removeEventListener("visibilitychange", acquire); lock?.release() }
  }, [])

  const toggle = useCallback(() => {
    if (phase !== "paused") { setPhase("paused"); return }
    if (!lines.length) return
    if (pos.current >= tops.current[tops.current.length - 1] - 1) moveTo(0)
    setCount(COUNTDOWN)
    setPhase("counting")
  }, [phase, lines.length, moveTo])

  const goTo = useCallback((i: number) => { setPhase("paused"); moveTo(tops.current[i]) }, [moveTo])

  /** Voltar no meio de uma fala recomeça a própria fala (para repetir a tomada). */
  const jump = useCallback((direction: -1 | 1) => {
    const i = lineAt(pos.current)
    const started = pos.current > tops.current[i] + 4
    goTo(Math.max(0, Math.min(lines.length - 1, direction === 1 ? i + 1 : started ? i : i - 1)))
  }, [lineAt, lines.length, goTo])

  // Teclado e controle Bluetooth (que envia espaço, setas ou Page Up/Down).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const action = { " ": toggle, ArrowRight: () => jump(1), ArrowDown: () => jump(1), PageDown: () => jump(1), ArrowLeft: () => jump(-1), ArrowUp: () => jump(-1), PageUp: () => jump(-1) }[event.key]
      if (!action || event.repeat) return
      event.preventDefault()
      action()
    }
    addEventListener("keydown", onKey)
    return () => removeEventListener("keydown", onKey)
  }, [toggle, jump])

  const step = (key: "wpm" | "size", delta: number) => setSettings((current) => ({ ...current, [key]: Math.max(LIMITS[key][0], Math.min(LIMITS[key][1], current[key] + delta)) }))

  const onPointerDown = (event: PointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { y: event.clientY, pos: pos.current, moved: false }
  }
  const onPointerMove = (event: PointerEvent) => {
    if (!drag.current) return
    const delta = event.clientY - drag.current.y
    if (Math.abs(delta) > 8) drag.current.moved = true
    if (drag.current.moved) moveTo(drag.current.pos - delta)
  }
  const onPointerUp = () => {
    const tapped = drag.current && !drag.current.moved
    drag.current = null
    if (tapped) toggle()
  }

  const paused = phase === "paused"
  const flip = (key: "stepwise" | "mirror" | "panel") => () => setSettings((current) => ({ ...current, [key]: !current[key] }))

  const transport = (
    <div className="flex items-center justify-center gap-3">
      <Button className="size-12 px-0 max-md:px-0" onClick={() => jump(-1)} aria-label="Fala anterior"><SkipBack /></Button>
      <Button variant="primary" className="h-14 w-24 text-[22px]" onClick={toggle} disabled={!lines.length} aria-label={paused ? "Começar" : "Pausar"}>{paused ? <Play /> : <Pause />}</Button>
      <Button className="size-12 px-0 max-md:px-0" onClick={() => jump(1)} aria-label="Próxima fala"><SkipForward /></Button>
    </div>
  )
  const adjustments = (
    <>
      <Stepper row={docked} label="palavras/min" value={settings.wpm} onLess={() => step("wpm", -10)} onMore={() => step("wpm", 10)} name="velocidade" />
      <Stepper row={docked} label="letra" value={settings.size} onLess={() => step("size", -4)} onMore={() => step("size", 4)} name="letra" />
      <div className="flex flex-wrap items-center justify-center gap-1">
        <Toggle active={settings.stepwise} onClick={flip("stepwise")}><ListVideo />Parar a cada fala</Toggle>
        <Toggle active={settings.mirror} onClick={flip("mirror")}><FlipHorizontal2 />Espelhar</Toggle>
      </div>
    </>
  )

  return (
    <>
      <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
        <div
          className="absolute inset-0 touch-none"
          style={{ transform: settings.mirror ? "scaleX(-1)" : undefined }}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => { drag.current = null }}
        >
          {/* Linha de leitura no alto, perto da câmera. */}
          <div className="absolute inset-x-0 top-[24%]" style={{ fontSize: settings.size }}>
            <span className="absolute top-[.45em] left-3 h-[.5em] w-2 bg-amarelo" aria-hidden />
            <span className="absolute top-[.45em] right-3 h-[.5em] w-2 bg-amarelo" aria-hidden />
            <div ref={content} className="relative mx-auto w-[calc(100%-72px)] max-w-[17em] text-center font-sans leading-[1.4] font-semibold will-change-transform">
              {lines.map((line, i) => (
                <p key={i} className={cn("pb-[.8em] transition-opacity duration-300", i < index ? "opacity-25" : i > index && "opacity-55")}>{line.text}</p>
              ))}
            </div>
          </div>
          {lines.length ? null : <p className="absolute inset-x-8 top-[24%] text-center text-[20px] text-ink-2">Este roteiro não tem falas.</p>}
          {phase === "counting" ? (
            <div className="absolute inset-0 grid place-items-center bg-preto/60" role="status">
              <span className="font-pixel text-[160px] leading-none text-amarelo">{count}</span>
            </div>
          ) : null}
        </div>

        {docked ? null : (
          <div className={cn("absolute inset-x-0 bottom-0 flex flex-col gap-3 border-t border-line bg-preto px-4 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] transition-opacity duration-200", !paused && "pointer-events-none opacity-0")} inert={!paused}>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div className="flex items-center justify-self-start">
                <Button variant="ghost" className="h-12 px-3" onClick={onClose}><X /><span className="max-sm:sr-only">Fechar</span></Button>
                {tablet ? <Button variant="ghost" className="h-12 px-3" onClick={flip("panel")}><PanelRightOpen />Mostrar painel</Button> : null}
              </div>
              {transport}
              <span className="justify-self-end text-right font-mono text-[13px] text-ink-2 tabular-nums">fala {lines.length ? index + 1 : 0}/{lines.length}<br />{updated ? <span className="text-amarelo">texto atualizado</span> : <>{clock((total / settings.wpm) * 60)} no total</>}</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">{adjustments}</div>
          </div>
        )}
      </div>

      {docked ? (
        <aside aria-label="Painel do teleprompter" className={cn("flex shrink-0 border-line bg-surface transition-opacity duration-200 landscape:w-[340px] landscape:flex-col landscape:border-l landscape:pt-[env(safe-area-inset-top)] portrait:h-[38%] portrait:border-t", !paused && "opacity-60")}>
          <Panel
            lines={lines} index={index} wpm={settings.wpm} notes={post.notes} onPick={goTo} onClose={onClose} onHide={flip("panel")}
            version={target.id ? { savedAt: post.updated_at, updated, pending: post.script !== script } : null}
          />
          <div className="flex shrink-0 flex-col justify-end gap-2 border-line p-4 pb-[max(16px,env(safe-area-inset-bottom))] landscape:border-t portrait:w-[300px] portrait:border-l">
            {adjustments}
            <div className="pt-2">{transport}</div>
          </div>
        </aside>
      ) : null}
      {/* Só para leitor de tela: sem o painel, o toque na tela é o que pausa. */}
      {paused || docked ? null : <button className="sr-only" onClick={toggle}><Pause />Pausar</button>}
    </>
  )
}

interface PanelProps {
  lines: Line[]; index: number; wpm: number; notes: string
  /** null: rascunho do editor, ainda não salvo. */
  version: { savedAt?: string; updated: boolean; pending: boolean } | null
  onPick: (index: number) => void; onClose: () => void; onHide: () => void
}

/** Falas (toque para ir direto) e notas do post, ao lado do texto. */
function Panel({ lines, index, wpm, notes, version, onPick, onClose, onHide }: PanelProps) {
  const [tab, setTab] = useState<"falas" | "notas">("falas")
  const current = useRef<HTMLButtonElement>(null)
  const online = useOnline()
  const seconds = (from: number) => (lines.slice(from).reduce((sum, line) => sum + line.words, 0) / wpm) * 60

  useEffect(() => { current.current?.scrollIntoView({ block: "nearest" }) }, [index, tab])

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 px-4 pt-3">
      <div className="-mx-2 flex items-center justify-between">
        <Button variant="ghost" className="h-11 px-2.5" onClick={onClose}><X />Fechar</Button>
        <Button variant="ghost" className="h-11 px-2.5" onClick={onHide}><PanelRightClose />Esconder painel</Button>
      </div>
      <div className="flex flex-col gap-0.5 font-mono text-[13px] text-ink-2 tabular-nums">
        <span>fala {lines.length ? index + 1 : 0}/{lines.length} · faltam {clock(seconds(index))} de {clock(seconds(0))}</span>
        <span className={cn("text-ink-3", (version?.updated || version?.pending) && "text-amarelo")}>
          {!version ? "rascunho não salvo" : !online ? "sem internet: pode não ser a última versão" : version.pending ? "texto novo entra na próxima pausa" : `${version.updated ? "texto atualizado" : "texto salvo"} · ${fmtShort(version.savedAt)}`}
        </span>
      </div>
      <Segmented value={tab} onChange={setTab} className="w-full shrink-0" options={[{ value: "falas", label: "Falas" }, { value: "notas", label: "Notas" }]} />
      <div className="-mx-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-3">
        {tab === "notas" ? (
          <div className="text-[14px] leading-relaxed whitespace-pre-wrap text-ink-2 select-text">{notes.trim() || "Este post não tem notas."}</div>
        ) : (
          <ol className="flex flex-col gap-1">
            {lines.map((line, i) => (
              <li key={i}>
                <button
                  ref={i === index ? current : undefined} type="button" onClick={() => onPick(i)} aria-current={i === index ? "step" : undefined}
                  className={cn("flex min-h-11 w-full items-start gap-2.5 border-l-4 border-transparent px-2.5 py-2 text-left text-[14px] leading-snug outline-none focus-visible:ring-2 focus-visible:ring-accent-ring focus-visible:ring-inset", i === index ? "border-amarelo bg-surface-3 text-ink-1" : i < index ? "text-ink-3" : "text-ink-2")}
                >
                  <span className="shrink-0 font-mono text-[13px] tabular-nums">{i + 1}</span>
                  <span className="line-clamp-2 min-w-0 flex-1">{line.text}</span>
                  <span className="shrink-0 font-mono text-[12px] text-ink-3 tabular-nums">{Math.round((line.words / wpm) * 60)}s</span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}

function Stepper({ label, name, value, row, onLess, onMore }: { label: string; name: string; value: number; row?: boolean; onLess: () => void; onMore: () => void }) {
  return (
    <div className="flex items-center gap-1">
      {row ? <span className="flex-1 font-mono text-[13px] text-ink-2">{label}</span> : null}
      <Button variant="ghost" className="size-11 px-0 max-md:px-0" onClick={onLess} aria-label={`Diminuir ${name}`}><Minus /></Button>
      <span className={cn("text-center font-mono text-[13px] text-ink-2 tabular-nums", row ? "min-w-10" : "min-w-20")}><b className="text-[16px] text-ink-1">{value}</b>{row ? null : <><br />{label}</>}</span>
      <Button variant="ghost" className="size-11 px-0 max-md:px-0" onClick={onMore} aria-label={`Aumentar ${name}`}><Plus /></Button>
    </div>
  )
}

function Toggle({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return <Button variant="ghost" aria-pressed={active} onClick={onClick} className={cn("h-11 px-3 text-[14px] max-md:px-3 max-md:text-[14px]", active && "bg-ai-soft text-ai-text ring-2 ring-ai ring-inset")}>{children}</Button>
}
