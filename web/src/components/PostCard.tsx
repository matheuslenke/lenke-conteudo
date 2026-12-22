import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { Archive, ArrowRightLeft, CalendarClock, Copy, Ellipsis, Eye, ScrollText, Sparkles, Trash2 } from "lucide-react"
import { motion } from "motion/react"
import type { CSSProperties } from "react"
import { toast } from "sonner"

import { useDeletePost, useReorder, useSavePost } from "@/lib/api"
import { MOTION } from "@/lib/motion"
import { useApp } from "@/lib/store"
import { FORMAT_LABEL, PLATFORM_LABEL, SPOKEN_FORMATS, STATUSES, STATUS_COLOR, STATUS_LABEL, type Post, type Status } from "@/lib/types"
import { cn, compact, fmtShort, haptic } from "@/lib/utils"

import { FORMAT_ICON, PlatformIcon } from "./icons"
import { Button } from "./ui/button"
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuSub, MenuSubContent, MenuSubTrigger, MenuTrigger } from "./ui/menu"
import { StatusDot } from "./ui/misc"

interface CardProps { post: Post; dragging?: boolean; overlay?: boolean; showStatus?: boolean; className?: string; style?: CSSProperties }

/** Cartão de post. As ações secundárias ficam num menu que aparece no hover/foco (sempre visível no toque). */
export function PostCard({ post, dragging, overlay, showStatus, className, style }: CardProps) {
  const { openEditor, openPrompter } = useApp()
  const FormatIcon = FORMAT_ICON[post.format]
  const when = post.status === "publicado" ? post.published_at : post.scheduled_at
  const late = post.scheduled_at && post.status !== "publicado" && new Date(post.scheduled_at) < new Date()
  const previews = post.media ?? []

  return (
    <motion.article
      transition={{ duration: 0.12, ease: MOTION.smoothEase }}
      whileHover={overlay || dragging ? undefined : { x: -1, y: -1 }}
      onClick={() => openEditor(post.id)}
      onKeyDown={(event) => { if (event.key === "Enter") openEditor(post.id) }}
      tabIndex={0}
      style={style}
      className={cn(
        "group relative flex cursor-pointer flex-col gap-2 overflow-hidden bg-surface p-3 pl-4 text-left shadow-[2px_2px_0_var(--shadow-ink)] ring-1 ring-line ring-inset outline-none transition-[box-shadow,opacity] duration-150 hover:shadow-[4px_4px_0_var(--shadow-ink)] hover:ring-line-strong focus-visible:ring-2 focus-visible:ring-accent-ring",
        dragging && "opacity-35",
        overlay && "rotate-[1.5deg] cursor-grabbing shadow-[6px_6px_0_var(--amarelo)] ring-accent",
        className,
      )}
    >
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: post.pillar_color ?? "transparent" }} aria-hidden />
      <div className="flex items-start gap-2">
        <h4 className="min-w-0 flex-1 text-[14px] leading-snug font-semibold text-ink-1">{post.title}</h4>
        <CardMenu post={post} />
      </div>
      {previews.length ? (
        <div className="relative overflow-hidden border border-line bg-[#07070b]">
          <img src={previews[0].url} alt={`Capa de ${post.title}`} className="h-32 w-full object-cover object-top" loading="lazy" />
          <span className="absolute right-1.5 bottom-1.5 bg-[#07070b]/90 px-1.5 py-0.5 font-pixel text-[10px] text-amarelo uppercase">
            {previews.length} {post.format === "story" ? "frames" : "slides"}
          </span>
        </div>
      ) : null}
      {post.hook ? <p className="line-clamp-2 text-[13px] leading-snug text-ink-3">{post.hook}</p> : null}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-3">
        {showStatus ? <span className="inline-flex items-center gap-1 font-medium text-ink-2"><StatusDot color={STATUS_COLOR[post.status]} />{STATUS_LABEL[post.status]}</span> : null}
        <span className="inline-flex items-center gap-1" title={PLATFORM_LABEL[post.platform]}><PlatformIcon platform={post.platform} className="size-3.5" /></span>
        <span className="inline-flex items-center gap-1"><FormatIcon className="size-3.5" />{FORMAT_LABEL[post.format]}</span>
        {when ? <span className={cn("inline-flex items-center gap-1 font-mono", late && "text-danger")}><CalendarClock className="size-3.5" />{fmtShort(when)}</span> : null}
        {post.metrics?.visualizacoes ? <span className="inline-flex items-center gap-1 font-mono"><Eye className="size-3.5" />{compact(post.metrics.visualizacoes)}</span> : null}
        {post.created_by === "mcp" ? <span className="inline-flex items-center gap-1 bg-ai-soft px-1.5 py-0.5 font-pixel text-[10px] text-ai-text uppercase" title="Criado pelo assistente via MCP"><Sparkles className="size-3" />IA</span> : null}
      </div>
      {post.script.trim() && SPOKEN_FORMATS.includes(post.format) ? (
        <Button size="sm" className="self-start pointer-coarse:h-11 pointer-coarse:px-3.5" onClick={(event) => { event.stopPropagation(); openPrompter(post) }} onKeyDown={(event) => event.stopPropagation()}><ScrollText /> Teleprompter</Button>
      ) : null}
    </motion.article>
  )
}

