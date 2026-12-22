import * as THREE from "three"
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js"
import { CENAS, enquadra } from "./scenes.js"

const tela = document.querySelector("canvas"), nav = document.querySelector("nav"), aviso = document.querySelector("#aviso")
const parado = matchMedia("(prefers-reduced-motion: reduce)")
let atual = null, camera = new THREE.PerspectiveCamera(), base = new THREE.Vector3(), alvo = new THREE.Vector3()
const mouse = { x: 0, y: 0, sx: 0, sy: 0 }

/** O WebGL comum não faz sombra de luz de área: a principal ganha uma direcional por cima. */
function luzes(cena) {
  const area = []; cena.traverse(o => o.isRectAreaLight && area.push(o))
  const d = new THREE.DirectionalLight(area[0].color, 2.1); d.position.copy(area[0].position).multiplyScalar(1.6); d.castShadow = true
  d.shadow.mapSize.set(2048, 2048); d.shadow.bias = -0.0006; d.shadow.normalBias = 0.25; d.shadow.radius = 5
  Object.assign(d.shadow.camera, { left: -110, right: 110, top: 90, bottom: -90, near: 10, far: 500 })
  area[0].intensity *= 0.35; cena.add(d, d.target)
}

function ajusta(r) {
  const w = innerWidth, h = innerHeight
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(w, h, false)
  if (atual.retrato !== w < h) return abre(r, atual.nome)
  enquadra(atual.def, camera, w / h); base.copy(camera.position)
  alvo.set(...(atual.retrato && atual.def.alvoRetrato || atual.def.alvo))
}

function abre(r, nome) {
  atual?.def.cena.traverse(o => { o.geometry?.dispose(); o.material?.emissiveMap?.dispose(); o.material?.dispose() })
  const retrato = innerWidth < innerHeight, def = CENAS[nome](retrato)
  luzes(def.cena); atual = { nome, def, retrato }
  nav.querySelectorAll("a").forEach(a => a.hash === "#" + nome ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"))
  ajusta(r)
}

function quadro(r, ms) {
  if (!parado.matches) {
    atual.def.anima(ms / 1000)
    mouse.sx += (mouse.x - mouse.sx) * 0.05; mouse.sy += (mouse.y - mouse.sy) * 0.05
  }
  const v = base.clone().sub(alvo).applyAxisAngle(new THREE.Vector3(0, 1, 0), -mouse.sx * 0.22)
  v.y += v.length() * mouse.sy * 0.06
  camera.position.copy(alvo).add(v); camera.lookAt(alvo); r.render(atual.def.cena, camera)
}

try {
  await document.fonts.load("8px Silkscreen")
  RectAreaLightUniformsLib.init()
  const r = new THREE.WebGLRenderer({ canvas: tela, antialias: true })
  r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap
  const rota = () => CENAS[location.hash.slice(1)] ? location.hash.slice(1) : "deploy"
  abre(r, rota()); aviso.remove()
  addEventListener("hashchange", () => abre(r, rota())); addEventListener("resize", () => ajusta(r))
  addEventListener("pointermove", e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1 })
  addEventListener("keydown", e => { const n = Object.keys(CENAS), i = n.indexOf(atual.nome) + ({ ArrowRight: 1, ArrowLeft: -1 }[e.key] ?? NaN); if (!isNaN(i)) location.hash = n[(i + n.length) % n.length] })
  document.querySelector("button").onclick = () => document.documentElement.requestFullscreen?.().catch(() => {})
  r.setAnimationLoop(ms => quadro(r, ms))
} catch (e) {
  console.error(e); aviso.textContent = "Este navegador não conseguiu abrir a cena 3D (WebGL)."
}
