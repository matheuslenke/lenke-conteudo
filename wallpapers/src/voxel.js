import * as THREE from "three"
import { DUCK, DUCK_COLORS } from "../../web/src/lib/duck-sprites.ts"

const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
const chave = (x, y, z) => `${x},${y},${z}`

/** Conjunto de voxels coloridos; `geometry()` gera só a casca visível, com chanfro em cada cubo. */
export class Voxels {
  cells = new Map()
  set(x, y, z, cor) { this.cells.set(chave(x, y, z), cor); return this }
  has(x, y, z) { return this.cells.has(chave(x, y, z)) }
  box(x0, y0, z0, w, h, d, cor) {
    for (let x = x0; x < x0 + w; x++) for (let y = y0; y < y0 + h; y++) for (let z = z0; z < z0 + d; z++)
      this.set(x, y, z, typeof cor === "function" ? cor(x, y, z) : cor)
    return this
  }
  geometry(b = 0.09) {
    const pos = [], nor = [], col = [], c = new THREE.Color()
    const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3()
    for (const [k, cor] of this.cells) {
      const p = k.split(",").map(Number)
      const livre = DIRS.map(d => !this.has(p[0] + d[0], p[1] + d[1], p[2] + d[2]))
      if (!livre.some(Boolean)) continue
      c.set(cor)
      const face = (eixo, s) => livre[eixo * 2 + (s > 0 ? 0 : 1)]
      // vértice do canto s que encosta na face do eixo a
      const v = (s, a) => [0, 1, 2].map(i => p[i] + s[i] * (i === a ? 0.5 : 0.5 - b))
      const poli = (vs, fora) => {
        A.fromArray(vs[1]).sub(N.fromArray(vs[0])); B.fromArray(vs[2]).sub(N)
        N.crossVectors(A, B).normalize()
        if (N.x * fora[0] + N.y * fora[1] + N.z * fora[2] < 0) { vs.reverse(); N.negate() }
        for (let i = 1; i < vs.length - 1; i++) for (const q of [vs[0], vs[i], vs[i + 1]]) {
          pos.push(...q); nor.push(N.x, N.y, N.z); col.push(c.r, c.g, c.b, 1)
        }
      }
      for (let a = 0; a < 3; a++) {
        const [u, w] = [(a + 1) % 3, (a + 2) % 3]
        for (const s of [1, -1]) {
          const m = (su, sw) => { const r = []; r[a] = s; r[u] = su; r[w] = sw; return r }
          const fora = [0, 0, 0]; fora[a] = s
          if (face(a, s)) poli([m(-1, -1), m(1, -1), m(1, 1), m(-1, 1)].map(q => v(q, a)), fora)
          // aresta entre as faces a e u
          for (const t of [1, -1]) if (face(a, s) || face(u, t)) {
            const f = [0, 0, 0]; f[a] = s; f[u] = t
            poli([v(m(t, -1), a), v(m(t, -1), u), v(m(t, 1), u), v(m(t, 1), a)], f)
          }
        }
      }
      for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1])
        if (face(0, x) || face(1, y) || face(2, z)) { const s = [x, y, z]; poli([v(s, 0), v(s, 1), v(s, 2)], s) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
    // RGBA de propósito: misturar cor RGB e RGBA faz o three-gpu-pathtracer 0.0.24 zerar as cores.
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4))
    g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2))
    return g
  }
}

export const plastico = (o = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.25, ...o })

export function voxelMesh(vox, mat = plastico(), chanfro) {
  const m = new THREE.Mesh(vox.geometry(chanfro), mat)
  m.castShadow = m.receiveShadow = true
  return m
}

/**
 * Patinho em 3D a partir do sprite oficial: a silhueta sem o contorno é inflada
 * (equação de Poisson), então de lado ele continua sendo o sprite, pixel a pixel.
 * Olha para +x; a base fica em y=0 e o centro em x=z=0.
 */
export function patinho({ oculos = false, cores = {} } = {}) {
  const C = { ...DUCK_COLORS, ...cores }
  const H = DUCK.length, L = DUCK[0].length
  const px = (x, y) => DUCK[y]?.[x] ?? "."
  const contorno = (x, y) => {
    if (px(x, y) !== "k") return false
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (px(x + i, y + j) === ".") return true
    return false
  }
  const dentro = (x, y) => px(x, y) !== "." && px(x, y) !== "o" && !contorno(x, y)
  let h = Array.from({ length: H }, () => new Float64Array(L))
  for (let n = 0; n < 600; n++) for (let y = 0; y < H; y++) for (let x = 0; x < L; x++)
    if (dentro(x, y)) h[y][x] = ((h[y - 1]?.[x] ?? 0) + (h[y + 1]?.[x] ?? 0) + h[y][x - 1] + h[y][x + 1] + 4) / 4
  const meia = (x, y) => Math.max(0, Math.round(Math.sqrt(h[y][x]) * 0.92 - 0.4))
  const vox = new Voxels(), X = x => x - 13, Y = y => H - 2 - y
  let cabeca = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
    const p = px(x, y)
    if (p === "o") { const n = y === 9 ? 2 : 3; for (let z = -n; z <= n; z++) if (!(x === 26 && Math.abs(z) === n)) vox.set(X(x), Y(y), z, C.o); continue }
    if (!dentro(x, y)) continue
    const n = meia(x, y)
    if (y < 10) cabeca = Math.max(cabeca, n)
    for (let z = -n; z <= n; z++) vox.set(X(x), Y(y), z, Math.abs(z) === n && p !== "s" ? C[p] : C.y)
    if (p === "s") for (const s of [1, -1]) vox.set(X(x), Y(y), s * (n + 1), C.s)
  }
  if (oculos) {
    // aro de cada lado, haste para trás e a ponte acompanhando a testa
    const Z = cabeca + 1
    for (const s of [1, -1]) {
      for (let y = 4; y <= 8; y++) for (let x = 16; x <= 21; x++) if (y === 4 || y === 8 || x === 16 || x === 21) vox.set(X(x), Y(y), s * Z, C.k)
      for (let x = 13; x < 16; x++) vox.set(X(x), Y(4), s * Z, C.k)
    }
    const frente = z => { let m = 21; for (let x = 14; x < 24; x++) if (dentro(x, 5) && meia(x, 5) >= Math.abs(z)) m = x + 1; return Math.abs(z) >= Z ? 21 : Math.max(22, m) }
    for (let z = -Z; z <= Z; z++) for (let x = Math.min(frente(z), frente(Math.abs(z) + 1)); x <= frente(z); x++) vox.set(X(x), Y(5), z, C.k)
  }
  return voxelMesh(vox, plastico({ roughness: 0.32, clearcoat: 0.6 }), 0.1)
}

/** Texto em fonte de pixel (Silkscreen) como lista de células [x, y], com y para cima. */
export function pixels(texto, corpo = 8) {
  const c = document.createElement("canvas"); c.width = texto.length * corpo + 8; c.height = corpo * 2
  const g = c.getContext("2d", { willReadFrequently: true })
  g.font = `${corpo}px Silkscreen`; g.textBaseline = "alphabetic"; g.fillText(texto, 0, corpo + 2)
  const d = g.getImageData(0, 0, c.width, c.height).data, out = []
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 120) out.push([x, y])
  const mx = Math.min(...out.map(p => p[0])), my = Math.max(...out.map(p => p[1]))
  const r = out.map(([x, y]) => [x - mx, my - y])
  return { cells: r, w: Math.max(...r.map(p => p[0])) + 1, h: Math.max(...r.map(p => p[1])) + 1 }
}
