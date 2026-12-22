import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import { Voxels, voxelMesh, plastico, patinho, pixels } from "./voxel.js"

export const P = {
  preto: "#07070b", grafite: "#12121a", grafite2: "#1e1e2a", linha: "#2a2a3a", vermelho: "#ff2e3f", profundo: "#c40e24",
  azul: "#2e6bff", eletrico: "#00a3ff", gelo: "#8fd8ff", amarelo: "#ffd23f", laranja: "#ff8a3d", branco: "#f4f6ff", cinza: "#9aa3b8",
}

function sorteio(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 } }

/** Ambiente em degradê (equirretangular), igual no path tracer e no WebGL comum. */
function ambiente(cena, topo, base, forca = 1, fundo) {
  const w = 16, h = 32, d = new Float32Array(w * h * 4), a = new THREE.Color(topo), b = new THREE.Color(base), c = new THREE.Color()
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { c.lerpColors(b, a, y / (h - 1)); d.set([c.r, c.g, c.b, 1], (y * w + x) * 4) }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType)
  t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true
  cena.environment = t; cena.environmentIntensity = forca
  cena.background = new THREE.Color(fundo ?? base)
}
function softbox(cena, cor, forca, w, h, pos, alvo = [0, 0, 0]) {
  const l = new THREE.RectAreaLight(cor, forca, w, h); l.position.set(...pos); l.lookAt(...alvo); cena.add(l); return l
}
const bloco = (w, h, d, cor, r = 0.4, o = {}) => {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.45, clearcoat: 0.2, ...o }))
  m.castShadow = m.receiveShadow = true; return m
}
const brilho = (cor, forca) => new THREE.MeshStandardMaterial({ color: "#000", emissive: cor, emissiveIntensity: forca, roughness: 1 })

