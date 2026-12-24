// Monta a versão animada em dist/ (index.html + live.js, com o three vindo do CDN).
// node live.mjs         só gera
// node live.mjs serve   gera e abre em http://127.0.0.1:4173
import { readFile, writeFile, mkdir } from "node:fs/promises"
import http from "node:http"
import esbuild from "esbuild"

const raiz = new URL(".", import.meta.url), dist = new URL("dist/", raiz)
await mkdir(dist, { recursive: true })
await esbuild.build({ entryPoints: [new URL("src/live.js", raiz).pathname], outfile: new URL("live.js", dist).pathname, bundle: true, format: "esm", target: "es2022", charset: "utf8", external: ["three", "three/*"] })
const fonte = await readFile(new URL("../web/public/fonts/silkscreen-400.woff2", raiz), "base64")
await writeFile(new URL("index.html", dist), (await readFile(new URL("src/live.html", raiz), "utf8")).replace("__FONTE__", `data:font/woff2;base64,${fonte}`))
if (process.argv[2] === "serve") http.createServer(async (q, r) => {
  const js = q.url.startsWith("/live.js")
  r.writeHead(200, { "content-type": js ? "text/javascript" : "text/html; charset=utf-8" }).end(await readFile(new URL(js ? "live.js" : "index.html", dist)))
}).listen(4173, "127.0.0.1", () => console.log("http://127.0.0.1:4173"))
