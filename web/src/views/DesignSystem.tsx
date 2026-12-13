import { Bell, Check, Plus, Sparkles, Trash2 } from "lucide-react"
import { motion } from "motion/react"
import { useState, type ReactNode } from "react"
import { toast } from "sonner"

import { BrandMark } from "@/components/Shell"
import { Duck, DuckDrop, DuckPattern } from "@/components/Duck"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, Input } from "@/components/ui/input"
import { Emblem, Kbd, SectionLabel, Spinner, StatusDot, Switch } from "@/components/ui/misc"
import { Segmented } from "@/components/ui/segmented"
import { MOTION } from "@/lib/motion"
import { STATUSES, STATUS_COLOR, STATUS_LABEL } from "@/lib/types"
import { cn } from "@/lib/utils"

const BRAND: { name: string; hex: string; token: string; use: string; ink?: string }[] = [
  { name: "Preto", hex: "#07070B", token: "--preto", use: "Fundo do modo escuro, capas, terminal." },
  { name: "Grafite", hex: "#12121A", token: "--grafite", use: "Superfície sobre o preto: cards, painéis." },
  { name: "Grafite claro", hex: "#1E1E2A", token: "--grafite-claro", use: "Superfície elevada, hover." },
  { name: "Linha", hex: "#2A2A3A", token: "--linha-escura", use: "Contorno e sombra dura no escuro." },
  { name: "Vermelho neon", hex: "#FF2E3F", token: "--vermelho", use: "Palavra-chave, assinatura, ponto do lenke.ai." },
  { name: "Vermelho profundo", hex: "#C40E24", token: "--vermelho-profundo", use: "O vermelho da foto: CTA, item ativo, ícone." },
  { name: "Vermelho claro", hex: "#FF6B78", token: "--vermelho-claro", use: "Texto vermelho pequeno sobre preto (AA)." },
  { name: "Azul", hex: "#2E6BFF", token: "--azul", use: "Assistente/MCP no claro, agendado, foco." },
  { name: "Azul elétrico", hex: "#00A3FF", token: "--azul-eletrico", use: "Assistente/MCP no escuro, dado, foco." },
  { name: "Azul gelo", hex: "#8FD8FF", token: "--azul-gelo", use: "Texto azul pequeno sobre preto." },
  { name: "Amarelo patinho", hex: "#FFD23F", token: "--amarelo", use: "Patinho, sombra dura do CTA, seleção.", ink: "#07070B" },
  { name: "Amarelo sombra", hex: "#F0B41E", token: "--amarelo-sombra", use: "Asa do patinho, status Ideia no claro.", ink: "#07070B" },
  { name: "Âmbar", hex: "#8A5E00", token: "--ambar", use: "Amarelo que vira texto no claro (AA)." },
  { name: "Laranja bico", hex: "#FF8A3D", token: "--laranja", use: "Micro-acento: bico, status Produção.", ink: "#07070B" },
  { name: "Branco gelo", hex: "#F4F6FF", token: "--branco-gelo", use: "Texto no escuro, fundo do modo claro.", ink: "#07070B" },
  { name: "Cinza azulado", hex: "#9AA3B8", token: "--cinza", use: "Texto secundário e metadados no escuro.", ink: "#07070B" },
]

const ROLES: { name: string; token: string; note: string }[] = [
  { name: "accent", token: "--accent", note: "Vermelho manda: uma ação principal por tela" },
  { name: "accent-text", token: "--accent-text", note: "Vermelho como texto (muda por tema)" },
  { name: "ai", token: "--ai", note: "Azul apoia: assistente, MCP, dados" },
  { name: "ai-text", token: "--ai-text", note: "Azul como texto" },
  { name: "duck", token: "--duck", note: "Amarelo assina: selo, sombra dura" },
  { name: "duck-text", token: "--duck-text", note: "Rótulo pixel (amarelo/âmbar)" },
  { name: "danger", token: "--danger", note: "Destruir: tracejado, nunca CTA" },
  { name: "accent-ring", token: "--accent-ring", note: "Foco: sempre azul, 2px" },
]

