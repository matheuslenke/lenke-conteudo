/**
 * Sprites oficiais do patinho revisor (28×22 px), copiados do design system Lenke.
 * k contorno · y amarelo · w brilho · s asa (amarelo sombra) · o bico
 * Fonte única: o componente <Duck>, o gerador de patterns e os ícones do PWA leem daqui.
 */
export const DUCK_COLORS = { k: "#0A0A0E", y: "#FFD23F", w: "#FFF3C4", s: "#F0B41E", o: "#FF8A3D" } as const
export type DuckPixel = keyof typeof DUCK_COLORS

export const DUCK_W = 28
export const DUCK_H = 22

export const DUCK = [
  "............................",
  "...............kkkkkk.......",
  "..............kyyyyyyk......",
  ".............kywwyyyyyk.....",
  "............kywyyyyyyyyk....",
  "............kyyyyyykkyyk....",
  "...........kyyyyyyykkyyykkk.",
  "...........kyyyyyyyyyyoooook",
  "............kyyyyyyyyyoooook",
  "............kyyyyyyyyyooook.",
  "..k..........kyyyyyyyykkkk..",
  ".kyk.....kkkkkyyyyyyyk......",
  ".kyyk.kkkyyyyyyyyyyyyk......",
  ".kyyykyyyyyyyyyyyyyyykk.....",
  ".kyyyyyyyyysssyyyyyyyyyk....",
  ".kyyyyyyysssssssyyyyyyyyk...",
  "..kyyyyysssssssssyyyyyyyk...",
  "..kyyyyyysssssssyyyyyyyyk...",
  "...kyyyyyyysssyyyyyyyyyk....",
  "....kkyyyyyyyyyyyyyyykk.....",
  "......kkkyyyyyyyyykkk.......",
  ".........kkkkkkkkk..........",
]

/** Variação “apresentador”: óculos pretos, igual aos do Lenke. */
export const DUCK_GLASSES = [
  "............................",
  "...............kkkkkk.......",
  "..............kyyyyyyk......",
  ".............kywwyyyyyk.....",
  "...........kkkkkkkkkkkyk....",
  "............kyyykyykkkyk....",
  "...........kyyyykyykkkyykkk.",
  "...........kyyyykyyyykoooook",
  "............kyyykkkkkkoooook",
  "............kyyyyyyyyyooook.",
  "..k..........kyyyyyyyykkkk..",
  ".kyk.....kkkkkyyyyyyyk......",
  ".kyyk.kkkyyyyyyyyyyyyk......",
  ".kyyykyyyyyyyyyyyyyyykk.....",
  ".kyyyyyyyyysssyyyyyyyyyk....",
  ".kyyyyyyysssssssyyyyyyyyk...",
  "..kyyyyysssssssssyyyyyyyk...",
  "..kyyyyyysssssssyyyyyyyyk...",
  "...kyyyyyyysssyyyyyyyyyk....",
  "....kkyyyyyyyyyyyyyyykk.....",
  "......kkkyyyyyyyyykkk.......",
  ".........kkkkkkkkk..........",
]

export interface Run { x: number; y: number; w: number; px: DuckPixel }

/** Junta pixels vizinhos da mesma cor em retângulos (SVG menor, sem frestas). */
export function runs(sprite: string[]): Run[] {
  const out: Run[] = []
  sprite.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const px = row[x] as DuckPixel | "."
      if (px === ".") { x++; continue }
      let w = 1
      while (row[x + w] === px) w++
      out.push({ x, y, w, px })
      x += w
    }
  })
  return out
}

/**
 * Patinho tonal (uma cor só, em alfas): contorno cheio, corpo translúcido.
 * É a versão do pattern: lê como patinho sem competir com o sprite colorido.
 */
export const TONAL_ALPHA: Record<DuckPixel, number> = { k: 1, o: 0.8, w: 0.7, y: 0.42, s: 0.62 }
