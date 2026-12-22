import { Check, Copy, Download, Plus, RefreshCw, Rss, Share, SquarePlus, Trash2 } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"

import { ThemeSwitch } from "@/components/Shell"
import { Button } from "@/components/ui/button"
import { Input, Textarea } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { SectionLabel, Spinner, StatusDot, Switch } from "@/components/ui/misc"
import { useDeletePillar, useOverview, usePillars, useProfile, useSaveProfile, useSavePillar, useSourceActions, useSources } from "@/lib/api"
import { useInstall } from "@/lib/hooks"
import { setPrefs, usePrefs } from "@/lib/prefs"
import { STATUSES, STATUS_COLOR, STATUS_LABEL, type Pillar } from "@/lib/types"
import { applyUpdate, checkForUpdate, hasUpdate, useUpdate } from "@/lib/update"
import { cn, fmtRelative } from "@/lib/utils"

const card = "rounded-xl bg-surface p-4 shadow-xs ring-1 ring-line-subtle md:p-5"

export function Strategy() {
  const { data: overview } = useOverview()
  const published30 = overview?.publicados_30_dias.reduce((sum, row) => sum + row.total, 0) ?? 0
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
        {STATUSES.filter((s) => s !== "arquivado").map((status) => (
          <div key={status} className="panel p-3">
            <div className="font-display text-[26px] leading-none font-bold tabular-nums">{overview?.por_status[status] ?? "–"}</div>
            <div className="mt-1.5 flex items-center gap-1.5 text-[12px] text-ink-3"><StatusDot color={STATUS_COLOR[status]} />{STATUS_LABEL[status]}</div>
          </div>
        ))}
        <div className="rounded-lg bg-accent-soft p-3"><div className="font-display text-[26px] leading-none font-bold text-accent-text tabular-nums">{published30}</div><div className="mt-1.5 text-[12px] text-accent-text">publicados em 30 dias</div></div>
        <div className="max-sm:hidden rounded-lg bg-ai-soft p-3 sm:max-lg:hidden"><div className="font-display text-[26px] leading-none font-bold text-ai-text tabular-nums">{overview?.novidades_nao_lidas_7_dias ?? "–"}</div><div className="mt-1.5 text-[12px] text-ai-text">novidades em 7 dias</div></div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6"><ProfileEditor /><Connector /></div>
        <div className="flex flex-col gap-6"><Pillars /><Sources /><Preferences /></div>
      </div>
    </div>
  )
}

function ProfileEditor() {
  const { data } = useProfile()
  const save = useSaveProfile()
  const [text, setText] = useState("")
  useEffect(() => { if (data) setText(data.content) }, [data])
  const dirty = data && text !== data.content
  return (
    <section>
      <SectionLabel>Perfil editorial</SectionLabel>
      <div className={card}>
        <p className="mb-3 text-[13px] text-ink-3">O assistente lê este texto antes de criar qualquer conteúdo: voz, público, estrutura de reel e regras.</p>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} minRows={14} className="font-mono text-[13px]" />
        <div className="mt-3 flex items-center justify-end gap-3">
          {data ? <span className="text-[12px] text-ink-3">Salvo {fmtRelative(data.updated_at)}</span> : null}
          <Button variant="primary" disabled={!dirty || save.isPending} onClick={() => save.mutate(text, { onSuccess: () => toast.success("Perfil salvo") })}>{save.isPending ? <Spinner /> : <Check />} Salvar perfil</Button>
        </div>
      </div>
    </section>
  )
}

function Pillars() {
  const { data } = usePillars()
  const [name, setName] = useState("")
  const save = useSavePillar()
  return (
    <section>
      <SectionLabel>Pilares de conteúdo</SectionLabel>
      <div className="overflow-hidden panel">
        {data?.map((pillar) => <PillarRow key={pillar.id} pillar={pillar} />)}
        <form className="flex gap-2 p-3" onSubmit={(e) => { e.preventDefault(); if (name.trim()) save.mutate({ name }, { onSuccess: () => { setName(""); toast.success("Pilar criado") } }) }}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Novo pilar" />
          <Button type="submit" variant="tinted" disabled={!name.trim()}><Plus /> Adicionar</Button>
        </form>
      </div>
    </section>
  )
}

