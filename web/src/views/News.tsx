import { ArrowUpRight, Lightbulb, Newspaper, RefreshCw, Star, StarOff, X } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { useMemo, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { EmptyState, Spinner } from "@/components/ui/misc"
import { Segmented } from "@/components/ui/segmented"
import { Select } from "@/components/ui/select"
import { useIsMobile } from "@/lib/hooks"
import { useNews, useNewsAction, useNewsToIdea, useRefreshNews } from "@/lib/api"
import { MOTION } from "@/lib/motion"
import { useApp } from "@/lib/store"
import type { NewsItem, NewsStatus } from "@/lib/types"
import { cn, fmtRelative, haptic } from "@/lib/utils"

export function News() {
  const [status, setStatus] = useState<NewsStatus | "">("")
  const [text, setText] = useState("")
  const [source, setSource] = useState("")
  const { data, isLoading } = useNews(status)
  const refresh = useRefreshNews()
  const isMobile = useIsMobile()
  const sources = useMemo(() => [...new Set((data ?? []).map((item) => item.source ?? "—"))].sort(), [data])
  const items = useMemo(() => {
    const needle = text.trim().toLowerCase()
    return (data ?? []).filter((item) => (!source || item.source === source) && (!needle || `${item.title} ${item.summary}`.toLowerCase().includes(needle)))
  }, [data, text, source])

  const onRefresh = () => refresh.mutate(undefined, {
    onSuccess: (results) => {
      const added = results.reduce((sum, r) => sum + (r.novos ?? 0), 0)
      const errors = results.filter((r) => r.erro).length
      toast.success(added ? `${added} novidades novas` : "Nada novo por enquanto", { description: errors ? `${errors} fontes com erro — veja em Estratégia.` : undefined })
    },
    onError: (error) => toast.error(error.message),
  })

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented className="max-md:w-full" value={status || "todas"} onChange={(v) => setStatus(v === "todas" ? "" : (v as NewsStatus))} options={[{ value: "todas", label: "Novas" }, { value: "salvo", label: "Salvas" }, { value: "usado", label: "Usadas" }, { value: "descartado", label: "Descartadas" }]} />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Filtrar" className="h-9 min-w-0 flex-1 rounded-none bg-sunken/70 px-3 text-[14px] outline-none placeholder:text-ink-3 focus:bg-surface focus:ring-2 focus:ring-accent sm:max-w-56" />
        <Button variant="secondary" size="sm" onClick={onRefresh} disabled={refresh.isPending}>{refresh.isPending ? <Spinner className="size-3.5" /> : <RefreshCw />} Buscar agora</Button>
      </div>
      {isMobile ? (
        <Select ariaLabel="Fonte" value={source || "__todas"} onChange={(v) => setSource(v === "__todas" ? "" : v)} options={[{ value: "__todas", label: "Todas as fontes" }, ...sources.map((name) => ({ value: name, label: name }))]} />
      ) : <div className="flex flex-wrap gap-1.5">
        {["", ...sources].map((name) => (
          <button key={name || "all"} onClick={() => setSource(name)} className={cn("tactile h-7 shrink-0 rounded-none px-3 text-[12px] font-medium", source === name ? "bg-ink-1 text-surface dark:bg-accent dark:text-white" : "bg-surface text-ink-2 ring-1 ring-line-subtle hover:ring-line")}>{name || "Todas as fontes"}</button>
        ))}
      </div>}
      {isLoading ? <div className="flex flex-col gap-3">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28" />)}</div> : items.length ? (
        <motion.ul className="flex flex-col gap-2.5" initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.025 } } }}>
          <AnimatePresence initial={false}>
            {items.map((item) => <NewsRow key={item.id} item={item} />)}
          </AnimatePresence>
        </motion.ul>
      ) : (
        <EmptyState icon={<Newspaper />} variant="glasses" title="Nenhuma novidade" action={<Button variant="ai" onClick={onRefresh}><RefreshCw /> Buscar agora</Button>}>
          A coleta roda a cada 2 horas. Você também pode pedir ao assistente: “quais as novidades de IA hoje?”
        </EmptyState>
      )}
    </div>
  )
}

function NewsRow({ item }: { item: NewsItem }) {
  const action = useNewsAction()
  const toIdea = useNewsToIdea()
  const { openEditor } = useApp()
  const set = (status: NewsStatus) => { haptic(); action.mutate({ id: item.id, status }, { onError: (e) => toast.error(e.message) }) }
  const makeIdea = () => toIdea.mutate(item.id, { onSuccess: (post) => { toast.success("Virou ideia no quadro", { action: { label: "Abrir", onClick: () => openEditor(post.id) } }) }, onError: (e) => toast.error(e.message) })

  return (
    <motion.li
      layout="position"
      variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}
      exit={{ opacity: 0, x: -24, transition: { duration: 0.16, ease: MOTION.exitEase } }}
      transition={{ duration: 0.2, ease: MOTION.smoothEase }}
      className={cn("group relative rounded-lg bg-surface p-4 shadow-xs ring-1 ring-line-subtle transition-shadow hover:shadow-md", item.status === "salvo" && "ring-sys-yellow/60", item.status === "usado" && "opacity-70")}
    >
      <div className="flex items-center gap-2 text-[12px] text-ink-3">
        <span className="font-semibold text-ai-text">{item.source ?? "—"}</span>
        <span className="font-mono">{fmtRelative(item.published_at ?? item.fetched_at)}</span>
        {item.status === "salvo" ? <Star className="size-3.5 fill-sys-yellow text-sys-yellow" /> : null}
      </div>
      <a href={item.url} target="_blank" rel="noopener noreferrer" className="mt-1 flex items-start gap-1 text-[16px] leading-snug font-semibold text-ink-1 hover:text-accent-text">
        {item.title}<ArrowUpRight className="mt-0.5 size-4 shrink-0 text-ink-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </a>
      {item.summary ? <p className="mt-1.5 line-clamp-3 text-[14px] leading-relaxed text-ink-3">{item.summary}</p> : null}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {item.post_id ? <Button size="sm" variant="tinted" onClick={() => openEditor(item.post_id)}>Ver post</Button> : <Button size="sm" variant="primary" onClick={makeIdea} disabled={toIdea.isPending}><Lightbulb /> Virar ideia</Button>}
        {item.status === "salvo" ? <Button size="sm" variant="ghost" onClick={() => set("novo")}><StarOff /> Tirar</Button> : <Button size="sm" variant="ghost" onClick={() => set("salvo")}><Star /> Salvar</Button>}
        {item.status !== "descartado" ? <Button size="sm" variant="ghost" className="ml-auto text-ink-3" onClick={() => set("descartado")}><X /> Descartar</Button> : <Button size="sm" variant="ghost" className="ml-auto" onClick={() => set("novo")}>Restaurar</Button>}
      </div>
    </motion.li>
  )
}
