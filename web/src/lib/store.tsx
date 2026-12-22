import { createContext, useContext, useMemo, useState, type ReactNode } from "react"

import type { Platform, Post } from "./types"

export interface Filters { text: string; platform: Platform | ""; pillar: string }
export type EditorTarget = { id: string | null; defaults?: Partial<Post> } | null
/** Com `id`, o teleprompter acompanha o post salvo; sem ele, mostra um rascunho do editor. */
export type PrompterTarget = ({ id: string | null } & Pick<Post, "title" | "script" | "notes"> & Partial<Pick<Post, "updated_at">>) | null

interface AppState {
  filters: Filters
  setFilters: (patch: Partial<Filters>) => void
  editor: EditorTarget
  openEditor: (id: string | null, defaults?: Partial<Post>) => void
  closeEditor: () => void
  /** Roteiro aberto no teleprompter. */
  prompter: PrompterTarget
  openPrompter: (target: NonNullable<PrompterTarget>) => void
  closePrompter: () => void
  commandOpen: boolean
  setCommandOpen: (open: boolean) => void
}

const Ctx = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [filters, setFiltersState] = useState<Filters>({ text: "", platform: "", pillar: "" })
  const [editor, setEditor] = useState<EditorTarget>(null)
  const [prompter, setPrompter] = useState<PrompterTarget>(null)
  const [commandOpen, setCommandOpen] = useState(false)
  const value = useMemo<AppState>(() => ({
    filters,
    setFilters: (patch) => setFiltersState((current) => ({ ...current, ...patch })),
    editor,
    openEditor: (id, defaults) => setEditor({ id, defaults }),
    closeEditor: () => setEditor(null),
    prompter,
    openPrompter: setPrompter,
    closePrompter: () => setPrompter(null),
    commandOpen,
    setCommandOpen,
  }), [filters, editor, prompter, commandOpen])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp() {
  const value = useContext(Ctx)
  if (!value) throw new Error("useApp fora do AppProvider")
  return value
}

/** Aplica os filtros globais (busca, plataforma, pilar). */
export function filterPosts(posts: Post[], { text, platform, pillar }: Filters) {
  const needle = text.trim().toLowerCase()
  return posts.filter((post) =>
    (!platform || post.platform === platform || post.platform === "ambos") &&
    (!pillar || post.pillar_id === pillar) &&
    (!needle || `${post.title} ${post.hook} ${post.script} ${post.caption} ${post.notes}`.toLowerCase().includes(needle)))
}
