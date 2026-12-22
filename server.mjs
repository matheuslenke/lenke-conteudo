// Conteúdo Lenke: app web (quadro, calendário, novidades) + API JSON + servidor MCP remoto.
import { readFile, stat } from "node:fs/promises"
import http from "node:http"
import path from "node:path"
import { fileURLToPath } from "node:url"

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js"

import { createAuth } from "./auth.mjs"
import { createFeeds } from "./feeds.mjs"
import { INSTRUCTIONS, registerTools } from "./mcp/tools.mjs"
import { ALLOWED_IMAGE_TYPES, FORMATS, MAX_MEDIA_BYTES, PLATFORMS, STATUSES, UserError, createStore } from "./store.mjs"

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT ?? 8080)
const PUBLIC_URL = required("PUBLIC_URL").replace(/\/$/, "")
const FEED_INTERVAL_MINUTES = Number(process.env.FEED_INTERVAL_MINUTES ?? 120)

function required(name) {
  const value = process.env[name]
  if (!value) throw new Error(`Missing environment variable ${name}`)
  return value
}

const store = createStore(required("DATABASE_URL"))
const feeds = createFeeds(store)
const auth = createAuth({
  pool: store.pool,
  publicUrl: PUBLIC_URL,
  ownerEmail: (process.env.OWNER_EMAIL ?? "").trim().toLowerCase(),
  passwordHash: required("OWNER_PASSWORD_HASH"),
  sessionSecret: required("SESSION_SECRET"),
})

// ---------- helpers ----------

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status }
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on("data", (chunk) => {
      size += chunk.length
      if (size > limit) { reject(new HttpError(413, "Corpo grande demais")); req.destroy(); return }
      chunks.push(chunk)
    })
    req.on("end", () => resolve(Buffer.concat(chunks)))
    req.on("error", reject)
  })
}

const sendJson = (res, status, body) =>
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }).end(JSON.stringify(body))

async function readJson(req) {
  const raw = (await readBody(req, 512 * 1024)).toString("utf8")
  try { return raw ? JSON.parse(raw) : {} } catch { throw new HttpError(400, "JSON inválido") }
}

// ---------- MCP ----------

async function handleMcp(req, res) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "authorization, content-type, mcp-protocol-version, mcp-session-id, last-event-id",
      "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id",
    }).end()
    return
  }
  if (!await auth.authenticateBearer(req)) {
    res.writeHead(401, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Expose-Headers": "WWW-Authenticate",
      "WWW-Authenticate": `Bearer realm="conteudo-lenke", error="invalid_token", resource_metadata="${auth.resourceMetadataUrl}"`,
    }).end(JSON.stringify({ error: "invalid_token", error_description: "Missing, invalid or expired token" }))
    return
  }
  // Sem estado: GET (stream do servidor) e DELETE (encerrar sessão) não se aplicam.
  if (req.method !== "POST") {
    res.writeHead(405, { Allow: "POST", "Content-Type": "application/json" }).end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed." }, id: null }))
    return
  }
  let body
  try {
    body = JSON.parse((await readBody(req, 1024 * 1024)).toString("utf8"))
  } catch {
    res.writeHead(400, { "Content-Type": "application/json" }).end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32700, message: "Parse error" }, id: null }))
    return
  }
  const server = new McpServer({ name: "conteudo-lenke", title: "Conteúdo Lenke", version: "1.0.0" }, { instructions: INSTRUCTIONS })
  registerTools(server, { store, feeds })
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  res.on("close", () => { transport.close(); server.close() })
  await server.connect(transport)
  await transport.handleRequest(req, res, body)
}

// ---------- API JSON do app web ----------

