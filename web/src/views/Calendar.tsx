import { DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core"
import { CalendarPlus, ChevronLeft, ChevronRight } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { useMemo, useState } from "react"
import { toast } from "sonner"

import { Filters } from "@/components/Filters"
import { PostCard } from "@/components/PostCard"
import { PlatformIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { SectionLabel, StatusDot } from "@/components/ui/misc"
import { usePosts, useSavePost } from "@/lib/api"
import { useIsMobile } from "@/lib/hooks"
import { MOTION } from "@/lib/motion"
import { filterPosts, useApp } from "@/lib/store"
import { STATUS_COLOR, STATUS_LABEL, type Post } from "@/lib/types"
import { cn, dateKey, fmtTime, haptic, toLocalInput } from "@/lib/utils"

const WEEKDAYS = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"]

function monthGrid(month: string) {
  const [year, m] = month.split("-").map(Number)
  const first = new Date(Date.UTC(year, m - 1, 1))
  const start = new Date(first.getTime() - ((first.getUTCDay() + 6) % 7) * 86400_000)
  const days: string[] = []
  for (let i = 0; i < 42; i++) {
    const day = new Date(start.getTime() + i * 86400_000).toISOString().slice(0, 10)
    if (i >= 35 && day.slice(0, 7) !== month) break
    days.push(day)
  }
  return days
}

const whenOf = (post: Post) => post.status === "publicado" ? post.published_at ?? post.scheduled_at : post.scheduled_at

export function Calendar() {
  const { filters } = useApp()
  const mobile = useIsMobile()
  const { data } = usePosts()
  const save = useSavePost()
  const today = dateKey(new Date())
  const [month, setMonth] = useState(today.slice(0, 7))
  const [direction, setDirection] = useState(1)
  const [activePost, setActivePost] = useState<Post | null>(null)
  const posts = useMemo(() => filterPosts(data ?? [], filters), [data, filters])

  const byDay = useMemo(() => {
    const map: Record<string, Post[]> = {}
    for (const post of posts) { const when = whenOf(post); if (when) (map[dateKey(when)] ??= []).push(post) }
    for (const list of Object.values(map)) list.sort((a, b) => (whenOf(a) ?? "").localeCompare(whenOf(b) ?? ""))
    return map
  }, [posts])
  const unscheduled = posts.filter((post) => !post.scheduled_at && post.status !== "publicado" && post.status !== "arquivado")

  const shift = (delta: number) => {
    const [y, m] = month.split("-").map(Number)
    setDirection(delta)
    setMonth(new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7))
  }
  const title = (() => { const s = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-15T12:00:00Z`)); return s[0].toUpperCase() + s.slice(1) })()

  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }))
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setActivePost(null)
    const post = posts.find((p) => p.id === active.id)
    const day = over?.id ? String(over.id).replace("day:", "") : null
    if (!post || !day || (post.scheduled_at && dateKey(post.scheduled_at) === day)) return
    const time = post.scheduled_at ? toLocalInput(post.scheduled_at).slice(11) : "09:00"
    haptic(10)
    save.mutate({ id: post.id, scheduled_at: `${day} ${time}` }, {
      onSuccess: () => toast.success(`Agendado para ${day.split("-").reverse().join("/")} às ${time}`),
      onError: (error) => toast.error(error.message),
    })
  }

  const header = (
    <div className="flex items-center gap-1 max-md:w-full">
      <Button variant="ghost" size="icon" aria-label="Mês anterior" onClick={() => shift(-1)}><ChevronLeft /></Button>
      <h2 className="min-w-0 flex-1 truncate text-center md:min-w-44 md:flex-none font-display text-[17px] font-semibold tabular-nums">{title}</h2>
      <Button variant="ghost" size="icon" aria-label="Próximo mês" onClick={() => shift(1)}><ChevronRight /></Button>
      <Button variant="tinted" size="sm" onClick={() => { setDirection(today.slice(0, 7) > month ? 1 : -1); setMonth(today.slice(0, 7)) }}>Hoje</Button>
    </div>
  )

  return (
    <DndContext sensors={sensors} onDragStart={({ active }) => { setActivePost(posts.find((p) => p.id === active.id) ?? null); haptic(10) }} onDragEnd={onDragEnd} onDragCancel={() => setActivePost(null)}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><Filters />{header}</div>
        {mobile ? <MobileMonth month={month} today={today} byDay={byDay} direction={direction} /> : (
          <div className="glass-thin overflow-hidden rounded-xl">
            <div className="grid grid-cols-7 border-b border-line-subtle">{WEEKDAYS.map((d) => <div key={d} className="px-3 py-2 text-[11px] font-semibold tracking-wider text-ink-3 uppercase">{d}</div>)}</div>
            <AnimatePresence mode="popLayout" initial={false} custom={direction}>
              <motion.div key={month} custom={direction} initial={{ opacity: 0, x: direction * 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: direction * -24 }} transition={{ duration: 0.2, ease: MOTION.smoothEase }} className="grid grid-cols-7">
                {monthGrid(month).map((day) => <DayCell key={day} day={day} other={day.slice(0, 7) !== month} today={day === today} posts={byDay[day] ?? []} />)}
              </motion.div>
            </AnimatePresence>
          </div>
        )}
        <section>
          <SectionLabel>Sem data · {unscheduled.length} <span className="font-normal tracking-normal normal-case">— {mobile ? "toque e escolha a data" : "arraste para um dia"}</span></SectionLabel>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {unscheduled.map((post) => <DraggableCard key={post.id} post={post} />)}
          </div>
        </section>
      </div>
      <DragOverlay dropAnimation={null}>{activePost ? <div className="w-64"><PostCard post={activePost} overlay /></div> : null}</DragOverlay>
    </DndContext>
  )
}

function DraggableCard({ post }: { post: Post }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: post.id })
  return <div ref={setNodeRef} {...listeners} className="touch-manipulation"><PostCard post={post} dragging={isDragging} showStatus /></div>
}

function DayCell({ day, other, today, posts }: { day: string; other: boolean; today: boolean; posts: Post[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: `day:${day}` })
  const { openEditor } = useApp()
  return (
    <div ref={setNodeRef} className={cn("group relative flex min-h-[118px] min-w-0 flex-col gap-1 border-r border-b border-line-subtle p-1.5 transition-colors [&:nth-child(7n)]:border-r-0", other && "bg-sunken/30", isOver && "bg-accent-soft")}>
      <div className="flex items-center justify-between">
        <span className={cn("grid size-6 place-items-center rounded-full font-mono text-[12px] tabular-nums", today ? "bg-accent font-semibold text-white" : other ? "text-ink-4" : "text-ink-2")}>{Number(day.slice(8))}</span>
        <button aria-label="Novo post neste dia" onClick={() => openEditor(null, { scheduled_at: `${day}T12:00:00.000Z` })} className="grid size-6 place-items-center rounded-sm text-ink-3 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-sunken focus-visible:opacity-100"><CalendarPlus className="size-3.5" /></button>
      </div>
      {posts.map((post) => <CalendarChip key={post.id} post={post} />)}
    </div>
  )
}

function CalendarChip({ post }: { post: Post }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: post.id })
  const { openEditor } = useApp()
  return (
    <button ref={setNodeRef} {...listeners} onClick={() => openEditor(post.id)} title={`${post.title} — ${STATUS_LABEL[post.status]}`}
      className={cn("tactile flex min-w-0 items-center gap-1.5 rounded-sm bg-surface px-1.5 py-1 text-left text-[12px] shadow-xs ring-1 ring-line-subtle hover:ring-line", isDragging && "opacity-30", post.status === "publicado" && "opacity-60")}>
      <span className="h-3.5 w-[3px] shrink-0 rounded-full" style={{ background: STATUS_COLOR[post.status] }} />
      <span className="font-mono text-[11px] text-ink-3">{fmtTime(whenOf(post))}</span>
      <span className={cn("min-w-0 flex-1 truncate font-medium", post.status === "publicado" && "line-through")}>{post.title}</span>
    </button>
  )
}

/** Celular: mês compacto com pontos coloridos e a agenda do dia escolhido. */
function MobileMonth({ month, today, byDay, direction }: { month: string; today: string; byDay: Record<string, Post[]>; direction: number }) {
  const [selected, setSelected] = useState(today)
  const { openEditor } = useApp()
  const list = byDay[selected] ?? []
  return (
    <div className="flex flex-col gap-4">
      <div className="glass-thin rounded-xl p-2">
        <div className="grid grid-cols-7 pb-1">{WEEKDAYS.map((d) => <div key={d} className="text-center text-[11px] font-semibold text-ink-3 uppercase">{d[0]}</div>)}</div>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={month} initial={{ opacity: 0, x: direction * 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: direction * -20 }} transition={{ duration: 0.2, ease: MOTION.smoothEase }} className="grid grid-cols-7 gap-y-1">
            {monthGrid(month).map((day) => {
              const posts = byDay[day] ?? []
              const isSelected = day === selected
              return (
                <button key={day} onClick={() => { haptic(5); setSelected(day) }} className="flex h-12 flex-col items-center justify-center gap-1">
                  <span className={cn("grid size-8 place-items-center rounded-full font-mono text-[15px] tabular-nums transition-colors", isSelected ? "bg-accent font-semibold text-white" : day === today ? "font-semibold text-accent-text" : day.slice(0, 7) !== month ? "text-ink-4" : "text-ink-1")}>{Number(day.slice(8))}</span>
                  <span className="flex h-1.5 gap-0.5">{posts.slice(0, 3).map((p) => <StatusDot key={p.id} color={STATUS_COLOR[p.status]} className="size-1.5" />)}</span>
                </button>
              )
            })}
          </motion.div>
        </AnimatePresence>
      </div>
      <section>
        <SectionLabel>{new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${selected}T12:00:00Z`))}</SectionLabel>
        <div className="overflow-hidden rounded-xl bg-surface ring-1 ring-line-subtle">
          {list.length ? list.map((post) => (
            <button key={post.id} onClick={() => openEditor(post.id)} className="flex w-full items-center gap-3 border-b border-line-subtle px-4 py-3 text-left last:border-0 active:bg-sunken">
              <span className="w-11 font-mono text-[13px] text-ink-3">{fmtTime(whenOf(post))}</span>
              <span className="h-8 w-[3px] rounded-full" style={{ background: STATUS_COLOR[post.status] }} />
              <span className="min-w-0 flex-1"><span className="block truncate text-[16px] font-medium">{post.title}</span><span className="flex items-center gap-1.5 text-[13px] text-ink-3"><PlatformIcon platform={post.platform} className="size-3.5" />{STATUS_LABEL[post.status]}</span></span>
            </button>
          )) : (
            <button onClick={() => openEditor(null, { scheduled_at: `${selected}T12:00:00.000Z` })} className="flex w-full items-center gap-2 px-4 py-4 text-[16px] text-accent-text"><CalendarPlus className="size-5" /> Agendar algo neste dia</button>
          )}
        </div>
      </section>
    </div>
  )
}
