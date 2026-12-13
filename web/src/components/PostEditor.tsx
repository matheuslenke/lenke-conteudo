import { Check, ChevronDown, ClipboardCopy, ExternalLink, History, Sparkles, Trash2 } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"

import { useDeletePost, usePillars, usePost, usePostHistory, useSavePost } from "@/lib/api"
import { MOTION } from "@/lib/motion"
import { useApp } from "@/lib/store"
import { FORMATS, FORMAT_LABEL, METRIC_LABEL, PLATFORM_LABEL, STATUSES, STATUS_COLOR, STATUS_LABEL, type MetricKey, type Post } from "@/lib/types"
import { cn, fmtShort, fromLocalInput, toLocalInput } from "@/lib/utils"

import { FORMAT_ICON, InstagramIcon, LinkedinIcon } from "./icons"
import { Button } from "./ui/button"
import { Field, Input, Textarea } from "./ui/input"
import { Kbd, Spinner, StatusDot } from "./ui/misc"
import { Segmented } from "./ui/segmented"
import { Select } from "./ui/select"
import { Sheet } from "./ui/sheet"

type Draft = {
  title: string; status: Post["status"]; platform: Post["platform"]; format: Post["format"]; pillar_id: string
  scheduled_at: string; published_at: string; published_url: string
  hook: string; critical_angle: string; script: string; caption: string; cta: string; hashtags: string; notes: string; source_urls: string
  metrics: Post["metrics"]
}

const EMPTY: Draft = { title: "", status: "ideia", platform: "instagram", format: "reel", pillar_id: "", scheduled_at: "", published_at: "", published_url: "", hook: "", critical_angle: "", script: "", caption: "", cta: "", hashtags: "", notes: "", source_urls: "", metrics: {} }

function toDraft(post?: Partial<Post>): Draft {
  if (!post) return EMPTY
  return {
    ...EMPTY,
    ...Object.fromEntries(Object.entries(post).filter(([, v]) => v !== null && v !== undefined)),
    pillar_id: post.pillar_id ?? "",
    scheduled_at: toLocalInput(post.scheduled_at), published_at: toLocalInput(post.published_at), published_url: post.published_url ?? "",
    hashtags: (post.hashtags ?? []).join(" "), source_urls: (post.source_urls ?? []).join("\n"), metrics: post.metrics ?? {},
  } as Draft
}

const CAPTION_LIMIT = { instagram: 2200, linkedin: 3000, ambos: 2200 }