/* ---------- 1. Debug: o quarto vermelho, o patinho lendo o código ---------- */
function telaDeCodigo() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 640
  const g = c.getContext("2d"); g.fillStyle = "#0b1030"; g.fillRect(0, 0, 1024, 640)
  g.fillStyle = "#16205a"; g.fillRect(0, 0, 1024, 64)
  ;[P.vermelho, P.amarelo, P.eletrico].forEach((k, i) => { g.fillStyle = k; g.fillRect(28 + i * 36, 20, 24, 24) })
  const linhas = [
    [["function ", P.vermelho], ["debug", P.amarelo], ["(bug) {", P.branco]],
    [["  while ", P.vermelho], ["(bug) {", P.branco]],
    [["    explica", P.gelo], ["(patinho)", P.amarelo]],
    [["    bug ", P.branco], ["= ", P.vermelho], ["repensa", P.gelo], ["(bug)", P.branco]],
    [["  }", P.branco]],
    [["  return ", P.vermelho], ["'quack'", P.laranja]],
    [["}", P.branco]],
  ]
  g.font = "44px Silkscreen"; g.textBaseline = "top"
  linhas.forEach((l, i) => {
    g.fillStyle = "#4a5aa8"; g.fillText(String(i + 1), 28, 98 + i * 74)
    let x = 110
    for (const [t, k] of l) { const n = t.length - t.trimStart().length; x += n * 26; g.fillStyle = k; g.fillText(t.trim(), x, 98 + i * 74); x += g.measureText(t.trim()).width + (t.endsWith(" ") ? 24 : 0) }
  })
  g.fillStyle = P.amarelo; g.fillRect(170, 98 + 6 * 74, 26, 44)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.anisotropy = 8; return t
}
function debug(retrato) {
  const cena = new THREE.Scene()
  ambiente(cena, "#ff9aa5", "#3a0710", 0.5, "#8d0a1a")
  const v = new Voxels()
  // mesa
  const mesa = bloco(900, retrato ? 90 : 5, 66, "#20202e", 0.8, { roughness: 0.32 }); mesa.position.set(0, retrato ? -45.5 : -3, 4); cena.add(mesa)
  // monitor (de lado, virado para o patinho e para a câmera)
  // no celular o monitor sobe numa pilha de livros, com o patinho na frente
  const mx = retrato ? 1 : 24, my = retrato ? 21 : 0
  v.box(mx - 7, my, -14, 14, 1, 9, P.grafite2).box(mx - 2, my + 1, -12, 4, 6, 3, P.grafite2)
  if (retrato) [[-12, 25, P.azul], [-10, 23, P.profundo], [-13, 25, P.amarelo], [-11, 24, P.grafite2], [-12, 24, P.azul], [-10, 22, P.vermelho], [-11, 23, P.branco]].forEach(([x, w, c], i) => v.box(x, i * 3, -17, w, 3, 13, (a, y) => y % 3 === 1 && a > x ? "#e9e4d6" : c))
  cena.add(voxelMesh(v))
  const mon = new THREE.Group(); mon.position.set(mx, my + 19.5, -9); mon.rotation.y = retrato ? -0.1 : -0.3
  mon.add(voxelMesh(new Voxels().box(-20, -13, -1, 41, 27, 2, (x, y) => (y === -13 ? P.linha : "#1b1b28"))))
  const tela = new THREE.Mesh(new THREE.PlaneGeometry(38, 24), new THREE.MeshStandardMaterial({ color: "#000", emissive: "#fff", emissiveMap: telaDeCodigo(), emissiveIntensity: 1.9, roughness: 1 }))
  tela.position.set(0, 0.6, 1.02 - 0.45); mon.add(tela); cena.add(mon)
  // teclado
  const t = new Voxels().box(0, 0, 0, 25, 1, 9, P.grafite2), r = sorteio(4)
  for (let z = 0; z < 4; z++) for (let x = 0; x < 12; x++) t.set(x * 2 + 1, 1, z * 2 + 1, x === 11 && z === 1 ? P.vermelho : r() < 0.12 ? P.eletrico : P.branco)
  const teclado = voxelMesh(t); teclado.position.set(9, 0.5, 12); teclado.rotation.y = -0.12; if (!retrato) cena.add(teclado)
  // caneca
  const c = new Voxels()
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) { const q = Math.hypot(x, z); if (q < 3.6) for (let y = 0; y < 8; y++) if (q > 2.4 || y < 6) c.set(x, y, z, y === 5 && q <= 2.4 ? "#3a1c10" : y === 1 ? P.azul : P.branco) }
  c.box(4, 2, 0, 2, 1, 1, P.branco).box(4, 5, 0, 2, 1, 1, P.branco).box(5, 3, 0, 1, 2, 1, P.branco)
  const caneca = voxelMesh(c); caneca.position.set(retrato ? 19 : 45, 0.5, retrato ? 4 : 12); caneca.rotation.y = -0.5; cena.add(caneca)
  // planta
  const pl = new Voxels(); pl.box(-3, 0, -3, 7, 6, 7, (x, y) => y > 4 ? P.vermelho : P.profundo)
  ;[[0, 9, 0], [-3, 6, 1], [3, 7, -1], [1, 5, 3], [-1, 8, -3]].forEach(([dx, al, dz]) => { for (let i = 0; i <= al; i++) { const f = (i / al) ** 2; pl.box(Math.round(dx * f), 6 + i, Math.round(dz * f), 1 + (i > 2 && i < al), 1, 1 + (i > 2 && i < al), i % 3 ? "#1f9d55" : "#3ddc84") } })
  const planta = voxelMesh(pl); planta.position.set(retrato ? -19 : -32, retrato ? 0.5 : 7.3, -8); cena.add(planta)
  // livros
  const li = new Voxels().box(0, 0, 0, 16, 3, 11, (x, y, z) => y === 1 && x > 0 ? P.branco : P.azul).box(1, 3, 1, 13, 2, 9, (x, y, z) => P.amarelo).box(0, 5, 0, 14, 3, 10, (x, y) => y === 6 && x > 0 ? P.branco : P.grafite2)
  const livros = voxelMesh(li); livros.position.set(-39, 0.5, -13); livros.rotation.y = 0.1; livros.scale.setScalar(0.9); if (!retrato) cena.add(livros)
  // parede e patinho
  const parede = new THREE.Mesh(new THREE.PlaneGeometry(900, 500), new THREE.MeshStandardMaterial({ color: "#c40e24", roughness: 0.9 })); parede.position.z = -34; parede.receiveShadow = true; cena.add(parede)
  const pato = patinho({ oculos: true }); pato.position.set(retrato ? -2 : -13, 0.5, retrato ? 13 : 6); pato.rotation.y = -0.38; cena.add(pato)
  softbox(cena, "#ffe2c4", 22, 50, 40, [-50, 75, 60], [0, 5, 0])
  softbox(cena, "#7fa8ff", 12, 24, 20, [34, 40, 26], [-10, 8, 4])
  return { cena, alvo: [4, 14, 0], dir: [-0.06, 0.24, 1], fov: 22, raio: [54, 27], alvoRetrato: [0, 27, 0], retrato: 0.48,
    anima: s => { pato.position.y = 0.5 + Math.abs(Math.sin(s * 2)) * 0.8; pato.rotation.z = Math.sin(s * 2) * 0.03 } }
}