async function handleApi(req, res, url) {
  // Mutations exigem o header do app: um formulário de outro site não consegue mandá-lo.
  if (req.method !== "GET" && req.headers["x-app"] !== "1") throw new HttpError(403, "Requisição sem o header do app")
  const parts = url.pathname.split("/").filter(Boolean).slice(1) // sem "api"
  const [resource, id, action, subId] = parts
  const q = url.searchParams
  const literal = `${req.method} ${parts.join("/")}`
  const route = literal === "POST news/refresh"
    ? literal
    : `${req.method} ${resource}${id ? "/:id" : ""}${action ? `/${action}` : ""}${subId ? (subId === "reorder" ? "/reorder" : "/:subId") : ""}`

  switch (route) {
    case "GET bootstrap":
      return { statuses: STATUSES, platforms: PLATFORMS, formats: FORMATS, pillars: await store.listPillars() }
    case "GET overview": return store.overview()
    case "GET posts": return store.listPosts({ includeArchived: q.get("arquivados") === "1", text: q.get("texto") || undefined, limit: 500 })
    case "POST posts": return store.createPost(await readJson(req))
    case "GET posts/:id": return store.getPost(id)
    case "PATCH posts/:id": return store.updatePost(id, await readJson(req))
    case "DELETE posts/:id": await store.deletePost(id); return { ok: true }
    case "GET posts/:id/history": return store.postHistory(id)
    case "POST posts/:id/media": {
      const contentType = String(req.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase()
      if (ALLOWED_IMAGE_TYPES.has(contentType)) {
        const data = await readBody(req, MAX_MEDIA_BYTES)
        const rawName = String(req.headers["x-filename"] ?? "")
        let filename = rawName
        try { filename = decodeURIComponent(rawName) } catch { /* mantém bruto */ }
        return store.addPostMedia(id, { filename, mimeType: contentType, data })
      }
      const body = await readJson(req)
      return store.addPostMedia(id, { filename: body.filename, mimeType: body.mime_type, url: body.url })
    }
    case "POST posts/:id/media/reorder": {
      const body = await readJson(req)
      return store.reorderPostMedia(id, body.ids)
    }
    case "DELETE posts/:id/media/:subId": await store.deletePostMedia(id, subId); return { ok: true }
    case "POST reorder": {
      const body = await readJson(req)
      if (!Array.isArray(body.ids)) throw new HttpError(400, "ids obrigatório")
      return { moved: await store.reorder(body.status, body.ids) }
    }
    case "GET profile": return store.getProfile()
    case "PUT profile": return store.setProfile((await readJson(req)).content)
    case "GET pillars": return store.listPillars()
    case "POST pillars": return store.savePillar(await readJson(req))
    case "PATCH pillars/:id": return store.savePillar({ ...await readJson(req), id })
    case "DELETE pillars/:id": await store.deletePillar(id); return { ok: true }
    case "GET news": return store.listNews({ status: q.get("status") || undefined, text: q.get("texto") || undefined, limit: 200 })
    case "PATCH news/:id": {
      const body = await readJson(req)
      return store.setNewsStatus(id, body.status, body.post_id)
    }
    case "POST news/:id/idea": {
      const news = await store.getNews(id)
      const post = await store.createPost({ title: news.title, notes: news.summary, source_urls: [news.url] })
      await store.setNewsStatus(id, "usado", post.id)
      return post
    }
    case "POST news/refresh": return feeds.refreshAll()
    case "GET sources": return store.listSources()
    case "POST sources": {
      const source = await store.addSource(await readJson(req))
      await feeds.refreshOne(source.id)
      return source
    }
    case "PATCH sources/:id": return store.updateSource(id, await readJson(req))
    case "DELETE sources/:id": await store.deleteSource(id); return { ok: true }
    default: throw new HttpError(404, "Rota não encontrada")
  }
}

// ---------- arquivos estáticos (build do Vite em web/dist) ----------

const DIST = path.join(ROOT, "web", "dist")
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".json": "application/json", ".woff2": "font/woff2" }
const CSP = "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"

/** Devolve o caminho de um arquivo do build, ou null. */
async function distFile(pathname) {
  const full = path.join(DIST, path.normalize(decodeURIComponent(pathname)))
  if (!full.startsWith(DIST + path.sep)) return null
  try { return (await stat(full)).isFile() ? full : null } catch { return null }
}

async function sendFile(res, full) {
  const name = path.basename(full)
  // Assets com hash no nome podem ficar em cache para sempre; o resto sempre revalida.
  const cache = full.includes(`${path.sep}assets${path.sep}`) ? "public, max-age=31536000, immutable" : "no-cache"
  res.writeHead(200, {
    "Content-Type": TYPES[path.extname(full)] ?? "application/octet-stream",
    "Cache-Control": cache,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
    ...(name === "index.html" ? { "Content-Security-Policy": CSP } : {}),
    ...(name === "sw.js" ? { "Service-Worker-Allowed": "/" } : {}),
  }).end(await readFile(full))
}

