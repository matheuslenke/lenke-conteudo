import { ArrowLeft, ArrowRight, Bookmark, Check, ChevronDown, ChevronLeft, ChevronRight, ClipboardCopy, Download, ExternalLink, Film, Heart, History, Image as ImageIcon, Maximize2, MessageCircle, ScrollText, Send, Sparkles, Trash2, Upload, X } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"

import { useDeletePost, useDeletePostMedia, usePillars, usePost, usePostHistory, useReorderPostMedia, useSavePost, useUploadPostMedia } from "@/lib/api"
import { MOTION } from "@/lib/motion"
import { useApp } from "@/lib/store"
import { FORMATS, FORMAT_LABEL, METRIC_LABEL, PLATFORM_LABEL, SPOKEN_FORMATS, STATUSES, STATUS_COLOR, STATUS_LABEL, type MetricKey, type Post, type PostMedia } from "@/lib/types"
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
  const { editor, closeEditor, openPrompter } = useApp()
  const id = editor?.id ?? null
  const { data: post, isLoading } = usePost(id)
  const { data: pillars } = usePillars()
  const save = useSavePost()
  const remove = useDeletePost()
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [base, setBase] = useState<Draft>(EMPTY)
  const [sendingToStudio, setSendingToStudio] = useState(false)
  const initializedFor = useRef<{ editor: typeof editor; postId: string | null } | null>(null)

  useEffect(() => {
    if (!editor) { initializedFor.current = null; return }
    if (editor.id && !post) return
    if (initializedFor.current?.editor === editor && initializedFor.current?.postId === (post?.id ?? null)) {
      // O post chegou mais novo do servidor (ex.: editado pelo assistente): atualiza só os campos que não foram mexidos aqui.
      if (!post) return
      const fresh = toDraft(post)
      const untouched = (current: Draft, key: keyof Draft) => JSON.stringify(current[key]) === JSON.stringify(base[key])
      setDraft((current) => Object.fromEntries(Object.entries(fresh).map(([key, value]) => [key, untouched(current, key as keyof Draft) ? value : current[key as keyof Draft]])) as Draft)
      setBase(fresh)
      return
    }
    initializedFor.current = { editor, postId: post?.id ?? null }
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

  const sendToStudio = async () => {
    if (!draft.title.trim()) { toast.error("Dê um título ao post antes de enviar para o Studio."); return }
    setSendingToStudio(true)
    try {
      const pillar = pillars?.find((p) => p.id === draft.pillar_id)
      const res = await fetch("https://studio.prontera.tech/api/projects/from-spec", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draft.title,
          hook: draft.hook,
          script: draft.script || draft.caption,
          cta: draft.cta,
          format: draft.format,
          platform: draft.platform,
          pillarName: pillar?.name,
          pillarColor: pillar?.color,
        }),
      })
      if (!res.ok) throw new Error(res.status === 401 ? "Faça login novamente para sincronizar com o Studio." : "Não foi possível criar o projeto no Studio.")
      const data = (await res.json()) as { url: string }
      toast.success("Projeto criado no Studio!")
      window.open(data.url, "_blank", "noopener,noreferrer")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar para o Studio")
    } finally {
      setSendingToStudio(false)
    }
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
        <Button variant="ghost" onClick={sendToStudio} disabled={sendingToStudio || !draft.title.trim()}>{sendingToStudio ? <Spinner /> : <Film />}<span className="max-sm:hidden">Criar no Studio</span></Button>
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

          <VisualPreview postId={id} media={post?.media ?? []} format={draft.format} caption={draft.caption} cta={draft.cta} hashtags={draft.hashtags} />

          <Field label="Gancho" hint="3 primeiros segundos">
            <Textarea {...bind("hook")} minRows={2} placeholder="Todo mundo comemorou o lançamento. Mas ninguém olhou o preço…" />
          </Field>
          <Field label="Ângulo crítico" hint="hype × realidade, riscos, custo">
            <Textarea {...bind("critical_angle")} minRows={2} className="bg-accent-soft/60 ring-accent/20" placeholder="O que ninguém está dizendo?" />
          </Field>
          <Field label={draft.format === "carrossel" ? "Slides" : draft.format === "reel" || draft.format === "video" ? "Roteiro" : "Texto"} hint={<span className="inline-flex items-center gap-1"><FormatIcon className="size-3" />markdown</span>}>
            <Textarea {...bind("script")} minRows={7} className="font-mono text-[13px]" />
          </Field>
          {draft.script.trim() && SPOKEN_FORMATS.includes(draft.format) ? <Button className="-mt-2 self-start" onClick={() => {
            const saved = draft.script === base.script && draft.notes === base.notes
            openPrompter({ id: saved ? id : null, title: draft.title, script: draft.script, notes: draft.notes, updated_at: saved ? post?.updated_at : undefined })
          }}><ScrollText /> Abrir no teleprompter</Button> : null}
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
          <Field label="Notas" hint="observações, b-roll, ideias de edição"><Textarea {...bind("notes")} minRows={2} /></Field>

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