/* ---------- 2. Esc: o patinho é a tecla mais importante do teclado ---------- */
function tecla(w, cor, legenda, corLegenda, d = 16) {
  const g = new RoundedBoxGeometry(w, 11, d, 5, 1.5), p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const k = (p.getY(i) + 5.5) / 11; p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * k * Math.min(1, Math.abs(p.getX(i)) / 3) * 1.7); p.setZ(i, p.getZ(i) - Math.sign(p.getZ(i)) * k * Math.min(1, Math.abs(p.getZ(i)) / 3) * 1.5) }
  g.computeVertexNormals()
  const grupo = new THREE.Group()
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.5, clearcoat: 0.15, clearcoatRoughness: 0.5 })); m.castShadow = m.receiveShadow = true; m.position.y = 5.5; grupo.add(m)
  if (legenda) {
    const t = pixels(legenda), e = Math.min(0.85, (w - 6) / t.w), v = new Voxels()
    for (const [x, y] of t.cells) v.set(x, 0, -y, corLegenda)
    const l = voxelMesh(v, plastico({ roughness: 0.6, clearcoat: 0 }), 0.001); l.scale.set(e, 0.3, e); l.position.set(-t.w * e / 2 + e / 2, 11, t.h * e / 2 - e / 2); grupo.add(l)
  }
  return grupo
}
function esc(retrato) {
  const cena = new THREE.Scene()
  ambiente(cena, "#8f9cff", "#0a0a14", 0.7, P.preto)
  const base = bloco(420, 6, 170, "#0c0c13", 2); base.position.set(0, -3.5, 0); cena.add(base)
  const fileiras = [
    ["~", "!", "@", "#", "$", "%", "^", "&", "*", "(", ")", "-", "+"],
    ["Q", "{", "}", "R", "T", "Y", "U", "I", "O", "[", "]", "\\", "|"],
    ["A", "S", "D", "F", "=", "=>", "J", "K", "L", ":", ";", "\"", "'"],
    ["Z", "X", "C", "V", "B", "N", "M", "<", "/", ">", "?", "_", "."],
  ]
  const U = 17.4, teclas = []
  const PATO = [1, 5]
  for (let f = -4; f < 6; f++) {
    for (let c = -5; c < 19; c++) {
      if (f === PATO[0] && c === PATO[1]) continue
      if (!retrato && f === 2 && c === 4) continue
      const s = fileiras[((f % 4) + 4) % 4][((c % 13) + 13) % 13]
      const enter = !retrato && f === 2 && c === 3
      let cor = "#1b1b27", leg = P.branco
      if ("{}".includes(s)) { cor = P.azul } else if (s === "=>" || s === "/") { cor = P.branco; leg = P.preto } else if ((c * 7 + f * 3) % 11 === 0) cor = "#2c2c40"
      const k = enter ? tecla(U * 2 - 1.4, P.profundo, "ENTER", P.branco) : tecla(16, cor, s, leg)
      k.position.set((c - 5 + (enter ? 0.5 : 0)) * U + f * 4 - 4, ((c * 13 + f * 5) % 7) * 0.05, (f - 1) * U); cena.add(k); teclas.push(k)
    }
  }
  const px = PATO[0] * 4 - 4
  const pe = tecla(16, P.profundo); pe.position.set(px, -1.5, 0); cena.add(pe)
  const pato = patinho(); pato.scale.setScalar(0.82); pato.position.set(px + 0.3, 9.9, 0); pato.rotation.y = -0.55; cena.add(pato)
  softbox(cena, "#fff1dc", 26, 60, 60, [-60, 100, 60], [0, 0, 0])
  softbox(cena, P.vermelho, 16, 90, 24, [110, 32, -60], [0, 5, 0])
  softbox(cena, P.eletrico, 9, 90, 24, [-120, 30, -50], [0, 5, 0])
  return { cena, alvo: [-4, 14, 2], dir: [0.28, 0.72, 1], fov: 20, raio: [44, 27], foco: [px, 20, 4], bokeh: 5000, alvoRetrato: [0, 24, 2],
    anima: s => { const q = Math.max(0, Math.sin(s * 2.4)) ** 4 * 2.6; pe.position.y = -1.5 - q; pato.position.y = 9.9 - q; teclas.forEach((k, i) => { k.position.y = -2.4 * Math.max(0, Math.sin(s * 1.3 + i * 2.399)) ** 24 }) } }
}

