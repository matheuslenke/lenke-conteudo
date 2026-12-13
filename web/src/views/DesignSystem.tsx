import { Bell, Check, Lightbulb, Plus, Sparkles, Trash2 } from "lucide-react"
import { motion } from "motion/react"
import { useState, type ReactNode } from "react"
import { toast } from "sonner"

import { BrandMark } from "@/components/Shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, Input } from "@/components/ui/input"
import { Emblem, Kbd, SectionLabel, StatusDot, Switch } from "@/components/ui/misc"
import { Segmented } from "@/components/ui/segmented"
import { MOTION } from "@/lib/motion"
import { STATUSES, STATUS_COLOR, STATUS_LABEL } from "@/lib/types"

const PALETTE: { group: string; note: string; swatches: { name: string; token: string; text?: string }[] }[] = [
  { group: "Iris — marca", note: "Acento único: ≤10% da tela, uma ação principal por tela.", swatches: [
    { name: "Iris 50", token: "--iris-50" }, { name: "Iris 100", token: "--iris-100" }, { name: "Iris 300", token: "--iris-300" }, { name: "Iris 400", token: "--iris-400", text: "acento no escuro" },
    { name: "Iris 500", token: "--iris-500" }, { name: "Iris 600", token: "--iris-600", text: "acento · 6.2:1" }, { name: "Iris 700", token: "--iris-700" }, { name: "Iris 800", token: "--iris-800" },
  ] },
  { group: "Semânticas", note: "Teal marca tudo que vem do assistente (MCP); vermelho só para destruir.", swatches: [
    { name: "Acento", token: "--accent" }, { name: "Acento suave", token: "--accent-soft" }, { name: "IA / automação", token: "--ai" }, { name: "IA suave", token: "--ai-soft" },
    { name: "Perigo", token: "--danger" }, { name: "Sucesso", token: "--success-text" }, { name: "Aviso", token: "--warning-text" }, { name: "Info", token: "--info-text" },
  ] },
  { group: "Neutros e superfícies", note: "70% da tela. Grouped background da Apple + manchas de aurora atrás do vidro.", swatches: [
    { name: "Fundo", token: "--bg" }, { name: "Superfície", token: "--surface" }, { name: "Superfície 2", token: "--surface-2" }, { name: "Superfície 3", token: "--surface-3" },
    { name: "Tinta 1", token: "--ink-1" }, { name: "Tinta 2", token: "--ink-2" }, { name: "Tinta 3", token: "--ink-3" }, { name: "Linha", token: "--line" },
  ] },
  { group: "Cores de sistema (estado)", note: "Só para codificar estado, nunca decoração.", swatches: [
    { name: "Blue", token: "--sys-blue" }, { name: "Green", token: "--sys-green" }, { name: "Orange", token: "--sys-orange" }, { name: "Yellow", token: "--sys-yellow" },
    { name: "Red", token: "--sys-red" }, { name: "Pink", token: "--sys-pink" }, { name: "Indigo", token: "--sys-indigo" }, { name: "Gray", token: "--sys-gray" },
  ] },
]

const TYPE: { name: string; size: string; weight: number; sample: string; mono?: boolean }[] = [
  { name: "Large Title", size: "34px", weight: 700, sample: "Pauta da semana" },
  { name: "Title 1", size: "28px", weight: 700, sample: "Reels com olhar crítico" },
  { name: "Title 2", size: "22px", weight: 700, sample: "Benchmark não é produção" },
  { name: "Headline", size: "17px", weight: 600, sample: "Gancho nos 3 primeiros segundos" },
  { name: "Body", size: "15px", weight: 400, sample: "Todo mundo comemorou o lançamento. Mas ninguém olhou o custo por token em produção." },
  { name: "Footnote", size: "13px", weight: 400, sample: "Criado pelo assistente · há 5 min" },
  { name: "Caption", size: "11px", weight: 600, sample: "SEÇÃO · RÓTULO" },
  { name: "Mono", size: "12px", weight: 500, sample: "18/12 19:00 · 12,4 mil views · /mcp", mono: true },
]