/** Prévia visual estilo Instagram (Feed 4:5 ou Stories 9:16), upload de prints/peças e lightbox tela cheia. */
function VisualPreview({ postId, media, format, caption, cta, hashtags }: { postId: string | null; media: PostMedia[]; format: Post["format"]; caption: string; cta: string; hashtags: string }) {
  const upload = useUploadPostMedia()
  const remove = useDeletePostMedia()
  const reorder = useReorderPostMedia()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [index, setIndex] = useState(0)
  const [lightbox, setLightbox] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [uploadingCount, setUploadingCount] = useState(0)

  useEffect(() => {
    setIndex((prev) => (media.length ? Math.min(prev, media.length - 1) : 0))
  }, [media.length])

  const uploadFiles = useCallback(async (files: FileList | File[]) => {
    if (!postId) return
    const list = Array.from(files).filter((file) => file.type.startsWith("image/"))
    if (!list.length) { toast.error("Selecione arquivos de imagem (PNG, JPG, WebP ou GIF)."); return }
    setUploadingCount((c) => c + list.length)
    let added = 0
    for (const file of list) {
      try {
        await upload.mutateAsync({ postId, file })
        added += 1
      } catch (error) {
        toast.error(error instanceof Error ? error.message : `Falha ao enviar ${file.name}`)
      } finally {
        setUploadingCount((c) => Math.max(0, c - 1))
      }
    }
    if (added > 0) {
      toast.success(added === 1 ? "Imagem anexada ao post" : `${added} imagens anexadas ao post`)
      setIndex(media.length + added - 1)
    }
  }, [postId, upload, media.length])

  // Permite colar um print direto da área de transferência (Ctrl+V / Cmd+V).
  useEffect(() => {
    if (!postId) return
    const onPaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items
      if (!items) return
      const images: File[] = []
      for (const item of items) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const file = item.getAsFile()
          if (file) images.push(file)
        }
      }
      if (!images.length) return
      event.preventDefault()
      void uploadFiles(images)
    }
    addEventListener("paste", onPaste)
    return () => removeEventListener("paste", onPaste)
  }, [postId, uploadFiles])

  if (!postId) {
    return (
      <div className="flex items-center gap-2 border border-dashed border-line bg-surface-2/60 px-3 py-2.5 text-[12px] text-ink-3">
        <ImageIcon className="size-4 shrink-0" />
        <span>Peças e prints: salve o post primeiro para anexar imagens.</span>
      </div>
    )
  }

  const onDrop = (event: React.DragEvent) => {
    event.preventDefault()
    setDragOver(false)
    if (event.dataTransfer.files?.length) void uploadFiles(event.dataTransfer.files)
  }

  const fileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept="image/png,image/jpeg,image/webp,image/gif"
      multiple
      className="hidden"
      onChange={(e) => {
        if (e.target.files?.length) void uploadFiles(e.target.files)
        e.target.value = ""
      }}
    />
  )

  if (!media.length) {
    return (
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 border border-dashed p-3 transition-colors",
          dragOver ? "border-amarelo bg-accent-soft/40" : "border-line bg-surface-2/60",
        )}
      >
        {fileInput}
        <div className="flex items-center gap-2 text-[12px] text-ink-2">
          <ImageIcon className="size-4 shrink-0 text-ink-3" />
          <span>{uploadingCount > 0 ? "Enviando imagem…" : "Peças e prints · arraste, cole (Ctrl+V) ou anexe"}</span>
        </div>
        <button
          type="button"
          disabled={uploadingCount > 0}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex h-7 items-center gap-1 border border-line bg-surface px-2.5 font-mono text-[11px] text-ink-1 hover:bg-sunken disabled:opacity-50"
        >
          {uploadingCount > 0 ? <Spinner /> : <Upload className="size-3" />} Anexar
        </button>
      </div>
    )
  }

  const safeIndex = Math.min(index, media.length - 1)
  const current = media[safeIndex]
  const isStory = format === "story"
  const prev = () => setIndex((i) => (i - 1 + media.length) % media.length)
  const next = () => setIndex((i) => (i + 1) % media.length)
  const fileName = current.filename || current.url.split("/").pop() || "peca.png"
  const previewCaption = [caption.trim(), cta.trim()].filter(Boolean).join(" ")

  const removeCurrent = () => {
    if (!confirm(`Remover "${fileName}" deste post?`)) return
    remove.mutate({ postId, mediaId: current.id }, {
      onSuccess: () => toast.success("Imagem removida do post"),
      onError: (error) => toast.error(error.message),
    })
  }

  const moveCurrent = (delta: -1 | 1) => {
    const target = safeIndex + delta
    if (target < 0 || target >= media.length) return
    const ids = media.map((m) => m.id)
    ;[ids[safeIndex], ids[target]] = [ids[target], ids[safeIndex]]
    setIndex(target)
    reorder.mutate({ postId, ids }, { onError: (error) => toast.error(error.message) })
  }

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
      className={cn(
        "flex flex-col gap-3 border bg-surface-2 p-3.5 shadow-[4px_4px_0_var(--shadow-ink)] transition-colors",
        dragOver ? "border-amarelo" : "border-line",
      )}
    >
      {fileInput}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-pixel text-[11px] text-duck-text uppercase">
          <ImageIcon className="size-3.5" /> {isStory ? "Prévia Stories · 9:16" : "Prévia Instagram · 4:5"} · {String(safeIndex + 1).padStart(2, "0")}/{String(media.length).padStart(2, "0")}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" disabled={uploadingCount > 0} onClick={() => fileInputRef.current?.click()} className="inline-flex h-7 items-center gap-1 border border-line bg-surface px-2 font-mono text-[11px] text-ink-2 hover:bg-sunken hover:text-ink-1 disabled:opacity-50">
            {uploadingCount > 0 ? <Spinner /> : <Upload className="size-3" />} Anexar
          </button>
          <button type="button" onClick={() => setLightbox(true)} className="inline-flex h-7 items-center gap-1 border border-line bg-surface px-2 font-mono text-[11px] text-ink-2 hover:bg-sunken hover:text-ink-1">
            <Maximize2 className="size-3" /> Ampliar
          </button>
          <a href={current.url} download={fileName} className="inline-flex h-7 items-center gap-1 border border-line bg-surface px-2 font-mono text-[11px] text-ai-text hover:underline">
            <Download className="size-3" /> Baixar
          </a>
          <button type="button" disabled={remove.isPending} onClick={removeCurrent} title="Remover esta imagem do post" className="inline-flex h-7 items-center gap-1 border border-line bg-surface px-2 font-mono text-[11px] text-danger hover:bg-sunken disabled:opacity-50">
            <Trash2 className="size-3" />
          </button>
        </div>
      </div>

      {isStory ? (
        /* ---------- Mockup Instagram Stories (9:16) ---------- */
        <div className="mx-auto w-full max-w-[290px] overflow-hidden border-2 border-line bg-[#07070b] shadow-[6px_6px_0_var(--preto)]">
          <div className="relative aspect-[9/16] w-full select-none">
            <img src={current.url} alt={`Story ${safeIndex + 1} de ${media.length}`} className="size-full object-cover" />
            {/* Barra de progresso dos stories */}
            <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex gap-1">
              {media.map((m, i) => (
                <span key={m.id} className="h-[3px] flex-1 bg-white/25">
                  <span className={cn("block h-full bg-white transition-all", i <= safeIndex ? "w-full" : "w-0")} />
                </span>
              ))}
            </div>
            {/* Cabeçalho @lenke.ai */}
            <div className="pointer-events-none absolute inset-x-3 top-5 flex items-center gap-2">
              <span className="grid size-6 place-items-center bg-[#c40e24] font-pixel text-[10px] text-[#ffd23f]">L</span>
              <span className="text-[12px] font-semibold text-white drop-shadow">lenke.ai</span>
              <span className="font-mono text-[10px] text-white/75">agora</span>
            </div>
            {/* Zonas clicáveis esquerda/direita estilo Stories */}
            <button type="button" onClick={prev} aria-label="Story anterior" className="absolute inset-y-12 left-0 w-1/3 cursor-pointer" />
            <button type="button" onClick={next} aria-label="Próximo story" className="absolute inset-y-12 right-0 w-1/3 cursor-pointer" />
            <button type="button" onClick={() => setLightbox(true)} aria-label="Ampliar story" className="absolute inset-y-12 left-1/3 w-1/3 cursor-zoom-in" />
          </div>
        </div>
      ) : (
        /* ---------- Mockup Instagram Feed Carrossel (4:5) ---------- */
        <div className="mx-auto w-full max-w-[390px] overflow-hidden border border-line bg-[#0b0b10] text-[#f4f6ff] shadow-[6px_6px_0_var(--preto)]">
          <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
            <div className="flex items-center gap-2">
              <span className="grid size-7 place-items-center bg-[#c40e24] font-pixel text-[11px] text-[#ffd23f]">L</span>
              <div className="leading-tight">
                <div className="text-[12.5px] font-semibold">lenke.ai</div>
                <div className="font-mono text-[10px] text-[#9aa3b8]">IA aplicada · sem hype</div>
              </div>
            </div>
            <span className="bg-white/10 px-2 py-0.5 font-mono text-[10px] text-white/90">{safeIndex + 1}/{media.length}</span>
          </div>

          <div className="relative aspect-[4/5] w-full bg-[#07070b] select-none">
            <img src={current.url} alt={`Slide ${safeIndex + 1} de ${media.length}`} onClick={() => setLightbox(true)} className="size-full cursor-zoom-in object-contain" />
            {media.length > 1 ? (
              <>
                <button type="button" onClick={prev} aria-label="Slide anterior" className="absolute top-1/2 left-2 grid size-8 -translate-y-1/2 place-items-center bg-[#07070b]/80 text-white ring-1 ring-white/20 hover:bg-[#07070b]">
                  <ChevronLeft className="size-4" />
                </button>
                <button type="button" onClick={next} aria-label="Próximo slide" className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center bg-[#07070b]/80 text-white ring-1 ring-white/20 hover:bg-[#07070b]">
                  <ChevronRight className="size-4" />
                </button>
              </>
            ) : null}
          </div>

          {/* Barra de ações + indicadores */}
          <div className="flex items-center justify-between px-3 pt-2.5 pb-1.5">
            <div className="flex items-center gap-3 text-white/90">
              <Heart className="size-4" />
              <MessageCircle className="size-4" />
              <Send className="size-4" />
            </div>
            {media.length > 1 ? (
              <div className="flex items-center gap-1">
                {media.map((m, i) => (
                  <button key={m.id} type="button" onClick={() => setIndex(i)} aria-label={`Ir para slide ${i + 1}`} className={cn("size-1.5 transition-colors", i === safeIndex ? "bg-[#00a3ff]" : "bg-white/25 hover:bg-white/50")} />
                ))}
              </div>
            ) : null}
            <Bookmark className="size-4 text-white/90" />
          </div>

          {/* Prévia da legenda */}
          {previewCaption ? (
            <div className="px-3 pb-3 text-[12px] leading-snug text-[#c3cadf]">
              <p className="line-clamp-3"><strong className="mr-1.5 font-semibold text-white">lenke.ai</strong>{previewCaption}</p>
              {hashtags.trim() ? <p className="mt-1 truncate font-mono text-[10.5px] text-[#8fd8ff]">{hashtags}</p> : null}
            </div>
          ) : null}
        </div>
      )}

      {/* Tira de miniaturas + reordenação */}
      {media.length > 1 ? (
        <div className="flex items-center gap-2">
          <div className="flex flex-1 gap-1.5 overflow-x-auto pb-0.5">
            {media.map((m, i) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setIndex(i)}
                className={cn(
                  "relative shrink-0 overflow-hidden border-2 bg-[#07070b] transition-opacity",
                  i === safeIndex ? "border-amarelo opacity-100" : "border-line opacity-60 hover:opacity-100",
                )}
              >
                <img src={m.url} alt={`Miniatura ${i + 1}`} className={cn("object-cover", isStory ? "h-16 w-9" : "h-14 w-11")} />
                <span className="absolute right-0.5 bottom-0.5 bg-[#07070b]/85 px-1 font-mono text-[9px] text-white">{i + 1}</span>
              </button>
            ))}
          </div>
          <div className="flex shrink-0 flex-col gap-1">
            <button type="button" disabled={safeIndex === 0 || reorder.isPending} onClick={() => moveCurrent(-1)} title="Mover para esquerda" aria-label="Mover para esquerda" className="grid size-6 place-items-center border border-line bg-surface text-ink-2 hover:bg-sunken hover:text-ink-1 disabled:opacity-35">
              <ArrowLeft className="size-3" />
            </button>
            <button type="button" disabled={safeIndex === media.length - 1 || reorder.isPending} onClick={() => moveCurrent(1)} title="Mover para direita" aria-label="Mover para direita" className="grid size-6 place-items-center border border-line bg-surface text-ink-2 hover:bg-sunken hover:text-ink-1 disabled:opacity-35">
              <ArrowRight className="size-3" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Lightbox tela cheia */}
      {lightbox ? (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#07070b]/92 p-4 backdrop-blur-sm" onClick={() => setLightbox(false)}>
          <div className="mb-3 flex w-full max-w-3xl items-center justify-between text-white" onClick={(e) => e.stopPropagation()}>
            <span className="font-pixel text-[12px] text-[#ffd23f] uppercase">{String(safeIndex + 1).padStart(2, "0")} / {String(media.length).padStart(2, "0")} · {fileName}</span>
            <div className="flex items-center gap-2">
              <a href={current.url} download={fileName} className="inline-flex h-8 items-center gap-1.5 border border-white/20 bg-[#12121a] px-2.5 font-mono text-[11px] text-[#8fd8ff] hover:bg-[#1e1e2a]">
                <Download className="size-3.5" /> Baixar
              </a>
              <button type="button" onClick={() => setLightbox(false)} aria-label="Fechar" className="grid size-8 place-items-center border border-white/20 bg-[#12121a] text-white hover:bg-[#1e1e2a]">
                <X className="size-4" />
              </button>
            </div>
          </div>
          <div className="relative flex max-h-[82vh] items-center justify-center" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={prev} aria-label="Anterior" className="mr-3 grid size-10 shrink-0 place-items-center border border-white/20 bg-[#12121a] text-white hover:bg-[#1e1e2a]">
              <ChevronLeft className="size-5" />
            </button>
            <img src={current.url} alt={`Slide ${safeIndex + 1}`} className="max-h-[82vh] max-w-[78vw] border border-white/15 object-contain shadow-[8px_8px_0_#000]" />
            <button type="button" onClick={next} aria-label="Próximo" className="ml-3 grid size-10 shrink-0 place-items-center border border-white/20 bg-[#12121a] text-white hover:bg-[#1e1e2a]">
              <ChevronRight className="size-5" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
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