/* ---------- 3. Merge: o histórico do git visto de cima ---------- */
function merge() {
  const cena = new THREE.Scene()
  ambiente(cena, "#ffb3ba", "#a50b1e", 0.75, P.profundo)
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ color: "#c40e24", roughness: 0.75 })); chao.rotation.x = -Math.PI / 2; chao.position.y = -0.5; chao.receiveShadow = true; cena.add(chao)
  const v = new Voxels()
  const trilho = (pts, cor, y = 0) => { for (let i = 0; i < pts.length - 1; i++) { let [x, z] = pts[i]; const [x1, z1] = pts[i + 1]; const dx = Math.sign(x1 - x), dz = Math.sign(z1 - z); for (;;) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (!v.has(x + a, y, z + b)) v.set(x + a, y, z + b, cor); if (x === x1 && z === z1) break; if (x !== x1) x += dx; if (z !== z1) z += dz } } }
  const no = (x, z, cor, n = 3) => { for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) if (Math.abs(a) + Math.abs(b) < n * 2 - 0) for (let y = 0; y < 4; y++) v.set(x + a, y, z + b, y === 3 && Math.max(Math.abs(a), Math.abs(b)) < n - 1 ? cor : P.branco) }
  // main reta, duas branches que saem e voltam, e uma que segue aberta
  trilho([[-240, 0], [240, 0]], P.branco)
  trilho([[-92, 0], [-70, -22], [-18, -22], [4, 0]], P.preto)
  trilho([[-58, 0], [-34, 24], [28, 24], [52, 0]], P.azul)
  trilho([[-6, 24], [14, 44], [240, 44]], P.amarelo)
  trilho([[30, 0], [54, -24], [240, -24]], P.preto)
  trilho([[-240, 44], [-120, 44], [-76, 0]], P.azul)
  ;[[-110, 0], [-58, 0], [-30, 0], [30, 0], [52, 0], [82, 0], [112, 0]].forEach(([x, z]) => no(x, z, P.profundo))
  ;[[-62, -22], [-44, -22], [-26, -22], [66, -24], [92, -24], [120, -24]].forEach(([x, z]) => no(x, z, P.preto))
  ;[[-26, 24], [-6, 24], [16, 24], [-130, 44]].forEach(([x, z]) => no(x, z, P.azul))
  ;[[28, 44], [54, 44], [84, 44], [116, 44]].forEach(([x, z]) => no(x, z, P.amarelo))
  // o merge: pedestal onde o patinho para
  v.box(-7, 0, -8, 23, 5, 17, (x, y) => y === 4 ? P.grafite2 : P.preto)
  cena.add(voxelMesh(v))
  const placa = (txt, x, z, cor, tinta) => {
    const t = pixels(txt), q = new Voxels(); q.box(-2, 0, -t.h - 1, t.w + 4, 2, t.h + 4, cor)
    for (const [a, b] of t.cells) q.set(a, 2, -b, tinta)
    const m = voxelMesh(q); m.scale.setScalar(0.62); m.position.set(x, 0, z); cena.add(m)
  }
  placa("main", -52, -6, P.branco, P.preto); placa("feat/quack", -64, -31, P.preto, P.branco); placa("fix/bug", -30, 38, P.azul, P.branco)
  placa("HEAD", -2, 17, P.amarelo, P.preto); placa("feat/ia", 40, 57, P.amarelo, P.preto); placa("release", 62, -33, P.preto, P.branco)
  const pato = patinho({ oculos: true }); pato.position.set(4, 4.5, 0); pato.rotation.y = -0.3; cena.add(pato)
  softbox(cena, "#fff0e0", 15, 90, 90, [-90, 140, 70], [0, 0, 0])
  return { cena, alvo: [2, 5, 6], dir: [0.55, 1.05, 1], fov: 18, raio: [66, 44], alvoRetrato: [-3, 5, 0], retrato: 0.68,
    anima: s => { pato.position.y = 4.5 + Math.abs(Math.sin(s * 2.2)) * 2 } }
}