function PillarRow({ pillar }: { pillar: Pillar }) {
  const save = useSavePillar()
  const remove = useDeletePillar()
  const [draft, setDraft] = useState(pillar)
  useEffect(() => setDraft(pillar), [pillar])
  const dirty = draft.name !== pillar.name || draft.description !== pillar.description || draft.color !== pillar.color
  return (
    <div className="flex items-start gap-3 border-b border-line-subtle p-3">
      <label className="relative mt-1 size-7 shrink-0 cursor-pointer overflow-hidden rounded-none ring-2 ring-surface shadow-sm" style={{ background: draft.color }}>
        <input type="color" value={draft.color} onChange={(e) => setDraft({ ...draft, color: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Cor do pilar" />
      </label>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="bg-transparent text-[15px] font-semibold outline-none" />
        <input value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="Descrição" className="bg-transparent text-[13px] text-ink-3 outline-none" />
      </div>
      <Badge size="sm" className="mt-1 font-mono">{pillar.posts}</Badge>
      {dirty ? <Button size="sm" variant="primary" onClick={() => save.mutate(draft, { onSuccess: () => toast.success("Pilar salvo") })}>Salvar</Button>
        : <Button size="icon-sm" variant="ghost" aria-label="Apagar pilar" onClick={() => { if (confirm(`Apagar o pilar "${pillar.name}"? Os posts ficam sem pilar.`)) remove.mutate(pillar.id) }}><Trash2 /></Button>}
    </div>
  )
}

function Sources() {
  const { data } = useSources()
  const { add, toggle, remove } = useSourceActions()
  const [name, setName] = useState("")
  const [url, setUrl] = useState("")
  return (
    <section>
      <SectionLabel>Fontes de novidades</SectionLabel>
      <div className="overflow-hidden panel">
        {data?.map((source) => (
          <div key={source.id} className="group flex items-center gap-3 border-b border-line-subtle px-3 py-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-sm bg-ai-soft text-ai-text"><Rss className="size-4" /></span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-medium">{source.name}{source.kind === "x" ? " · 𝕏" : ""}</div>
              <div className={cn("truncate text-[12px]", source.last_error ? "text-danger" : "text-ink-3")}>{source.last_error ? `Erro: ${source.last_error}` : `${source.items} itens · ${source.last_fetched_at ? `coletado ${fmtRelative(source.last_fetched_at)}` : "ainda não coletado"}`}</div>
            </div>
            <Button size="icon-sm" variant="ghost" aria-label="Remover fonte" className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100" onClick={() => { if (confirm(`Remover "${source.name}"?`)) remove.mutate(source.id) }}><Trash2 /></Button>
            <Switch checked={source.active} onChange={(active) => toggle.mutate({ id: source.id, active })} label={`Ativar ${source.name}`} />
          </div>
        ))}
        <form className="flex flex-col gap-2 p-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); add.mutate({ name, url }, { onSuccess: () => { setName(""); setUrl(""); toast.success("Fonte adicionada e coletada") }, onError: (err) => toast.error(err.message) }) }}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome" className="sm:w-36" />
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="URL do feed RSS/Atom" type="url" required />
          <Button type="submit" variant="tinted" disabled={add.isPending}>{add.isPending ? <Spinner /> : <Plus />} Adicionar</Button>
        </form>
      </div>
      <p className="px-1 pt-2 text-[12px] text-ink-3">Perfis ou listas do X entram como feed RSS (gerado no rss.app, por exemplo).</p>
    </section>
  )
}

function Connector() {
  const url = `${location.origin}/mcp`
  const [copied, setCopied] = useState(false)
  return (
    <section>
      <SectionLabel>Conector MCP</SectionLabel>
      <div className={cn(card, "bg-[linear-gradient(135deg,var(--ai-soft),transparent_60%)]")}>
        <p className="text-[14px] text-ink-2">Use esta URL como <strong>conector personalizado</strong> no Muse (Meta), no Claude ou no ChatGPT. O login é o mesmo deste app.</p>
        <div className="mt-3 flex items-center gap-2 rounded-md bg-surface-2 p-1.5 pl-3 ring-1 ring-line-subtle">
          <code className="min-w-0 flex-1 truncate font-mono text-[13px] text-ai-text">{url}</code>
          <Button size="sm" variant="ai" onClick={() => { navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>{copied ? <Check /> : <Copy />}{copied ? "Copiado" : "Copiar"}</Button>
        </div>
        <ul className="mt-3 grid gap-1 text-[13px] text-ink-3 sm:grid-cols-2">
          <li>• “Use a pauta_da_semana do Conteúdo Lenke”</li>
          <li>• “Crie um reel sobre a novidade X com olhar crítico”</li>
          <li>• “Mova o post Y para edição e agende sexta 19h”</li>
          <li>• “Registre 12 mil views no reel de ontem”</li>
        </ul>
      </div>
    </section>
  )
}

function Preferences() {
  const prefs = usePrefs()
  const { canPrompt, standalone, ios, install } = useInstall()
  return (
    <section>
      <SectionLabel>Preferências</SectionLabel>
      <div className="overflow-hidden panel">
        <div className="flex items-center gap-3 border-b border-line-subtle px-4 py-3"><span className="flex-1 text-[15px]">Tema</span><div className="w-36"><ThemeSwitch /></div></div>
        <div className="flex items-center gap-3 border-b border-line-subtle px-4 py-3"><span className="flex-1 text-[15px]">Reduzir movimento</span><Switch checked={prefs.reducedMotion} onChange={(value) => setPrefs({ reducedMotion: value })} label="Reduzir movimento" /></div>
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="flex-1"><span className="block text-[15px]">App instalado</span><span className="block text-[12px] text-ink-3">{standalone ? "Você está usando o app." : ios ? <>No Safari, toque em <Share className="inline size-3.5" /> e depois em “Adicionar à Tela de Início” <SquarePlus className="inline size-3.5" />.</> : canPrompt ? "Instale para abrir em tela cheia e usar offline." : "Abra no Chrome, Edge ou Safari para instalar."}</span></span>
          {canPrompt && !standalone ? <Button variant="primary" size="sm" onClick={() => install()}><Download /> Instalar</Button> : standalone ? <Badge tone="success"><Check /> Instalado</Badge> : null}
        </div>
        <VersionRow />
      </div>
    </section>
  )
}

function VersionRow() {
  const { ready, latest, applying } = useUpdate()
  const [checking, setChecking] = useState(false)
  const check = async () => {
    setChecking(true)
    const reached = await checkForUpdate()
    setChecking(false)
    if (!reached) toast.error("Não deu para procurar atualização agora.")
    else if (hasUpdate()) toast("Baixando a versão nova…")
    else toast.success("Você está na versão mais recente.")
  }
  return (
    <div className="flex items-center gap-3 border-t border-line-subtle px-4 py-3">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px]">Versão</span>
        <span className="block font-mono text-[12px] text-ink-3">{__APP_VERSION__}</span>
        {ready ? <span className="block text-[12px] text-duck-text">Atualização disponível{latest ? <>: <span className="font-mono">{latest}</span></> : null}</span> : null}
      </span>
      {ready ? <Button variant="primary" size="sm" disabled={applying} onClick={applyUpdate}>{applying ? <Spinner /> : <Download />} Atualizar</Button>
        : <Button size="sm" disabled={checking} onClick={check}>{checking ? <Spinner /> : <RefreshCw />} Procurar</Button>}
    </div>
  )
}