const FAMILIES: { label: string; family: string; sample: ReactNode; className: string; note: string }[] = [
  { label: "Display · Sora 600–800", family: "var(--font-display)", sample: "Agente em produção", className: "font-display text-[26px] font-bold tracking-[var(--tracking-display)]", note: "Títulos de tela, ganchos, números grandes." },
  { label: "Texto · Inter 400–600", family: "var(--font-ui)", sample: "O custo real aparece no log, não no slide.", className: "text-[17px] font-medium", note: "Interface e corpo. Legível no celular." },
  { label: "Dado · JetBrains Mono", family: "var(--font-mono)", sample: "TER · QUI — 15/12 19:00", className: "font-mono text-[15px] tracking-[.04em]", note: "Datas, horários, métricas, rótulos de campo." },
  { label: "Pixel · Silkscreen", family: "var(--font-pixel)", sample: "Olhar crítico 01/06", className: "pixel-label text-[18px] text-duck-text", note: "Só rótulo curto: seção, tag, aba. Até 3 palavras." },
]

const SCALE: { name: string; spec: string; sample: string; className: string }[] = [
  { name: "Large title", spec: "Sora 700 · 34/41", sample: "Pauta da semana", className: "font-display text-[34px] leading-[41px] font-bold tracking-[var(--tracking-display)]" },
  { name: "Título", spec: "Sora 700 · 20/26", sample: "Permissão demais é o novo vazamento", className: "font-display text-[20px] leading-[26px] font-bold tracking-[var(--tracking-display)]" },
  { name: "Corpo", spec: "Inter 400 · 15/22", sample: "A conta fecha quando você mede retenção e custo por conversa, não quando o demo roda bonito.", className: "text-[15px] leading-[22px]" },
  { name: "Rótulo de campo", spec: "Mono 500 · 11.5 · caixa alta", sample: "Gancho · 3 primeiros segundos", className: "font-mono text-[11.5px] font-medium tracking-[.08em] uppercase" },
  { name: "Rótulo pixel", spec: "Silkscreen · 12–13", sample: "Novidades com olhar crítico", className: "pixel-label text-[12px] text-duck-text" },
]

function Section({ n, tag, title, lead, children }: { n: string; tag: string; title: string; lead?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex scroll-mt-20 flex-col gap-4" id={`ds-${n}`}>
      <header className="max-w-[72ch]">
        <SectionLabel className="px-0">{n} · {tag}</SectionLabel>
        <h2 className="font-display text-[26px] leading-[32px] font-bold tracking-[var(--tracking-display)] md:text-[30px] md:leading-[36px]">{title}</h2>
        {lead ? <p className="mt-2 text-[15px] leading-[23px] text-ink-3">{lead}</p> : null}
      </header>
      {children}
    </section>
  )
}

function Card({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("panel flex min-w-0 flex-col gap-3 p-4 md:p-5", className)}>
      {title ? <span className="pixel-label text-[11.5px] text-duck-text">{title}</span> : null}
      {children}
    </div>
  )
}

function copy(text: string, label: string) {
  navigator.clipboard?.writeText(text).then(() => toast.success(`${label} copiado`, { description: text }), () => toast(text))
}