/* ---------- 4. Deploy: o patinho cargueiro leva os contêineres ---------- */
function conteiner(cor, txt) {
  const L = 20, H = 8, D = 8, v = new Voxels()
  v.box(0, 0, 0, L, H, D, (x, y, z) => (y === 0 || y === H - 1 || x === 0 || x === L - 1) ? cor : x % 2 ? cor : new THREE.Color(cor).multiplyScalar(0.72).getStyle())
  const g = new THREE.Group(); g.add(voxelMesh(v))
  const t = pixels(txt), q = new Voxels(); for (const [a, b] of t.cells) q.set(a, b, 0, P.branco)
  const m = voxelMesh(q, plastico({ clearcoat: 0 }), 0.001); m.scale.set(0.8, 0.8, 0.3); m.position.set(L / 2 - t.w * 0.4 - 0.1, H / 2 - t.h * 0.4 - 0.1, D - 0.35); g.add(m)
  return g
}
function deploy(retrato) {
  const cena = new THREE.Scene()
  ambiente(cena, "#1c3fae", "#0b1a55", 0.85, "#071238")
  // mar: colunas de voxel, com crista clara e esteira atrás do pato
  const NX = retrato ? 110 : 170, NZ = retrato ? 140 : 96, onda = (x, z, s = 0) => 1.5 * Math.sin(x * 0.13 + z * 0.09 + s) + 1.1 * Math.sin(x * 0.06 - z * 0.17 + s * 0.7) + 0.6 * Math.sin(x * 0.31 + z * 0.22 + s * 1.3)
  const cubo = new Voxels().set(0, 0, 0, "#ffffff").geometry(0.07); cubo.scale(1, 9, 1)
  const agua = plastico({ roughness: 0.16, clearcoat: 0.8, clearcoatRoughness: 0.1 }), rampa = ["#0a2a9c", "#1547d8", P.azul, P.eletrico, P.gelo].map(c => new THREE.Color(c)), cor = new THREE.Color()
  const mar = new THREE.InstancedMesh(cubo, agua, NX * NZ); mar.receiveShadow = true
  const M = new THREE.Matrix4(), LADO = 2
  const molda = s => {
    let i = 0
    for (let a = 0; a < NX; a++) for (let b = 0; b < NZ; b++, i++) {
      const x = (a - NX / 2) * LADO, z = (b - NZ * (retrato ? 0.45 : 0.62)) * LADO, h = onda(x, z, s)
      M.makeScale(LADO, 1, LADO); M.setPosition(x, Math.round(h * 1.25) / 1.25 - 5, z); mar.setMatrixAt(i, M)
      let k = (h + 3.2) / 6.4 * 3.1
      const atras = -x - 10, larg = 5 + atras * 0.2; if (atras > 0 && atras < 90 && Math.abs(Math.abs(z) - larg) < 1.6 && (a * 7 + b * 5) % 9 > atras / 14) k = 4
      if (Math.hypot(x * 0.62, z) < 11.5 && Math.hypot(x * 0.62, z) > 8.6) k = 4
      const n = Math.max(0, Math.min(3.999, k)) | 0; cor.lerpColors(rampa[n], rampa[n + 1], Math.min(1, k - n) * 0.6); if (k >= 4) cor.copy(rampa[4]); mar.setColorAt(i, cor)
    }
    mar.instanceMatrix.needsUpdate = true; mar.instanceColor.needsUpdate = true
  }
  molda(0); cena.add(mar)
  // lua vermelha em pixel, a assinatura quente da cena
  const l = new Voxels(); for (let x = -13; x <= 13; x++) for (let y = -13; y <= 13; y++) if (Math.hypot(x, y) < 13.4) l.set(x, y, 0, "#fff")
  const lua = new THREE.Mesh(l.geometry(0.05), brilho("#ff2e3f", 1.25)); lua.scale.setScalar(1.75); lua.position.set(...(retrato ? [14, 58, -150] : [46, 25, -150])); cena.add(lua)
  const r = sorteio(11), es = new THREE.BoxGeometry(0.9, 0.9, 0.9), me = brilho("#dfe8ff", 1.6)
  for (let i = 0; i < 90; i++) { const e = new THREE.Mesh(es, me); e.position.set((r() - 0.5) * 420, 14 + r() * 130, -170 - r() * 20); e.scale.setScalar(0.5 + r() * 0.9); if (Math.hypot(e.position.x - lua.position.x, e.position.y - lua.position.y) > 34) cena.add(e) }
  const barco = new THREE.Group(), pato = patinho(); pato.scale.setScalar(1.25); barco.add(pato)
  const carga = [[P.vermelho, "web", -19, 0], [P.azul, "api", -19, 8.1], [P.laranja, "db", -14.5, 16.2]]
  carga.forEach(([c, t, x, y], i) => { const k = conteiner(c, t); k.scale.setScalar(0.86); k.position.set(x + 0.6, 10.9 + y * 0.86, -3.4 + (i === 1 ? 0.6 : 0)); barco.add(k) })
  barco.position.set(2, -4.2, 0); barco.rotation.set(0, -0.22, 0.03); cena.add(barco)
  softbox(cena, "#ffe9d0", 34, 60, 60, [-50, 80, 90], [0, 8, 0])
  softbox(cena, P.vermelho, 26, 60, 30, [90, 40, -60], [0, 10, 0])
  return { cena, alvo: [4, 17, 0], dir: [0.1, 0.22, 1], fov: 26, raio: [50, 27], alvoRetrato: [1, 21, 0], retrato: 0.56,
    anima: s => { molda(s * 1.4); barco.position.y = -4.2 + Math.sin(s * 1.4) * 1.1; barco.rotation.z = 0.03 + Math.sin(s * 1.1) * 0.05 } }
}

export const CENAS = { debug, esc, merge, deploy }

/** Enquadra: a área `raio` (meia largura, meia altura) sempre cabe, em qualquer proporção. */
export function enquadra(def, cam, aspecto) {
  const [rw, rh] = def.raio, retrato = aspecto < 1
  const t = Math.tan(def.fov * Math.PI / 360), rwUtil = retrato ? rw * (def.retrato ?? 0.5) : rw
  const dist = Math.max(rh / t, rwUtil / (t * aspecto))
  cam.fov = def.fov; cam.aspect = aspecto; cam.near = 1; cam.far = 4000
  const alvo = new THREE.Vector3(...(retrato && def.alvoRetrato || def.alvo))
  cam.position.copy(alvo).addScaledVector(new THREE.Vector3(...def.dir).normalize(), dist)
  cam.lookAt(alvo); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
  return dist
}
