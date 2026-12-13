import { motion } from "motion/react"
import { memo, type CSSProperties } from "react"

import { MOTION } from "@/lib/motion"
import { DUCK, DUCK_COLORS, DUCK_GLASSES, DUCK_H, DUCK_W, runs } from "@/lib/duck-sprites"
import { cn } from "@/lib/utils"

const RECTS = { default: runs(DUCK), glasses: runs(DUCK_GLASSES) }

/**
 * Patinho revisor (sprite oficial 28×22). “glasses” é a versão apresentador, o Lenke.
 * Regra da marca: um patinho colorido por tela — ele assina, não decora.
 */
export const Duck = memo(function Duck({ variant = "default", width = 56, label, className, style }: { variant?: "default" | "glasses"; width?: number; label?: string; className?: string; style?: CSSProperties }) {
  return (
    <svg
      viewBox={`0 0 ${DUCK_W} ${DUCK_H}`}
      width={width}
      height={(width * DUCK_H) / DUCK_W}
      shapeRendering="crispEdges"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("block shrink-0", className)}
      style={style}
    >
      {RECTS[variant].map(({ x, y, w, px }) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height={1} fill={DUCK_COLORS[px]} />)}
    </svg>
  )
})

/** Patinho que cai com springDrop e balança no hover — estados vazios e login. */
export function DuckDrop({ variant, width = 72, className }: { variant?: "default" | "glasses"; width?: number; className?: string }) {
  return (
    <motion.span
      initial={{ y: -26, rotate: -8, scale: 0.65, opacity: 0 }}
      animate={{ y: 0, rotate: 0, scale: 1, opacity: 1 }}
      whileHover={{ y: -3, rotate: -4 }}
      whileTap={{ y: 2, rotate: 2 }}
      transition={MOTION.springDrop}
      className={cn("inline-block drop-shadow-[4px_4px_0_rgb(7_7_11/.45)]", className)}
    >
      <Duck variant={variant} width={width} />
    </motion.span>
  )
}

/**
 * Revoada: pattern de patinhos pixelados.
 * tone "ink" (tonal, cor da tinta do tema) é textura; "color" (sprite oficial) é momento de marca.
 * Sempre decorativo e atrás do conteúdo; o pai precisa de position relative/absolute e overflow-hidden.
 */
export function DuckPattern({ tone = "ink", opacity, drift, scale = 2, className, style }: { tone?: "ink" | "color" | "duck" | "dark"; opacity?: number; drift?: boolean; scale?: 1 | 2 | 3; className?: string; style?: CSSProperties }) {
  const ink = tone === "duck" ? "var(--amarelo)" : tone === "dark" ? "var(--preto)" : undefined
  return (
    <span
      aria-hidden
      className={cn("pointer-events-none absolute inset-0", tone === "color" ? "duck-pattern-color" : "duck-pattern", drift && "duck-drift", className)}
      style={{
        opacity: opacity ?? (tone === "color" ? 0.9 : tone === "ink" ? 0.06 : tone === "duck" ? 0.45 : 0.2),
        ["--pattern-size" as string]: `${192 * scale}px ${68 * scale}px`,
        ...(ink ? { ["--pattern-ink" as string]: ink } : null),
        ...style,
      }}
    />
  )
}