export function DesignSystem() {
  const [segment, setSegment] = useState("quadro")
  const [on, setOn] = useState(true)
  const [replay, setReplay] = useState(0)
  const [scale, setScale] = useState<"1" | "2" | "3">("2")
  const [drift, setDrift] = useState(true)

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-14 pb-12">
      {/* ---------- Hero ---------- */}
      <div className="relative overflow-hidden bg-preto text-branco-gelo px-steps px-steps-lg">
        <DuckPattern tone="ink" opacity={0.08} drift style={{ ["--pattern-ink" as string]: "var(--branco-gelo)" }} />
        <div className="relative grid grid-cols-[minmax(0,1fr)] gap-8 p-5 md:grid-cols-[1.2fr_.8fr] md:items-center md:p-10">
          <div className="flex flex-col gap-4">
            <span className="pixel-label text-[12px] text-amarelo">Design system · @lenke.ai · v4</span>
            <h2 className="font-display text-[clamp(30px,9vw,38px)] leading-[1.06] font-bold tracking-[var(--tracking-display)] md:text-[54px]">
              <span className="text-vermelho">Pixel</span>, <span className="text-amarelo">patinho</span> e engenharia de verdade.
            </h2>
            <p className="max-w-xl text-[16px] leading-[25px] text-[#c3cadf]">Lenke Pixel é o design system da marca aplicado ao app: canto em degrau, sombra dura sem blur e o patinho revisor como assinatura. Nesta versão ganhou uma revoada de patinhos como textura, tokens por papel e regras de acessibilidade para tela.</p>
            <div className="flex flex-wrap gap-2">
              {["Vermelho manda", "Azul apoia", "Amarelo assina", "AA nos dois temas", "Toque ≥ 44px"].map((t) => (
                <span key={t} className="px-steps px-steps-sm bg-[#12121a] px-3 py-1.5 font-pixel text-[11px] text-[#c3cadf] uppercase">{t}</span>
              ))}
            </div>
          </div>
          <div className="flex items-end justify-center gap-6 md:justify-end">
            <DuckDrop width={120} />
            <DuckDrop variant="glasses" width={150} />
          </div>
        </div>
        <div className="dither dither-up relative" aria-hidden />
      </div>

      {/* ---------- 01 Conceito ---------- */}
      <Section n="01" tag="Conceito" title="Conceito do sistema" lead="A foto dá o vermelho e o preto. O azul é a segunda voz tech. O amarelo é o patinho de borracha do rubber duck debugging: antes de publicar, você explica o gancho para ele. Se a explicação não fecha, o roteiro volta.">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
          {[
            ["Vermelho manda, azul apoia, amarelo assina", "Vermelho é a ação principal e o item ativo. Azul é tudo que vem do assistente (MCP), dado e foco. Amarelo é o patinho, a sombra dura do CTA e o rótulo pixel."],
            ["Pixel com parcimônia", "Degrau, dithering e sombra dura são tempero de borda e canto. O centro da tela continua limpo: texto corrido nunca vai em fonte pixel nem sobre textura forte."],
            ["Preto de verdade", "Fundo #07070B e superfícies em grafite. É o escuro que faz vermelho, azul e amarelo acenderem como tela de arcade. O claro é a variante secundária."],
            ["Humor no mascote, seriedade no conteúdo", "O patinho aparece no vazio, no login e na marca. O gancho, o dado e a fonte continuam sérios, e é esse contraste que deixa a marca memorável."],
          ].map(([title, text]) => (
            <Card key={title}><h3 className="font-display text-[17px] font-semibold">{title}</h3><p className="text-[14px] leading-[21px] text-ink-3">{text}</p></Card>
          ))}
        </div>
      </Section>

      {/* ---------- 02 Cor ---------- */}
      <Section n="02" tag="Cor" title="Cor e tokens" lead="Toque numa amostra para copiar o hex. A paleta da marca é fixa; os papéis (accent, ai, duck…) trocam de valor entre claro e escuro para manter AA em texto pequeno.">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {BRAND.map(({ name, hex, token, use, ink }) => (
            <button key={token} onClick={() => copy(hex, name)} className="panel tactile group flex flex-col overflow-hidden text-left" aria-label={`Copiar ${name} ${hex}`}>
              <span className="flex h-16 items-end p-2" style={{ background: hex, boxShadow: "inset 0 -1px 0 var(--line)" }}>
                <span className="font-mono text-[10.5px] font-medium" style={{ color: ink ?? "#F4F6FF" }}>{hex}</span>
              </span>
              <span className="flex flex-col gap-0.5 p-2.5">
                <span className="text-[13px] font-semibold">{name}</span>
                <span className="text-[11.5px] leading-[16px] text-ink-3">{use}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="flex h-10 overflow-hidden ring-1 ring-line ring-inset" aria-label="Proporção de uso das cores">
          {[["Preto · base", 44, "var(--preto)", "#9aa3b8"], ["Grafite", 22, "var(--grafite-claro)", "#f4f6ff"], ["Vermelho", 18, "var(--vermelho-profundo)", "#fff"], ["Azul", 10, "var(--azul)", "#fff"], ["Am.", 6, "var(--amarelo)", "#07070b"]].map(([label, flex, bg, fg]) => (
            <div key={label as string} className="flex min-w-0 items-center justify-center overflow-hidden font-pixel text-[10px] whitespace-nowrap uppercase" style={{ flex: flex as number, background: bg as string, color: fg as string }}>{label}</div>
          ))}
        </div>
        <Card title="Papéis semânticos · use estes no código">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ROLES.map(({ name, token, note }) => (
              <div key={token} className="flex items-start gap-2.5">
                <span className="mt-0.5 size-8 shrink-0 ring-1 ring-line ring-inset" style={{ background: `var(${token})` }} />
                <span className="min-w-0"><span className="block font-mono text-[12px] font-medium">{name}</span><span className="block text-[11.5px] leading-[15px] text-ink-3">{note}</span></span>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Status do fluxo">
          <div className="flex flex-wrap gap-2">{STATUSES.map((s) => <Badge key={s} tone="pixel" size="lg"><StatusDot color={STATUS_COLOR[s]} />{STATUS_LABEL[s]}</Badge>)}</div>
          <p className="text-[13px] text-ink-3">Ideia amarelo · roteiro azul elétrico · produção laranja · edição rosa · agendado azul · publicado verde · arquivado cinza. A cor nunca anda sozinha: o rótulo sempre diz o status.</p>
        </Card>
      </Section>

      {/* ---------- 03 Tipografia ---------- */}
      <Section n="03" tag="Tipografia" title="Tipografia: leitura séria, rótulo pixel" lead="Sora afirma, Inter explica, JetBrains Mono registra o dado e Silkscreen só rotula. As quatro vêm empacotadas no app (funcionam offline no PWA).">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FAMILIES.map(({ label, sample, className, note }) => (
            <Card key={label} title={label}><p className={className}>{sample}</p><p className="text-[13px] text-ink-3">{note}</p></Card>
          ))}
        </div>
        <div className="panel overflow-hidden">
          {SCALE.map(({ name, spec, sample, className }) => (
            <div key={name} className="grid gap-1 border-b border-line-subtle px-4 py-3.5 last:border-0 md:grid-cols-[190px_1fr] md:items-baseline md:gap-6">
              <span className="text-ink-3"><b className="block font-display text-[14px] text-ink-1">{name}</b><span className="font-mono text-[11px] tracking-[.04em] uppercase">{spec}</span></span>
              <span className={cn("min-w-0 [overflow-wrap:anywhere]", className)}>{sample}</span>
            </div>
          ))}
        </div>
      </Section>

      {/* ---------- 04 Forma ---------- */}
      <Section n="04" tag="Forma" title="Forma: degrau e sombra dura" lead="Sem canto arredondado e sem brilho suave. Canto vivo na interface, degrau de pixel nos momentos de marca, sombra sólida deslocada e dithering dissolvendo nas bordas.">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-3">
          <Card title="Canto em degrau · px-steps">
            <div className="flex flex-wrap items-center gap-4 py-2">
              <span className="px-steps px-steps-sm grid h-14 w-20 place-items-center bg-vermelho-profundo font-pixel text-[11px] text-white">2px</span>
              <span className="px-steps grid h-14 w-20 place-items-center bg-azul font-pixel text-[11px] text-white">4px</span>
              <span className="px-steps px-steps-lg grid h-14 w-20 place-items-center bg-amarelo font-pixel text-[11px] text-preto">6px</span>
            </div>
            <p className="text-[13px] text-ink-3">Marca, emblema, hero, folha do celular e tags de marca. Cards e campos usam canto vivo: o recorte cortaria a sombra dura e o foco.</p>
          </Card>
          <Card title="Sombra dura · sem blur">
            <div className="flex flex-wrap items-center gap-5 py-2">
              <span className="grid h-14 w-20 place-items-center bg-vermelho-profundo font-pixel text-[11px] text-white shadow-[4px_4px_0_var(--amarelo)]">CTA</span>
              <span className="grid h-14 w-20 place-items-center bg-surface font-pixel text-[11px] ring-2 ring-ai ring-inset shadow-[4px_4px_0_var(--line)]">IA</span>
              <span className="panel grid h-14 w-20 place-items-center font-pixel text-[11px]">Painel</span>
            </div>
            <p className="text-[13px] text-ink-3">Amarelo atrás do vermelho, linha atrás do resto. No clique o objeto afunda 2px e a sombra encolhe, como botão de arcade.</p>
          </Card>
          <Card title="Dithering · só nas bordas">
            <div className="relative h-24 overflow-hidden bg-preto">
              <div className="dither absolute inset-x-0 top-0" />
              <div className="dither dither-up absolute inset-x-0 bottom-0" style={{ ["--dither-ink" as string]: "var(--amarelo)" }} />
              <span className="absolute inset-0 grid place-items-center pixel-label text-[11px] text-amarelo">Borda de seção</span>
            </div>
            <p className="text-[13px] text-ink-3">Xadrez de 8px dissolvendo na entrada e na saída de hero e capa. Nunca atrás de texto corrido.</p>
          </Card>
        </div>
      </Section>

      {/* ---------- 05 Mascote ---------- */}
      <Section n="05" tag="Mascote" title="Mascote: o patinho revisor" lead="Sprite oficial em 28×22, desenhado em grade: escala sem borrar. A variação de óculos é a versão apresentador, o Lenke. A padrão é o selo de revisão.">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-[1.1fr_.9fr]">
          <div className="relative overflow-hidden bg-vermelho-profundo p-6 text-white px-steps px-steps-lg">
            <span className="pixel-label text-[11.5px] text-amarelo">Sprite oficial · sobre o vermelho da foto</span>
            <div className="mt-5 flex flex-wrap items-end gap-8">
              <figure className="m-0 text-center"><Duck width={168} label="Patinho de borracha pixelado, versão padrão" /><figcaption className="mt-2 font-mono text-[11px] tracking-[.06em] text-[#ffd9dc] uppercase">Padrão</figcaption></figure>
              <figure className="m-0 text-center"><Duck variant="glasses" width={168} label="Patinho pixelado de óculos pretos" /><figcaption className="mt-2 font-mono text-[11px] tracking-[.06em] text-[#ffd9dc] uppercase">Óculos · o Lenke</figcaption></figure>
            </div>
            <div className="dither dither-up absolute inset-x-0 bottom-0 opacity-40" style={{ ["--dither-ink" as string]: "var(--preto)" }} aria-hidden />
          </div>
          <Card title="Tamanhos">
            <div className="flex flex-wrap items-end gap-5 py-2">
              {[112, 64, 36, 20].map((w) => <figure key={w} className="m-0 text-center"><Duck width={w} /><figcaption className="mt-1.5 font-mono text-[10.5px] text-ink-3">{w}px</figcaption></figure>)}
            </div>
            <p className="text-[13px] text-ink-3">Use larguras múltiplas de 28 (28, 56, 84, 112) para cada pixel cair inteiro na tela. Abaixo de 20px ele vira mancha: troque pelo quadrado amarelo de 8px.</p>
            <div className="flex items-center gap-4 pt-1"><BrandMark size={44} /><Emblem><Sparkles /></Emblem><Emblem color="var(--azul)"><Bell /></Emblem></div>
          </Card>
        </div>
      </Section>

      {/* ---------- 06 Pattern ---------- */}
      <Section n="06" tag="Pattern" title="Pattern: a revoada de patinhos" lead={<>Novo na v4. A revoada é a versão textura do mascote: patinhos tonais (uma cor só, em alfas) numa grade de tijolo. Contorno cheio, corpo translúcido, asa mais escura. Em cada ladrilho de 8 patinhos, um usa óculos: ache o Lenke.</>}>
        <div className="flex flex-wrap items-center gap-3">
          <Segmented size="sm" value={scale} onChange={setScale} options={[{ value: "1", label: "1×" }, { value: "2", label: "2× padrão" }, { value: "3", label: "3×" }]} />
          <label className="flex items-center gap-2 text-[13px] text-ink-2"><Switch checked={drift} onChange={setDrift} label="Animar revoada" /> Revoada andando</label>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
          {([
            { tone: "ink", bg: "var(--bg)", label: "Tonal · fundo do app", note: "Tinta do tema a 5%. É o fundo de todas as telas.", opacity: 0.08, fg: "var(--ink-1)" },
            { tone: "dark", bg: "var(--vermelho-profundo)", label: "Tonal · sobre vermelho", note: "Preto a 20%. Capa de série, login, banner.", opacity: 0.22, fg: "#fff" },
            { tone: "duck", bg: "var(--preto)", label: "Amarelo · sobre preto", note: "Amarelo a 45%. Hero e estado especial.", opacity: 0.45, fg: "var(--amarelo)" },
            { tone: "color", bg: "var(--preto)", label: "Sprite colorido", note: "Só momento de marca: 404, celebração, capa.", opacity: 0.9, fg: "#fff" },
          ] as const).map(({ tone, bg, label, note, opacity, fg }) => (
            <div key={tone} className="flex flex-col gap-2">
              <div className="relative h-44 overflow-hidden ring-1 ring-line ring-inset" style={{ background: bg }}>
                <DuckPattern tone={tone} scale={Number(scale) as 1 | 2 | 3} drift={drift} opacity={opacity} />
                <span className="absolute bottom-3 left-3 bg-preto/80 px-2 py-1 pixel-label text-[10.5px]" style={{ color: fg === "var(--ink-1)" ? "var(--branco-gelo)" : fg }}>{label}</span>
              </div>
              <p className="text-[13px] text-ink-3">{note}</p>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
          <Card title="Como usar">
            <pre className="bg-preto p-3 font-mono text-[12px] leading-[1.7] break-words whitespace-pre-wrap text-branco-gelo">
              <span className="text-amarelo">{"<"}DuckPattern</span>{' tone="dark" drift '}<span className="text-amarelo">{"/>"}</span>{"\n"}
              <span className="text-[#9aa3b8]">{"// ou em CSS:"}</span>{"\n"}
              <span className="text-azul-gelo">.duck-pattern</span>{"  "}<span className="text-[#9aa3b8]">{"→ máscara tonal, cor em --pattern-ink"}</span>{"\n"}
              <span className="text-azul-gelo">.duck-pattern-color</span>{"  "}<span className="text-[#9aa3b8]">{"→ sprite oficial"}</span>{"\n"}
              <span className="text-azul-gelo">.duck-drift</span>{"  "}<span className="text-[#9aa3b8]">{"→ anda em passos de sprite"}</span>
            </pre>
            <p className="text-[13px] text-ink-3">Ladrilho de 192×68 desenhado em pixel de 1px, exibido em 2× (pixel de 2px). Gerado de <span className="font-mono">scripts/ducks.ts</span> a partir do mesmo sprite do mascote.</p>
          </Card>
          <Card title="Regras da revoada">
            <ul className="flex list-none flex-col gap-2 p-0 text-[14px] leading-[21px] text-ink-2">
              {[
                ["Textura não é mascote.", "A regra de um patinho por peça vale para o sprite colorido. A revoada tonal é fundo e não conta."],
                ["Força baixa atrás de texto.", "No fundo do app, até 6%. Sobre cor sólida, até 22%. Texto corrido nunca em cima do sprite colorido."],
                ["Escala inteira.", "1×, 2× ou 3×. Escala quebrada borra o pixel."],
                ["Anda em passos, não desliza.", "A revoada se move em saltos de sprite e para quando o sistema pede menos movimento."],
                ["Some quando atrapalha.", "Com “reduzir transparência” ou “mais contraste” ligados, o pattern sai do fundo."],
              ].map(([b, t]) => <li key={b} className="flex gap-2.5"><span className="mt-[7px] size-2 shrink-0 bg-amarelo" /><span><strong className="text-ink-1">{b}</strong> {t}</span></li>)}
            </ul>
          </Card>
        </div>
      </Section>

      {/* ---------- 07 Componentes ---------- */}
      <Section n="07" tag="Componentes" title="Componentes vivos" lead="Tudo abaixo é o componente de verdade do app, com os tokens do tema atual.">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
          <Card title="Botões">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary"><Plus /> Novo post</Button>
              <Button variant="secondary">Secundário</Button>
              <Button variant="ai"><Sparkles /> Pedir ao assistente</Button>
              <Button variant="tinted">Tinted</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="plain">Link</Button>
              <Button variant="destructive"><Trash2 /> Excluir</Button>
              <Button variant="secondary" size="icon" aria-label="Notificações"><Bell /></Button>
            </div>
            <p className="text-[13px] text-ink-3">Primário vermelho com sombra amarela (um por tela). Assistente em contorno azul. Excluir tracejado, para nunca parecer o CTA vermelho.</p>
          </Card>
          <Card title="Tags e badges">
            <div className="flex flex-wrap gap-2">
              <Badge tone="pixel" size="lg"><StatusDot color="var(--vermelho)" />Olhar crítico</Badge>
              <Badge tone="pixel" size="lg"><StatusDot color="var(--azul-eletrico)" />IA na prática</Badge>
              <Badge tone="pixel" size="lg"><StatusDot color="var(--amarelo)" />Bastidores</Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge>Neutro</Badge><Badge tone="accent">Acento</Badge><Badge tone="ai"><Sparkles />IA</Badge><Badge tone="duck">Patinho</Badge><Badge tone="success"><Check />Publicado</Badge><Badge tone="warning">Atrasado</Badge><Badge tone="danger">Erro</Badge><Badge tone="outline">Contorno</Badge>
            </div>
          </Card>
          <Card title="Controles">
            <div className="flex flex-wrap items-center gap-4">
              <Segmented value={segment} onChange={setSegment} options={[{ value: "quadro", label: "Quadro" }, { value: "calendario", label: "Calendário" }, { value: "novidades", label: "Novidades", count: 12 }]} />
              <Switch checked={on} onChange={setOn} label="Exemplo" />
              <div className="flex gap-1.5"><Kbd>⌘</Kbd><Kbd>K</Kbd></div>
              <span className="flex items-center gap-2 text-[13px] text-ink-3"><Spinner /> Carregando</span>
            </div>
            <Field label="Gancho" hint="3 primeiros segundos"><Input placeholder="O erro mais caro não é o modelo" /></Field>
          </Card>
          <Card title="Terminal">
            <div className="bg-preto p-4 font-mono text-[13px] leading-[1.75] text-branco-gelo ring-1 ring-[#2a2a3a] ring-inset">
              <div><span className="text-amarelo">$</span> lenke custo --agente whatsapp --mes</div>
              <div><span className="text-[#9aa3b8]">conversas</span>      12.480</div>
              <div><span className="text-[#9aa3b8]">custo/conversa</span> <span className="text-[#ff6b78]">R$ 0,42</span></div>
              <div><span className="text-[#9aa3b8]">retenção média</span> <span className="text-azul-eletrico">68%</span></div>
            </div>
            <p className="text-[13px] text-ink-3">Prompt amarelo, destaque vermelho claro, dado azul elétrico. Valores ilustrativos.</p>
          </Card>
        </div>
      </Section>

      {/* ---------- 08 Movimento ---------- */}
      <Section n="08" tag="Movimento" title="Movimento arcade" lead="Clique para repetir. Objetos pequenos usam mola; telas e folhas usam ease suave curta; textura e carregamento andam em passos.">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
          {[
            { name: "springPop", desc: "420 / 22 / .75 · popover, toast, patinho", t: MOTION.springPop },
            { name: "springTab", desc: "460 / 36 · indicador de aba e item ativo", t: MOTION.springTab },
            { name: "steps(4)", desc: "Sprite: pattern, carregando, chave", t: { duration: 0.4, ease: (p: number) => Math.floor(p * 4) / 4 } },
          ].map(({ name, desc, t }) => (
            <button key={name} onClick={() => setReplay((r) => r + 1)} className="panel tactile flex flex-col p-4 text-left">
              <div className="h-14 overflow-hidden bg-sunken"><motion.div key={replay} initial={{ x: 0 }} animate={{ x: "250%" }} transition={t} className="m-3 w-fit"><Duck width={42} /></motion.div></div>
              <div className="mt-3 font-mono text-[13px] font-semibold">{name}</div>
              <div className="text-[12px] text-ink-3">{desc}</div>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <Button variant="secondary" onClick={() => toast.success("Post salvo", { description: "Arraste para o lado para dispensar." })}>Mostrar toast</Button>
        </div>
      </Section>

      {/* ---------- 09 Evitar ---------- */}
      <Section n="09" tag="Evitar" title="O que evitar" lead="O que apaga a identidade é o exagero dela.">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
          {[
            ["Sprite colorido repetido", "Um patinho colorido por tela. Quer repetir? Use a revoada tonal."],
            ["Fonte pixel em frase", "Silkscreen é rótulo. Passou de três palavras, troca para Inter ou Sora."],
            ["Amarelo brigando com vermelho", "50/50 vira fast-food. O amarelo é sombra, selo e rótulo, nunca fundo de botão."],
            ["Gradiente roxo de IA e brilho suave", "Nada de vidro colorido, blur grande ou canto redondo. Sombra é bloco sólido."],
          ].map(([title, text]) => (
            <div key={title} className="panel flex gap-3 p-4">
              <span className="mt-1 grid size-6 shrink-0 place-items-center bg-vermelho-profundo font-pixel text-[11px] text-white">×</span>
              <span><h3 className="font-display text-[15px] font-semibold">{title}</h3><p className="text-[13.5px] leading-[20px] text-ink-3">{text}</p></span>
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}
