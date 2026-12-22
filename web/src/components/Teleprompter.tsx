import * as Dialog from "@radix-ui/react-dialog"
import { FlipHorizontal2, ListVideo, Minus, Pause, Play, Plus, SkipBack, SkipForward, X } from "lucide-react"
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react"

import { useApp } from "@/lib/store"
import { cn } from "@/lib/utils"

import { Button } from "./ui/button"

interface Line { text: string; words: number }
interface Settings { wpm: number; size: number; mirror: boolean; stepwise: boolean }
type Phase = "paused" | "counting" | "running"

const KEY = "lenke-teleprompter"
const DEFAULTS: Settings = { wpm: 150, size: 56, mirror: false, stepwise: false }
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

/** Teleprompter em tela cheia, pensado para o iPad ao lado da câmera. */
export function Teleprompter() {
  const { prompter, closePrompter } = useApp()
  return (
    <Dialog.Root open={Boolean(prompter)} onOpenChange={(open) => { if (!open) closePrompter() }}>
      <Dialog.Portal>
        <Dialog.Content
          data-theme="dark"
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => { event.preventDefault(); (event.currentTarget as HTMLElement).focus() }}
          className="fixed inset-0 z-[85] flex flex-col overflow-hidden bg-preto text-branco-gelo outline-none select-none"
        >
          <Dialog.Title className="sr-only">Teleprompter: {prompter?.title}</Dialog.Title>
          {prompter ? <Stage script={prompter.script} onClose={closePrompter} /> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Stage({ script, onClose }: { script: string; onClose: () => void }) {
  const lines = useMemo(() => parseScript(script), [script])
  const [settings, setSettings] = useState(loadSettings)
  const [phase, setPhase] = useState<Phase>("paused")
  const [count, setCount] = useState(COUNTDOWN)
  const [index, setIndex] = useState(0)

  const content = useRef<HTMLDivElement>(null)
  const pos = useRef(0)
  /** Topo de cada fala, em px; o último item é o fim do texto. */
  const tops = useRef<number[]>([0])
  const drag = useRef<{ y: number; pos: number; moved: boolean } | null>(null)

  const total = lines.reduce((sum, line) => sum + line.words, 0)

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

  // Mede as falas; se a fonte ou a orientação mudar, continua no mesmo ponto da mesma fala.
  useLayoutEffect(() => {
    const el = content.current
    if (!el) return
    const measure = () => {
      const old = tops.current
      const i = lineAt(pos.current)
      const height = (old[i + 1] ?? 0) - (old[i] ?? 0)
      const fraction = height > 0 ? (pos.current - old[i]) / height : 0
      tops.current = [...Array.from(el.children, (child) => (child as HTMLElement).offsetTop), el.offsetHeight]
      moveTo(tops.current[i] + fraction * (tops.current[i + 1] - tops.current[i]))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [lineAt, moveTo, settings.size])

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
    if (pos.current >= tops.current[tops.current.length - 1] - 1) moveTo(0)
    setCount(COUNTDOWN)
    setPhase("counting")
  }, [phase, moveTo])

  /** Voltar no meio de uma fala recomeça a própria fala (para repetir a tomada). */
  const jump = useCallback((direction: -1 | 1) => {
    const i = lineAt(pos.current)
    const started = pos.current > tops.current[i] + 4
    setPhase("paused")
    moveTo(tops.current[Math.max(0, Math.min(lines.length - 1, direction === 1 ? i + 1 : started ? i : i - 1))])
  }, [lineAt, lines.length, moveTo])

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

  return (
    <>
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
        {phase === "counting" ? (
          <div className="absolute inset-0 grid place-items-center bg-preto/60" role="status">
            <span className="font-pixel text-[160px] leading-none text-amarelo">{count}</span>
          </div>
        ) : null}
      </div>

      <div className={cn("absolute inset-x-0 bottom-0 flex flex-col gap-3 border-t border-line bg-preto px-4 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] transition-opacity duration-200", !paused && "pointer-events-none opacity-0")} inert={!paused}>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <Button variant="ghost" className="h-12 justify-self-start px-3" onClick={onClose}><X /><span className="max-sm:sr-only">Fechar</span></Button>
          <div className="flex items-center gap-3">
            <Button className="size-12 px-0 max-md:px-0" onClick={() => jump(-1)} aria-label="Fala anterior"><SkipBack /></Button>
            <Button variant="primary" className="h-14 w-24 text-[22px]" onClick={toggle} aria-label="Começar"><Play /></Button>
            <Button className="size-12 px-0 max-md:px-0" onClick={() => jump(1)} aria-label="Próxima fala"><SkipForward /></Button>
          </div>
          <span className="justify-self-end text-right font-mono text-[13px] text-ink-2 tabular-nums">fala {index + 1}/{lines.length}<br />{clock((total / settings.wpm) * 60)} no total</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <Stepper label="palavras/min" value={settings.wpm} onLess={() => step("wpm", -10)} onMore={() => step("wpm", 10)} name="velocidade" />
          <Stepper label="letra" value={settings.size} onLess={() => step("size", -4)} onMore={() => step("size", 4)} name="letra" />
          <Toggle active={settings.stepwise} onClick={() => setSettings((s) => ({ ...s, stepwise: !s.stepwise }))}><ListVideo />Parar a cada fala</Toggle>
          <Toggle active={settings.mirror} onClick={() => setSettings((s) => ({ ...s, mirror: !s.mirror }))}><FlipHorizontal2 />Espelhar</Toggle>
        </div>
      </div>
      {/* Só para leitor de tela: durante a leitura, o toque na tela pausa. */}
      {paused ? null : <button className="sr-only" onClick={toggle}><Pause />Pausar</button>}
    </>
  )
}

function Stepper({ label, name, value, onLess, onMore }: { label: string; name: string; value: number; onLess: () => void; onMore: () => void }) {
  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" className="size-11 px-0 max-md:px-0" onClick={onLess} aria-label={`Diminuir ${name}`}><Minus /></Button>
      <span className="min-w-20 text-center font-mono text-[13px] text-ink-2 tabular-nums"><b className="text-[16px] text-ink-1">{value}</b><br />{label}</span>
      <Button variant="ghost" className="size-11 px-0 max-md:px-0" onClick={onMore} aria-label={`Aumentar ${name}`}><Plus /></Button>
    </div>
  )
}

function Toggle({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return <Button variant="ghost" aria-pressed={active} onClick={onClick} className={cn("h-11 px-3 text-[14px] max-md:px-3 max-md:text-[14px]", active && "bg-ai-soft text-ai-text ring-2 ring-ai ring-inset")}>{children}</Button>
}