function CardMenu({ post }: { post: Post }) {
  const save = useSavePost()
  const reorder = useReorder()
  const remove = useDeletePost()
  const { openEditor } = useApp()

  const move = (status: Status) => {
    haptic()
    if (status === "agendado" && !post.scheduled_at) { toast("Defina a data para agendar."); openEditor(post.id, { status: "agendado" }); return }
    reorder.mutate({ status, ids: [post.id] }, { onSuccess: () => toast.success(`Movido para ${STATUS_LABEL[status]}`), onError: (error) => toast.error(error.message) })
  }
  const duplicate = () => {
    const { id: _id, pillar_name: _n, pillar_color: _c, created_at: _a, updated_at: _u, created_by: _b, media: _m, ...rest } = post
    save.mutate({ ...rest, title: `${post.title} (cópia)`, status: "ideia", scheduled_at: null, published_at: null, published_url: null, metrics: {} }, { onSuccess: () => toast.success("Post duplicado") })
  }

  return (
    <Menu>
      <MenuTrigger asChild>
        <button onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()} aria-label="Ações" className="-m-1 grid size-7 shrink-0 place-items-center text-ink-3 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-sunken hover:text-ink-1 data-[state=open]:opacity-100 pointer-coarse:opacity-100">
          <Ellipsis className="size-4" />
        </button>
      </MenuTrigger>
      <MenuContent>
        <MenuSub>
          <MenuSubTrigger><ArrowRightLeft /> Mover para</MenuSubTrigger>
          <MenuSubContent>
            {STATUSES.filter((status) => status !== post.status).map((status) => (
              <MenuItem key={status} onSelect={() => move(status)}><StatusDot color={STATUS_COLOR[status]} /> {STATUS_LABEL[status]}</MenuItem>
            ))}
          </MenuSubContent>
        </MenuSub>
        <MenuItem onSelect={() => openEditor(post.id)}><CalendarClock /> Agendar…</MenuItem>
        <MenuItem onSelect={duplicate}><Copy /> Duplicar</MenuItem>
        <MenuSeparator />
        {post.status !== "arquivado" ? <MenuItem onSelect={() => move("arquivado")}><Archive /> Arquivar</MenuItem> : null}
        <MenuItem destructive onSelect={() => { if (confirm(`Excluir "${post.title}" de vez?`)) remove.mutate(post.id, { onSuccess: () => toast.success("Post excluído") }) }}><Trash2 /> Excluir</MenuItem>
      </MenuContent>
    </Menu>
  )
}

/** Versão arrastável (dnd-kit). */
export function SortablePostCard({ post, showStatus }: { post: Post; showStatus?: boolean }) {
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: post.id, data: { status: post.status } })
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} {...listeners} className="touch-manipulation">
      <PostCard post={post} dragging={isDragging} showStatus={showStatus} />
    </div>
  )
}