function Block({ title, children, note }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div><SectionLabel className="px-0">{title}</SectionLabel>{note ? <p className="text-[13px] text-ink-3">{note}</p> : null}</div>
      {children}
    </section>
  )
}

export function DesignSystem() {
  const [segment, setSegment] = useState("quadro")
  const [on, setOn] = useState(true)
  const [replay, setReplay] = useState(0)
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 pb-10">
      <div className="relative overflow-hidden rounded-2xl p-6 text-white md:p-10" style={{ background: "radial-gradient(120% 140% at 0% 0%, #9a7dff 0%, #6538f0 45%, #2a1380 100%)" }}>
        <div className="absolute -right-10 -bottom-16 size-72 rounded-full bg-[#30b0c7]/40 blur-3xl" />
        <div className="relative flex flex-col gap-4">
          <BrandMark size={52} />
          <h2 className="font-display text-[40px] leading-[1.05] font-extrabold tracking-[var(--tracking-display)] md:text-[56px]">Lenke Glass</h2>
          <p className="max-w-xl text-[16px] text-white/80">Design system do Conteúdo Lenke. Apple Human Interface Guidelines + vidro: o vidro fica no “chrome” (barras, sidebar, folhas, menus) e o conteúdo em superfícies sólidas e legíveis. Duas velocidades de movimento: molas para objetos táteis, ease suave para layout.</p>
          <div className="flex flex-wrap gap-2 text-[12px]">
            {["70% neutros", "20% tinta e estrutura", "≤10% acento Iris", "WCAG AA nos dois temas", "Alvos de 44pt no toque"].map((t) => <span key={t} className="rounded-full bg-white/15 px-3 py-1 backdrop-blur">{t}</span>)}
          </div>
        </div>
      </div>

      {PALETTE.map(({ group, note, swatches }) => (
        <Block key={group} title={group} note={note}>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
            {swatches.map(({ name, token, text }) => (
              <div key={token} className="overflow-hidden rounded-lg bg-surface ring-1 ring-line-subtle">
                <div className="h-16 ring-1 ring-black/5 ring-inset" style={{ background: `var(${token})` }} />
                <div className="p-2"><div className="text-[12px] font-semibold">{name}</div><div className="font-mono text-[10px] text-ink-3">{token}</div>{text ? <div className="text-[10px] text-ink-3">{text}</div> : null}</div>
              </div>
            ))}
          </div>
        </Block>
      ))}

      <Block title="Status do fluxo" note="Cada etapa tem uma cor de sistema; aparece como ponto, barra lateral ou faixa.">
        <div className="flex flex-wrap gap-2">{STATUSES.map((s) => <span key={s} className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-[13px] ring-1 ring-line-subtle"><StatusDot color={STATUS_COLOR[s]} />{STATUS_LABEL[s]}</span>)}</div>
      </Block>

      <Block title="Materiais" note="Ultra-thin a thick, com blur 24px + saturação 180% e realce de 1px no topo. Respeita “Reduzir transparência”.">
        <div className="relative grid grid-cols-2 gap-3 overflow-hidden rounded-xl p-5 md:grid-cols-4" style={{ background: "linear-gradient(120deg, #ff2d55, #7c5cff 40%, #30b0c7)" }}>
          {[["Ultra-thin", "var(--glass-ultrathin)"], ["Thin", "var(--glass-thin)"], ["Regular", "var(--glass-regular)"], ["Thick", "var(--glass-thick)"]].map(([name, bg]) => (
            <div key={name} className="flex h-28 items-end rounded-lg p-3 text-[13px] font-semibold" style={{ background: bg, backdropFilter: "blur(24px) saturate(180%)", WebkitBackdropFilter: "blur(24px) saturate(180%)", boxShadow: "inset 0 1px 0 var(--glass-edge), 0 0 0 1px var(--glass-stroke)" }}>{name}</div>
          ))}
        </div>
      </Block>

      <Block title="Tipografia" note="SF Pro no Apple (Inter/Segoe fora). Títulos com tracking negativo; mono para horários, números e IDs.">
        <div className="overflow-hidden rounded-xl bg-surface ring-1 ring-line-subtle">
          {TYPE.map(({ name, size, weight, sample, mono }) => (
            <div key={name} className="flex items-baseline gap-4 border-b border-line-subtle px-4 py-3 last:border-0">
              <span className="w-24 shrink-0 font-mono text-[11px] text-ink-3">{name}<br />{size}</span>
              <span className={mono ? "font-mono" : name.includes("Title") ? "font-display tracking-[var(--tracking-display)]" : ""} style={{ fontSize: size, fontWeight: weight, letterSpacing: name === "Caption" ? "0.06em" : undefined }}>{sample}</span>
            </div>
          ))}
        </div>
      </Block>

      <Block title="Raios concêntricos" note="6 · 8 · 12 · 16 · 22 · 28 · pílula. O raio interno = raio externo − padding.">
        <div className="flex flex-wrap items-end gap-3">{[["xs", 6], ["sm", 8], ["md", 12], ["lg", 16], ["xl", 22], ["2xl", 28], ["pill", 999]].map(([n, r]) => <div key={n} className="grid size-20 place-items-center bg-accent-soft font-mono text-[11px] text-accent-text ring-1 ring-accent/20" style={{ borderRadius: Number(r) }}>{n}</div>)}</div>
      </Block>

      <Block title="Botões" note="Pressionar escala para 0.97 com mola. Uma ação primária por tela.">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary"><Plus /> Novo post</Button>
          <Button variant="secondary">Secundário</Button>
          <Button variant="tinted">Tinted</Button>
          <Button variant="ai"><Sparkles /> Pedir ao assistente</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="plain">Plain</Button>
          <Button variant="destructive"><Trash2 /> Excluir</Button>
          <Button variant="secondary" size="icon" aria-label="Notificações"><Bell /></Button>
        </div>
      </Block>

      <Block title="Controles">
        <div className="flex flex-wrap items-center gap-4">
          <Segmented value={segment} onChange={setSegment} options={[{ value: "quadro", label: "Quadro" }, { value: "calendario", label: "Calendário" }, { value: "novidades", label: "Novidades", count: 12 }]} />
          <Switch checked={on} onChange={setOn} label="Exemplo" />
          <div className="flex gap-1.5"><Kbd>⌘</Kbd><Kbd>K</Kbd></div>
          <Field label="Campo" className="w-64"><Input placeholder="Placeholder" /></Field>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge>Neutro</Badge><Badge tone="accent">Acento</Badge><Badge tone="ai"><Sparkles />IA</Badge><Badge tone="success"><Check />Publicado</Badge><Badge tone="warning">Atrasado</Badge><Badge tone="danger">Erro</Badge><Badge tone="outline">Contorno</Badge>
        </div>
      </Block>

      <Block title="Movimento" note="Duas velocidades. Clique para repetir.">
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { name: "springPop", desc: "420 / 22 / .75 — popovers, toasts, cartões", t: MOTION.springPop },
            { name: "springTab", desc: "460 / 36 — indicadores deslizantes", t: MOTION.springTab },
            { name: "smoothEase", desc: "[.22, 1, .36, 1] 180ms — telas, folhas", t: { duration: 0.18, ease: MOTION.smoothEase } },
          ].map(({ name, desc, t }) => (
            <button key={name} onClick={() => setReplay((r) => r + 1)} className="tactile rounded-xl bg-surface p-4 text-left ring-1 ring-line-subtle">
              <div className="h-14 overflow-hidden rounded-md bg-sunken"><motion.div key={replay} initial={{ x: 0, scale: 0.6 }} animate={{ x: 120, scale: 1 }} transition={t} className="m-3 size-8 rounded-[10px] bg-accent shadow-accent" /></div>
              <div className="mt-3 font-mono text-[13px] font-semibold">{name}</div>
              <div className="text-[12px] text-ink-3">{desc}</div>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4">
          <span key={replay}><Emblem><Lightbulb /></Emblem></span>
          <Emblem color="var(--ai)"><Sparkles /></Emblem>
          <Button variant="secondary" onClick={() => toast.success("Post salvo", { description: "Arraste para o lado para dispensar." })}>Mostrar toast</Button>
        </div>
      </Block>
    </div>
  )
}