// ---------- servidor ----------

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", PUBLIC_URL)
  try {
    if (url.pathname === "/health") return sendJson(res, 200, { ok: true })
    if (url.pathname === "/mcp" || url.pathname === "/mcp/") return await handleMcp(req, res)
    if (await auth.handle(req, res, url, readBody)) return
    if (url.pathname.startsWith("/api/")) {
      if (!auth.hasSession(req)) return sendJson(res, 401, { error: "Faça login" })
      const mediaMatch = /^\/api\/media\/([0-9a-f-]+)$/i.exec(url.pathname)
      if (mediaMatch && (req.method === "GET" || req.method === "HEAD")) {
        const media = await store.getMedia(mediaMatch[1])
        if (!media.data && media.url) {
          res.writeHead(302, { Location: media.url, "Cache-Control": "no-store" }).end()
          return
        }
        const safeDisposition = media.filename.replace(/["\\\r\n]/g, "_")
        res.writeHead(200, {
          "Content-Type": media.mime_type,
          "Content-Length": media.data.length,
          "Cache-Control": "private, max-age=31536000, immutable",
          "X-Content-Type-Options": "nosniff",
          "Content-Disposition": `inline; filename="${safeDisposition}"`,
        })
        res.end(req.method === "HEAD" ? undefined : media.data)
        return
      }
      return sendJson(res, 200, await handleApi(req, res, url))
    }
    if (req.method !== "GET" && req.method !== "HEAD") throw new HttpError(405, "Método não permitido")
    // Design system da marca: página aberta, sem login, para mandar a quem vai avaliar.
    if (url.pathname === "/design-system" || url.pathname === "/design-system/") {
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "same-origin",
        "X-Robots-Tag": "noindex",
        "Content-Security-Policy": "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      }).end(await readFile(path.join(ROOT, "docs", "design-system-lenke.html")))
      return
    }
    // Arquivos do build (JS, CSS, ícones, manifest, service worker e a casca index.html) não têm
    // dados: são públicos. O service worker precisa baixar /index.html para instalar.
    const file = url.pathname !== "/" ? await distFile(url.pathname) : null
    if (file) return await sendFile(res, file)
    if (path.extname(url.pathname)) throw new HttpError(404, "Não encontrado")
    // Página viva do design system: a casca do app, sem dados. O cliente abre a versão sem login.
    if (url.pathname === "/design" || url.pathname === "/design/") {
      res.setHeader("X-Robots-Tag", "noindex")
      return await sendFile(res, path.join(DIST, "index.html"))
    }
    // Navegação: o app exige sessão.
    if (!auth.hasSession(req)) {
      res.writeHead(303, { Location: `/login?next=${encodeURIComponent(url.pathname + url.search)}` }).end()
      return
    }
    await sendFile(res, path.join(DIST, "index.html"))
  } catch (error) {
    const status = error instanceof HttpError ? error.status : error instanceof UserError ? 400 : 500
    if (status === 500) console.error(`${req.method} ${url.pathname} failed:`, error)
    if (!res.headersSent) sendJson(res, status, { error: status === 500 ? "Erro interno" : error.message })
  }
})

await store.migrate(path.join(ROOT, "migrations"))

if (process.argv[2] === "token") {
  // node server.mjs token "nome do cliente" [dias] → token pessoal para clientes MCP sem OAuth.
  console.log(await auth.createPersonalToken(process.argv[3] ?? "pessoal", Number(process.argv[4] ?? 365)))
  process.exit(0)
}

server.listen(PORT, () => console.log(`conteudo-lenke on :${PORT} (${PUBLIC_URL})`))

if (FEED_INTERVAL_MINUTES > 0) {
  const refresh = () => feeds.refreshAll()
    .then((results) => console.log(`feeds: ${results.map((r) => `${r.fonte}=${r.erro ? "erro" : r.novos}`).join(", ")}`))
    .catch((error) => console.error("feeds failed:", error))
  setTimeout(refresh, 20_000)
  setInterval(refresh, FEED_INTERVAL_MINUTES * 60_000)
}
