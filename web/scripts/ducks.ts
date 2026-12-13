// Gera os patterns de patinhos e o ícone do app a partir dos sprites oficiais.
// Rodar: node --experimental-strip-types scripts/ducks.ts   (de dentro de web/)
import { mkdirSync, writeFileSync } from "node:fs"

import { DUCK, DUCK_COLORS, DUCK_GLASSES, DUCK_H, DUCK_W, TONAL_ALPHA, runs } from "../src/lib/duck-sprites.ts"

type Mode = "tonal" | "color"

function duckRects(sprite: string[], dx: number, dy: number, mode: Mode) {
  return runs(sprite)
    .map(({ x, y, w, px }) => mode === "tonal"
      ? `<rect x="${x + dx}" y="${y + dy}" width="${w}" height="1" fill-opacity="${TONAL_ALPHA[px]}"/>`
      : `<rect x="${x + dx}" y="${y + dy}" width="${w}" height="1" fill="${DUCK_COLORS[px]}"/>`)
    .join("")
}

// Revoada: grade escalonada (tijolo) de 8 patinhos por ladrilho; um deles usa óculos —
// o “ache o Lenke”. O ladrilho repete sem emenda porque todo patinho cabe dentro dele.
const CELL_W = 48
const CELL_H = 34
const COLS = 4
const ROWS = 2
const TILE_W = CELL_W * COLS // 192
const TILE_H = CELL_H * ROWS // 68

function flock(mode: Mode) {
  const parts: string[] = []
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const offset = row % 2 ? CELL_W / 2 : 0
      const x = (col * CELL_W + offset + 6) % TILE_W
      const y = row * CELL_H + 6
      const glasses = row === 1 && col === 2
      const sprite = glasses ? DUCK_GLASSES : DUCK
      parts.push(duckRects(sprite, x, y, mode))
      // patinho que passa da borda direita reaparece na esquerda
      if (x + DUCK_W > TILE_W) parts.push(duckRects(sprite, x - TILE_W, y, mode))
    }
  }
  return parts.join("")
}

const svg = (w: number, h: number, body: string, extra = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges"${extra}>${body}</svg>\n`

mkdirSync("public/patterns", { recursive: true })
writeFileSync("public/patterns/ducks-mask.svg", svg(TILE_W, TILE_H, `<g fill="#000">${flock("tonal")}</g>`))
writeFileSync("public/patterns/ducks-color.svg", svg(TILE_W, TILE_H, flock("color")))

// Ícone: patinho de óculos sobre o vermelho da foto (regra do DS para avatar/favicon).
// Fundo cheio; o sistema operacional recorta o formato. Patinho dentro da zona segura (80%).
const ICON = 64
const scale = 1.6
const ox = (ICON / scale - DUCK_W) / 2
const oy = (ICON / scale - DUCK_H) / 2 + 0.5
const iconBody = `<rect width="${ICON}" height="${ICON}" fill="#C40E24"/>` +
  `<g opacity=".18" fill="#07070B">` +
  Array.from({ length: 8 }, (_, i) => `<rect x="${i * 8}" y="${ICON - 4}" width="4" height="4"/><rect x="${i * 8 + 4}" y="${ICON - 8}" width="4" height="4"/>`).join("") +
  `</g>` +
  `<g transform="translate(1.6 1.6) scale(${scale})" opacity=".55"><g fill="#07070B">${runs(DUCK_GLASSES).map(({ x, y, w }) => `<rect x="${x + ox}" y="${y + oy}" width="${w}" height="1"/>`).join("")}</g></g>` +
  `<g transform="scale(${scale})">${duckRects(DUCK_GLASSES, ox, oy, "color")}</g>`
writeFileSync("public/icons/icon.svg", svg(ICON, ICON, iconBody))

console.log(`ladrilho ${TILE_W}×${TILE_H}, ícone ${ICON}×${ICON}`)
