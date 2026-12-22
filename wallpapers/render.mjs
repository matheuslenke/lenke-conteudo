// Gera os PNGs com path tracing: node render.mjs [cenas] [formatos] [amostras]
// ex.: node render.mjs debug,esc celular 400 · node render.mjs todas previa 60
import { readFile, writeFile, mkdir } from "node:fs/promises"
import http from "node:http"
import esbuild from "esbuild"
import { chromium } from "playwright-core"

const FORMATOS = { macbook: [3024, 1964], ultrawide: [3440, 1440], "4k": [3840, 2160], celular: [1320, 2868], previa: [960, 600], previacel: [420, 912], previaultra: [1146, 480] }
const TODAS = ["debug", "esc", "merge", "deploy"]
const [c = "todas", f = "macbook,ultrawide,celular", n = "180"] = process.argv.slice(2)
const raiz = new URL(".", import.meta.url)
const js = (await esbuild.build({ entryPoints: [new URL("src/render.js", raiz).pathname], bundle: true, write: false, format: "iife", nodePaths: [new URL("node_modules", raiz).pathname] })).outputFiles[0].text
const fonte = await readFile(new URL("../web/public/fonts/silkscreen-400.woff2", raiz))
const html = `<!doctype html><meta charset=utf-8><style>@font-face{font-family:Silkscreen;src:url(/f.woff2)}body{margin:0}</style><body><script src=/r.js></script>`
const srv = http.createServer((q, r) => {
  const [t, b] = q.url === "/r.js" ? ["text/javascript", js] : q.url === "/f.woff2" ? ["font/woff2", fonte] : ["text/html", html]
  r.writeHead(200, { "content-type": t }).end(b)
}).listen(0, "127.0.0.1")
await new Promise(k => srv.once("listening", k))
const nav = await chromium.launch({ channel: process.env.CHROMIUM ? undefined : "chrome", executablePath: process.env.CHROMIUM, args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] })
await mkdir(new URL("out/", raiz), { recursive: true })
for (const cena of c === "todas" ? TODAS : c.split(",")) for (const fmt of f.split(",")) {
  const p = await nav.newPage(); p.setDefaultTimeout(0)
  p.on("console", m => m.type() === "error" && console.log("[erro]", m.text().slice(0, 600))); p.on("pageerror", e => console.log("[pageerror]", e.message))
  await p.goto(`http://127.0.0.1:${srv.address().port}/`)
  const [w, h] = FORMATOS[fmt], r = await p.evaluate(a => window.renderiza(...a), [cena, w, h, +n])
  await writeFile(new URL(`out/${cena}-${fmt}.png`, raiz), Buffer.from(r.png.split(",")[1], "base64"))
  console.log(cena, fmt, `${w}x${h}`, `${r.amostras} amostras`, `${r.s}s`); await p.close()
}
await nav.close(); srv.close()
