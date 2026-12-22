export const STATUSES = ["ideia", "roteiro", "producao", "edicao", "agendado", "publicado", "arquivado"] as const
export const PLATFORMS = ["instagram", "linkedin", "ambos"] as const
export const FORMATS = ["reel", "carrossel", "post", "story", "artigo", "texto", "video"] as const
export const NEWS_STATUSES = ["novo", "salvo", "usado", "descartado"] as const

export type Status = (typeof STATUSES)[number]
export type Platform = (typeof PLATFORMS)[number]
export type Format = (typeof FORMATS)[number]
export type NewsStatus = (typeof NEWS_STATUSES)[number]

export type Metrics = Partial<Record<MetricKey, number>> & { atualizado_em?: string; observacao?: string }
export type MetricKey = "visualizacoes" | "alcance" | "curtidas" | "comentarios" | "salvamentos" | "compartilhamentos" | "novos_seguidores"

export interface PostMedia {
  id: string
  filename: string
  mime_type: string
  url: string
  size_bytes: number | null
  position: number
  created_at: string
}

export interface Post {
  id: string
  title: string
  platform: Platform
  format: Format
  status: Status
  pillar_id: string | null
  pillar_name: string | null
  pillar_color: string | null
  position: number
  scheduled_at: string | null
  published_at: string | null
  published_url: string | null
  hook: string
  critical_angle: string
  script: string
  caption: string
  hashtags: string[]
  cta: string
  notes: string
  source_urls: string[]
  media: PostMedia[]
  metrics: Metrics
  created_by: "web" | "mcp" | null
  created_at: string
  updated_at: string
}

export interface Pillar { id: string; name: string; description: string; color: string; position: number; posts: number }

export interface NewsItem {
  id: string
  title: string
  url: string
  summary: string
  published_at: string | null
  fetched_at: string
  status: NewsStatus
  post_id: string | null
  source: string | null
}

export interface Source {
  id: string
  name: string
  url: string
  kind: "rss" | "x"
  active: boolean
  last_fetched_at: string | null
  last_error: string | null
  items: number
}

export interface Overview {
  por_status: Record<Status, number>
  proximos: { id: string; titulo: string; status: Status; agendado_para: string | null }[]
  publicados_30_dias: { platform: Platform; format: Format; total: number }[]
  pilares: { name: string; posts: number }[]
  novidades_nao_lidas_7_dias: number
}

export interface PostEvent { kind: string; detail: { de?: Status; para?: Status }; actor: string; created_at: string }

export const STATUS_LABEL: Record<Status, string> = { ideia: "Ideia", roteiro: "Roteiro", producao: "Produção", edicao: "Edição", agendado: "Agendado", publicado: "Publicado", arquivado: "Arquivado" }
export const PLATFORM_LABEL: Record<Platform, string> = { instagram: "Instagram", linkedin: "LinkedIn", ambos: "IG + LinkedIn" }
export const FORMAT_LABEL: Record<Format, string> = { reel: "Reel", carrossel: "Carrossel", post: "Post", story: "Story", artigo: "Artigo", texto: "Texto", video: "Vídeo" }
/** Formatos falados para a câmera: o roteiro abre no teleprompter. */
export const SPOKEN_FORMATS: readonly Format[] = ["reel", "video", "story"]
export const METRIC_LABEL: Record<MetricKey, string> = { visualizacoes: "Visualizações", alcance: "Alcance", curtidas: "Curtidas", comentarios: "Comentários", salvamentos: "Salvamentos", compartilhamentos: "Compartilhamentos", novos_seguidores: "Novos seguidores" }
export const STATUS_COLOR: Record<Status, string> = { ideia: "var(--st-ideia)", roteiro: "var(--st-roteiro)", producao: "var(--st-producao)", edicao: "var(--st-edicao)", agendado: "var(--st-agendado)", publicado: "var(--st-publicado)", arquivado: "var(--st-arquivado)" }