export function PostEditor() {
  const { editor, closeEditor } = useApp()
  const id = editor?.id ?? null
  const { data: post, isLoading } = usePost(id)
  const { data: pillars } = usePillars()
  const save = useSavePost()
  const remove = useDeletePost()
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [base, setBase] = useState<Draft>(EMPTY)

  useEffect(() => {
    if (!editor) return
    if (editor.id && !post) return
    const initial = toDraft(editor.id ? { ...post, ...editor.defaults } : editor.defaults)
    setDraft(initial)
    setBase(editor.id ? toDraft(post) : initial)
  }, [editor, post])

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(base) || (!id && draft.title.trim() !== ""), [draft, base, id])
  const set = <K extends keyof Draft>(key: K) => (value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const bind = (key: keyof Draft) => ({ value: draft[key] as string, onChange: (e: { target: { value: string } }) => set(key)(e.target.value as never) })

  const close = (force = false) => {
    if (!force && dirty && !confirm("Descartar as alterações?")) return
    closeEditor()
  }

  const submit = () => {
    if (!draft.title.trim()) { toast.error("Dê um título ao post."); return }
    if (draft.status === "agendado" && !draft.scheduled_at) { toast.error("Para agendar, escolha a data."); return }
    save.mutate({
      id: id ?? undefined,
      title: draft.title, status: draft.status, platform: draft.platform, format: draft.format, pillar_id: draft.pillar_id || null,
      scheduled_at: fromLocalInput(draft.scheduled_at), published_at: fromLocalInput(draft.published_at), published_url: draft.published_url || null,
      hook: draft.hook, critical_angle: draft.critical_angle, script: draft.script, caption: draft.caption, cta: draft.cta, notes: draft.notes,
      hashtags: draft.hashtags, source_urls: draft.source_urls.split(/\s+/).filter(Boolean), metrics: draft.metrics,
    }, {
      onSuccess: () => { toast.success(id ? "Post salvo" : "Post criado"); closeEditor() },
      onError: (error) => toast.error(error.message),
    })
  }

  // ⌘/Ctrl + Enter salva.
  useEffect(() => {
    if (!editor) return
    const onKey = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key === "Enter") { event.preventDefault(); submit() } }
    addEventListener("keydown", onKey)
    return () => removeEventListener("keydown", onKey)
  })

  const copyCaption = async () => {
    await navigator.clipboard.writeText([draft.caption.trim(), draft.cta.trim(), draft.hashtags.trim()].filter(Boolean).join("\n\n"))
    toast.success("Legenda + CTA + hashtags copiados")
  }

  const limit = CAPTION_LIMIT[draft.platform]
  const FormatIcon = FORMAT_ICON[draft.format]

  return (
    <Sheet
      open={Boolean(editor)}
      onOpenChange={(open) => { if (!open) close() }}
      title={id ? "Editar post" : "Novo post"}
      description="Editar post"
      width={560}
      headerActions={post?.created_by === "mcp" ? <span className="hidden items-center gap-1 rounded-none bg-ai-soft px-2 py-0.5 text-[11px] font-semibold text-ai-text sm:inline-flex"><Sparkles className="size-3" />Criado pelo assistente</span> : null}
      footer={<>
        {id ? <Button variant="ghost" className="text-danger" onClick={() => { if (confirm("Excluir este post de vez? Para tirar do quadro, use Arquivado.")) remove.mutate(id, { onSuccess: () => { toast.success("Post excluído"); closeEditor() } }) }}><Trash2 /><span className="max-sm:hidden">Excluir</span></Button> : null}
        <span className="flex-1" />
        <Button variant="ghost" onClick={copyCaption} disabled={!draft.caption}><ClipboardCopy /><span className="max-sm:hidden">Copiar legenda</span></Button>
        <Button variant="primary" onClick={submit} disabled={save.isPending || (!dirty && Boolean(id))}>{save.isPending ? <Spinner /> : <Check />} Salvar <Kbd className="bg-white/15 text-white/80 ring-0 max-md:hidden">⌘↵</Kbd></Button>
      </>}
    >
      {id && isLoading ? <div className="flex flex-col gap-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-16" />)}</div> : (
        <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); submit() }}>
          <textarea {...bind("title")} placeholder="Título do post" rows={1} autoFocus={!id} className="w-full resize-none bg-transparent font-display text-[24px] leading-tight font-bold tracking-[var(--tracking-display)] outline-none placeholder:text-ink-4 [field-sizing:content]" />

          <div className="grid grid-cols-2 gap-3">
            <Field label="Status">
              <Select value={draft.status} onChange={set("status") as (v: string) => void} options={STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s], icon: <StatusDot color={STATUS_COLOR[s]} /> }))} />
            </Field>
            <Field label="Formato">
              <Select value={draft.format} onChange={set("format") as (v: string) => void} options={FORMATS.map((f) => { const Icon = FORMAT_ICON[f]; return { value: f, label: FORMAT_LABEL[f], icon: <Icon className="size-4" /> } })} />
            </Field>
            <Field label="Plataforma" className="col-span-2">
              <Segmented value={draft.platform} onChange={set("platform")} className="w-full" options={[
                { value: "instagram", label: <><InstagramIcon className="size-4" />Instagram</> },
                { value: "linkedin", label: <><LinkedinIcon className="size-4" />LinkedIn</> },
                { value: "ambos", label: PLATFORM_LABEL.ambos },
              ]} />
            </Field>
            <Field label="Pilar">
              <Select value={draft.pillar_id || "none"} onChange={(v) => set("pillar_id")(v === "none" ? "" : v)} options={[{ value: "none", label: "Sem pilar" }, ...(pillars ?? []).map((p) => ({ value: p.id, label: p.name, icon: <StatusDot color={p.color} /> }))]} />
            </Field>
            <Field label="Agendado para">
              <Input type="datetime-local" {...bind("scheduled_at")} />
            </Field>
          </div>

          <Field label="Gancho" hint="3 primeiros segundos">
            <Textarea {...bind("hook")} minRows={2} placeholder="Todo mundo comemorou o lançamento. Mas ninguém olhou o preço…" />
          </Field>
          <Field label="Ângulo crítico" hint="hype × realidade, riscos, custo">
            <Textarea {...bind("critical_angle")} minRows={2} className="bg-accent-soft/60 ring-accent/20" placeholder="O que ninguém está dizendo?" />
          </Field>
          <Field label={draft.format === "carrossel" ? "Slides" : draft.format === "reel" || draft.format === "video" ? "Roteiro" : "Texto"} hint={<span className="inline-flex items-center gap-1"><FormatIcon className="size-3" />markdown</span>}>
            <Textarea {...bind("script")} minRows={7} className="font-mono text-[13px]" />
          </Field>
          <Field label="Legenda" hint={<span className={cn("font-mono", draft.caption.length > limit && "text-danger")}>{draft.caption.length}/{limit}</span>}>
            <Textarea {...bind("caption")} minRows={4} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="CTA"><Input {...bind("cta")} placeholder="Comenta o que você acha 👇" /></Field>
            <Field label="Hashtags"><Input {...bind("hashtags")} placeholder="#ia #techlead" /></Field>
          </div>
          <Field label="Fontes" hint="uma URL por linha">
            <Textarea {...bind("source_urls")} minRows={2} className="font-mono text-[12px]" />
          </Field>
          {draft.source_urls.trim() ? (
            <div className="-mt-3 flex flex-wrap gap-1.5">
              {draft.source_urls.split(/\s+/).filter(Boolean).map((url) => { let host = url; try { host = new URL(url).hostname.replace(/^www\./, "") } catch { /* texto livre */ } return <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-none bg-ai-soft px-2 py-0.5 text-[12px] text-ai-text hover:underline"><ExternalLink className="size-3" />{host}</a> })}
            </div>
          ) : null}
          <Field label="Notas" hint="b-roll, referências, edição"><Textarea {...bind("notes")} minRows={2} /></Field>

          <Disclosure title="Publicação e métricas" defaultOpen={draft.status === "publicado"}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="URL publicada"><Input type="url" {...bind("published_url")} placeholder="https://instagram.com/p/…" /></Field>
              <Field label="Publicado em"><Input type="datetime-local" {...bind("published_at")} /></Field>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(Object.keys(METRIC_LABEL) as MetricKey[]).map((key) => (
                <Field key={key} label={METRIC_LABEL[key]}>
                  <Input type="number" min={0} inputMode="numeric" className="font-mono" value={draft.metrics[key] ?? ""} onChange={(e) => setDraft((d) => { const metrics = { ...d.metrics }; if (e.target.value === "") delete metrics[key]; else metrics[key] = Number(e.target.value); return { ...d, metrics } })} />
                </Field>
              ))}
            </div>
          </Disclosure>
          {id ? <HistoryList id={id} /> : null}
        </form>
      )}
    </Sheet>
  )
}

