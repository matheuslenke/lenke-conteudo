import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))

export const TZ = "America/Sao_Paulo"

/** AAAA-MM-DD no fuso de São Paulo. */
export const dateKey = (value: string | Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(value))

export const fmtShort = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) : ""
export const fmtDay = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "numeric", month: "short" }).format(new Date(iso)).replace(".", "") : ""
export const fmtTime = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) : ""

export function fmtRelative(iso: string | null | undefined) {
  if (!iso) return ""
  const diff = (Date.now() - new Date(iso).getTime()) / 1000
  if (diff < 60) return "agora"
  if (diff < 3600) return `${Math.floor(diff / 60)} min`
  if (diff < 86400) return `${Math.floor(diff / 3600)} h`
  if (diff < 7 * 86400) return `${Math.floor(diff / 86400)} d`
  return fmtDay(iso)
}

/** ISO → valor de <input type="datetime-local"> em São Paulo. */
export function toLocalInput(iso: string | null | undefined) {
  if (!iso) return ""
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso)).map((p) => [p.type, p.value]))
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}
/** Valor do datetime-local → "AAAA-MM-DD HH:MM" (o servidor interpreta em São Paulo). */
export const fromLocalInput = (value: string) => (value ? value.replace("T", " ") : null)

export const compact = (n: number) => new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(n)

export function haptic(pattern: number | number[] = 8) {
  if ("vibrate" in navigator && matchMedia("(pointer: coarse)").matches) navigator.vibrate?.(pattern)
}
