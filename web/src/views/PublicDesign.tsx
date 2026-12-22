import * as RTooltip from "@radix-ui/react-tooltip"
import { MotionConfig } from "motion/react"
import { useEffect } from "react"
import { Toaster } from "sonner"

import { BrandMark, ThemeSwitch } from "@/components/Shell"
import { usePrefs } from "@/lib/prefs"

import { DesignSystem } from "./DesignSystem"

/** Design system em /design: aberto, sem login. Fica fora do Shell porque ele lê a API, que exige sessão. */
export function PublicDesign() {
  const { reducedMotion, theme } = usePrefs()
  useEffect(() => { document.title = "Design system · lenke.ai" }, [])
  return (
    <MotionConfig reducedMotion={reducedMotion ? "always" : "user"}>
      <RTooltip.Provider>
        <header className="glass-thin sticky top-0 z-20 border-b-2 border-line pt-safe">
          <div className="mx-auto flex h-[var(--bar-h)] w-full max-w-5xl items-center gap-2.5 px-4">
            <BrandMark />
            <div className="min-w-0 flex-1 leading-tight">
              <div className="font-pixel text-[15px] font-bold">lenke<span className="text-vermelho">.</span>ai</div>
              <h1 className="font-mono text-[10.5px] tracking-[.06em] text-ink-3 uppercase">Design system</h1>
            </div>
            <div className="w-32"><ThemeSwitch /></div>
          </div>
        </header>
        <main className="px-4 pt-4 md:pt-6"><DesignSystem /></main>
        <Toaster theme={theme} position="bottom-right" gap={8} visibleToasts={3} />
      </RTooltip.Provider>
    </MotionConfig>
  )
}