/** Acordeão com altura automática (ease suave, sem mola). */
function Disclosure({ title, children, defaultOpen = false, icon }: { title: string; children: React.ReactNode; defaultOpen?: boolean; icon?: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="rounded-lg ring-1 ring-line-subtle">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[13px] font-semibold text-ink-2">
        {icon}{title}<ChevronDown className={cn("ml-auto size-4 text-ink-3 transition-transform duration-200", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: MOTION.smoothEase }} className="overflow-hidden">
            <div className="px-3 pb-3">{children}</div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

function HistoryList({ id }: { id: string }) {
  const { data } = usePostHistory(id)
  if (!data?.length) return null
  return (
    <Disclosure title={`Histórico · ${data.length}`} icon={<History className="size-4 text-ink-3" />}>
      <ol className="relative ml-1 border-l border-line pl-4">
        {data.map((event, i) => (
          <li key={i} className="relative pb-2.5 text-[13px] last:pb-0">
            <span className="absolute top-1.5 -left-[21px] size-2 rounded-none ring-2 ring-surface" style={{ background: event.actor === "mcp" ? "var(--ai)" : "var(--ink-4)" }} />
            <span className="text-ink-2">{event.kind === "status" && event.detail.de && event.detail.para ? <>{STATUS_LABEL[event.detail.de]} → <strong>{STATUS_LABEL[event.detail.para]}</strong></> : event.kind === "criado" ? "Criado" : event.kind}</span>
            <span className="ml-2 font-mono text-[11px] text-ink-3">{fmtShort(event.created_at)} · {event.actor === "mcp" ? "assistente" : "web"}</span>
          </li>
        ))}
      </ol>
    </Disclosure>
  )
}
