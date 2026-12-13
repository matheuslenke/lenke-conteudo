import { closestCorners, DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, useDroppable, useSensor, useSensors, type DragEndEvent, type DragOverEvent, type DragStartEvent } from "@dnd-kit/core"
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { Lightbulb, Plus } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"

import { PostCard, SortablePostCard } from "@/components/PostCard"
import { Filters } from "@/components/Filters"
import { Button } from "@/components/ui/button"
import { EmptyState, StatusDot } from "@/components/ui/misc"
import { usePosts, useReorder } from "@/lib/api"
import { useIsMobile } from "@/lib/hooks"
import { MOTION } from "@/lib/motion"
import { filterPosts, useApp } from "@/lib/store"
import { STATUSES, STATUS_COLOR, STATUS_LABEL, type Post, type Status } from "@/lib/types"
import { cn, haptic } from "@/lib/utils"

type Columns = Record<Status, string[]>

function toColumns(posts: Post[], statuses: readonly Status[]): Columns {
  const columns = Object.fromEntries(statuses.map((status) => [status, [] as string[]])) as Columns
  for (const post of [...posts].sort((a, b) => a.position - b.position)) columns[post.status]?.push(post.id)
  return columns
}

export function Board() {
  const { filters, openEditor } = useApp()
  const mobile = useIsMobile()
  const [archived, setArchived] = useState(false)
  const { data: allPosts, isLoading } = usePosts(archived)
  const reorder = useReorder()
  const statuses = useMemo(() => STATUSES.filter((status) => archived || status !== "arquivado"), [archived])
  const posts = useMemo(() => filterPosts(allPosts ?? [], filters), [allPosts, filters])
  const byId = useMemo(() => new Map((allPosts ?? []).map((post) => [post.id, post])), [allPosts])

  const [columns, setColumns] = useState<Columns>(() => toColumns(posts, statuses))
  const [activeId, setActiveId] = useState<string | null>(null)
  useEffect(() => { if (!activeId) setColumns(toColumns(posts, statuses)) }, [posts, statuses, activeId])

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Toque: segurar 220ms para arrastar; arrastar rápido continua rolando a tela.
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  )

  const findColumn = (id: string): Status | undefined => {
    if (id.startsWith("col:")) return id.slice(4) as Status
    return (Object.keys(columns) as Status[]).find((status) => columns[status].includes(id))
  }

  const onDragStart = ({ active }: DragStartEvent) => { setActiveId(String(active.id)); haptic(10) }

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return
    const from = findColumn(String(active.id))
    const to = findColumn(String(over.id))
    if (!from || !to || from === to) return
    setColumns((current) => {
      const target = current[to]
      const overIndex = target.indexOf(String(over.id))
      const index = overIndex === -1 ? target.length : overIndex
      return { ...current, [from]: current[from].filter((id) => id !== active.id), [to]: [...target.slice(0, index), String(active.id), ...target.slice(index)] }
    })
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const id = String(active.id)
    setActiveId(null)
    if (!over) return
    const status = findColumn(id)
    if (!status) return
    let ids = columns[status]
    const overIndex = ids.indexOf(String(over.id))
    const fromIndex = ids.indexOf(id)
    if (overIndex !== -1 && overIndex !== fromIndex) {
      ids = [...ids]
      ids.splice(fromIndex, 1)
      ids.splice(overIndex, 0, id)
    }
    const post = byId.get(id)
    if (!post) return
    if (post.status === status && ids.join() === toColumns(posts, statuses)[status].join()) return
    if (status === "agendado" && !post.scheduled_at) {
      setColumns(toColumns(posts, statuses))
      toast("Defina a data para agendar.")
      openEditor(id, { status: "agendado" })
      return
    }
    // Os posts escondidos pelo filtro mantêm a ordem, depois dos visíveis.
    const hidden = (allPosts ?? []).filter((p) => p.status === status && !ids.includes(p.id)).sort((a, b) => a.position - b.position).map((p) => p.id)
    haptic(8)
    reorder.mutate({ status, ids: [...ids, ...hidden] }, {
      onSuccess: () => { if (post.status !== status) toast.success(`“${post.title}” → ${STATUS_LABEL[status]}`) },
      onError: (error) => toast.error(error.message),
    })
  }

  const activePost = activeId ? byId.get(activeId) : undefined

  if (isLoading) return <BoardSkeleton />
  if (!allPosts?.length) {
    return (
      <EmptyState icon={<Lightbulb />} title="Nenhum post ainda" action={<Button variant="primary" onClick={() => openEditor(null)}><Plus /> Criar a primeira</Button>}>
        Explica a ideia pro patinho. Se ele entender, vira pauta. Você também pode transformar uma novidade em post ou pedir ao assistente: “use a pauta_da_semana do Conteúdo Lenke”.
      </EmptyState>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <Filters archived={archived} onArchived={setArchived} />
      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
        {mobile ? <MobileBoard statuses={statuses} columns={columns} byId={byId} /> : (
          <div className="-mx-6 flex min-h-0 flex-1 gap-3 overflow-x-auto px-6 pb-4">
            {statuses.map((status) => <Column key={status} status={status} ids={columns[status] ?? []} byId={byId} />)}
          </div>
        )}
        <DragOverlay dropAnimation={{ duration: 220, easing: "cubic-bezier(.22,1,.36,1)" }}>
          {activePost ? <PostCard post={activePost} overlay /> : null}
        </DragOverlay>
      </DndContext>
    </div>
  )
}

