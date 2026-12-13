import { useSyncExternalStore } from "react"

export type ThemePref = "system" | "light" | "dark"
export interface Prefs { theme: ThemePref; reducedMotion: boolean }

const KEY = "lenke-prefs"
const listeners = new Set<() => void>()
let prefs: Prefs = { theme: "system", reducedMotion: false, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }

const darkQuery = matchMedia("(prefers-color-scheme: dark)")

export function resolvedTheme(theme = prefs.theme): "light" | "dark" {
  return theme === "system" ? (darkQuery.matches ? "dark" : "light") : theme
}

export function applyPrefs() {
  const root = document.documentElement
  const theme = resolvedTheme()
  root.dataset.theme = theme
  root.dataset.motion = prefs.reducedMotion ? "reduced" : "auto"
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0b0b10" : "#f2f2f7")
}

export function setPrefs(patch: Partial<Prefs>) {
  prefs = { ...prefs, ...patch }
  localStorage.setItem(KEY, JSON.stringify(prefs))
  applyPrefs()
  listeners.forEach((fn) => fn())
}

darkQuery.addEventListener("change", () => { applyPrefs(); listeners.forEach((fn) => fn()) })

export function usePrefs() {
  return useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn) }, () => prefs)
}
