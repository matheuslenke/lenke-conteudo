import * as THREE from "three"
import { WebGLPathTracer, PhysicalCamera, DenoiseMaterial } from "three-gpu-pathtracer"
import { CENAS, enquadra } from "./scenes.js"

/** O path tracer não lê InstancedMesh: vira uma malha só, com a cor de cada instância nos vértices. */
function desinstancia(cena) {
  const alvos = []; cena.traverse(o => o.isInstancedMesh && alvos.push(o))
  for (const im of alvos) {
    const g = im.geometry, n = g.attributes.position.count, T = im.count
    const pos = new Float32Array(n * T * 3), nor = new Float32Array(n * T * 3), col = new Float32Array(n * T * 4).fill(1)
    const M = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3(), c = new THREE.Color()
    for (let i = 0, k = 0; i < T; i++) {
      im.getMatrixAt(i, M); N.getNormalMatrix(M); im.getColorAt(i, c)
      for (let j = 0; j < n; j++, k += 3) {
        v.fromBufferAttribute(g.attributes.position, j).applyMatrix4(M).toArray(pos, k)
        v.fromBufferAttribute(g.attributes.normal, j).applyMatrix3(N).normalize().toArray(nor, k)
        c.toArray(col, k / 3 * 4)
      }
    }
    const f = new THREE.BufferGeometry()
    f.setAttribute("position", new THREE.BufferAttribute(pos, 3)); f.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); f.setAttribute("color", new THREE.BufferAttribute(col, 4))
    f.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * T * 2), 2))
    im.parent.add(new THREE.Mesh(f, im.material)); im.removeFromParent()
  }
}

window.renderiza = async (nome, w, h, amostras) => {
  await document.fonts.load("8px Silkscreen")
  const r = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: false })
  r.setPixelRatio(1); r.setSize(w, h); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1
  document.body.replaceChildren(r.domElement)
  const def = CENAS[nome](w < h), cam = new PhysicalCamera(def.fov, w / h, 1, 4000)
  enquadra(def, cam, w / h); desinstancia(def.cena)
  if (def.foco) { cam.focusDistance = cam.position.distanceTo(new THREE.Vector3(...def.foco)); cam.bokehSize = def.bokeh ?? 900; cam.apertureBlades = 0 } else cam.bokehSize = 0
  // Nesta versão do path tracer, clearcoat > 0 deixa a malha preta de forma intermitente.
  def.cena.traverse(o => { if (o.material) o.material.clearcoat = 0 })
  def.cena.updateMatrixWorld(true)
  const pt = new WebGLPathTracer(r)
  pt.bounces = 6; pt.filterGlossyFactor = 0.5; pt.textureSize.set(1024, 1024); pt.renderDelay = 0; pt.fadeDuration = 0; pt.minSamples = 1; pt.rasterizeScene = false; pt.dynamicLowRes = false
  const n = Math.ceil(w * h / 1.5e6); pt.tiles.set(n > 2 ? 2 : 1, n > 1 ? 2 : 1)
  pt.setScene(def.cena, cam)
  const gl = r.getContext(), px = new Uint8Array(4), t0 = performance.now()
  while (pt.samples < amostras) {
    pt.renderSample(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
    await new Promise(f => setTimeout(f))
    if (performance.now() - t0 > 540000) break
  }
  // o acúmulo está em linear; o denoise faz também o tone mapping e a conversão para sRGB
  const limpa = new DenoiseMaterial({ map: pt.target.texture, sigma: 2.5, kSigma: 1, threshold: 0.035, blending: THREE.NoBlending })
  const tela = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), limpa); tela.frustumCulled = false
  r.setRenderTarget(null); r.render(new THREE.Scene().add(tela), new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1))
  const fim = { amostras: Math.floor(pt.samples), s: Math.round((performance.now() - t0) / 1000), png: r.domElement.toDataURL("image/png") }
  pt.dispose(); r.dispose(); r.forceContextLoss()
  return fim
}
