import { Archive, Search, X } from "lucide-react"

import { usePillars } from "@/lib/api"
import { useIsMobile } from "@/lib/hooks"
import { useApp } from "@/lib/store"
import { cn } from "@/lib/utils"

import { InstagramIcon, LinkedinIcon } from "./icons"
import { Segmented } from "./ui/segmented"
import { Select } from "./ui/select"

export function Filters({ archived, onArchived }: { archived?: boolean; onArchived?: (value: boolean) => void }) {
  const { filters, setFilters } = useApp()
  const { data: pillars } = usePillars()
  const mobile = useIsMobile()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="relative flex min-w-0 flex-1 items-center max-md:basis-full md:max-w-72">
        <Search className="pointer-events-none absolute left-2.5 size-4 text-ink-3" />
        <input value={filters.text} onChange={(e) => setFilters({ text: e.target.value })} placeholder="Buscar posts" className="h-9 w-full rounded-md bg-sunken/70 pr-8 pl-8 text-[14px] outline-none placeholder:text-ink-3 focus:bg-surface focus:ring-2 focus:ring-accent max-md:h-10" />
        {filters.text ? <button aria-label="Limpar" onClick={() => setFilters({ text: "" })} className="absolute right-2 grid size-5 place-items-center rounded-full bg-ink-4 text-surface"><X className="size-3" /></button> : null}
      </label>
      <Segmented
        size="sm"
        value={filters.platform || "todas"}
        onChange={(value) => setFilters({ platform: value === "todas" ? "" : value })}
        options={[
          { value: "todas", label: "Todas" },
          { value: "instagram", label: <><InstagramIcon className="size-3.5" />{mobile ? null : "Instagram"}</> },
          { value: "linkedin", label: <><LinkedinIcon className="size-3.5" />{mobile ? null : "LinkedIn"}</> },
        ]}
      />
      {mobile ? (
        <Select ariaLabel="Pilar" className="h-8 w-auto min-w-0 flex-1 rounded-[10px] text-[13px] max-md:h-8" value={filters.pillar || "all"} onChange={(value) => setFilters({ pillar: value === "all" ? "" : value })}
          options={[{ value: "all", label: "Pilares" }, ...(pillars ?? []).map((p) => ({ value: p.id, label: p.name, icon: <span className="size-2 rounded-full" style={{ background: p.color }} /> }))]} />
      ) : null}
      {onArchived ? (
        <button onClick={() => onArchived(!archived)} aria-pressed={archived} className={cn("tactile flex h-8 shrink-0 items-center gap-1.5 rounded-[10px] px-2.5 text-[13px] font-medium", archived ? "bg-accent-soft text-accent-text" : "text-ink-3 hover:bg-sunken")}>
          <Archive className="size-3.5" />{mobile ? null : "Arquivados"}
        </button>
      ) : null}
    </div>
  )
}