function Column({ status, ids, byId }: { status: Status; ids: string[]; byId: Map<string, Post> }) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${status}` })
  const { openEditor } = useApp()
  return (
    <section className={cn("glass-thin flex max-h-[calc(100dvh-var(--bar-h)-120px)] min-w-[248px] flex-1 flex-col rounded-xl transition-shadow duration-150", isOver && "ring-2 ring-accent/50")}>
      <header className="flex h-11 shrink-0 items-center gap-2 px-3.5">
        <StatusDot color={STATUS_COLOR[status]} className="size-2.5" />
        <h3 className="flex-1 text-[13px] font-semibold">{STATUS_LABEL[status]}</h3>
        <span className="font-mono text-[12px] text-ink-3 tabular-nums">{ids.length}</span>
        {status === "ideia" ? <Button size="icon-sm" variant="ghost" aria-label="Nova ideia" onClick={() => openEditor(null, { status })}><Plus /></Button> : null}
      </header>
      <SortableContext id={status} items={ids} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="flex min-h-24 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2">
          {ids.map((id) => { const post = byId.get(id); return post ? <SortablePostCard key={id} post={post} /> : null })}
          {ids.length === 0 ? <div className="grid flex-1 place-items-center rounded-lg border border-dashed border-line py-6 text-[12px] text-ink-4">Solte aqui</div> : null}
        </div>
      </SortableContext>
    </section>
  )
}

/** Celular: uma coluna por vez, escolhida em chips de status que quebram linha (sem rolagem lateral). */
function MobileBoard({ statuses, columns, byId }: { statuses: Status[]; columns: Columns; byId: Map<string, Post> }) {
  const [status, setStatus] = useState<Status>("ideia")
  const ids = columns[status] ?? []
  return (
    <>
      <div className="grid grid-cols-3 gap-1.5">
        {statuses.map((s) => (
          <button key={s} onClick={() => { haptic(); setStatus(s) }} className={cn("tactile relative flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-none px-2 text-[13px] font-medium", s === status ? "text-white" : "bg-surface text-ink-2 ring-1 ring-line-subtle")}>
            {s === status ? <motion.span layoutId="mobile-status" transition={MOTION.springTab} className="absolute inset-0 rounded-none bg-ink-1 dark:bg-accent" /> : null}
            <span className="relative flex items-center gap-1.5">
              <StatusDot color={STATUS_COLOR[s]} />{STATUS_LABEL[s]}
              <span className={cn("font-mono text-[12px] tabular-nums", s === status ? "text-white/70" : "text-ink-3")}>{columns[s]?.length ?? 0}</span>
            </span>
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={status} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.16, ease: MOTION.smoothEase }}>
          <SortableContext id={status} items={ids} strategy={verticalListSortingStrategy}>
            <div className="flex flex-col gap-2.5">
              {ids.map((id) => { const post = byId.get(id); return post ? <SortablePostCard key={id} post={post} /> : null })}
            </div>
          </SortableContext>
          {ids.length === 0 ? <p className="py-12 text-center text-[14px] text-ink-3">Nada em {STATUS_LABEL[status].toLowerCase()}.</p> : <p className="pt-4 text-center text-[12px] text-ink-4">Segure um cartão para reordenar · ⋯ para mover</p>}
        </motion.div>
      </AnimatePresence>
    </>
  )
}

function BoardSkeleton() {
  return <div className="flex gap-3">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-72 min-w-[248px] flex-1 rounded-xl" />)}</div>
}
