// Coleta de novidades: lê feeds RSS/Atom das fontes ativas e grava itens novos em news_items.
// Também lê uma página qualquer e devolve o texto, para o assistente analisar uma notícia.
import { lookup } from "node:dns/promises"
import net from "node:net"

import { XMLParser } from "fast-xml-parser"

const USER_AGENT = "lenke-conteudo/1.0 (+feed reader)"
const FETCH_TIMEOUT = 15_000
const MAX_FEED_BYTES = 5 * 1024 * 1024
const MAX_PAGE_BYTES = 3 * 1024 * 1024
const KEEP_DAYS = 120

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", textNodeName: "#text", processEntities: true, htmlEntities: true })

const asArray = (value) => (value === undefined || value === null ? [] : Array.isArray(value) ? value : [value])
const text = (value) => {
  if (value === undefined || value === null) return ""
  if (typeof value === "object") return text(value["#text"] ?? value["@href"] ?? "")
  return String(value)
}

export function stripHtml(html) {
  return String(html ?? "")
    .replace(/<(script|style|noscript|svg|nav|footer|header|form|aside)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|tr|blockquote|section|article)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&(mdash|ndash|hellip|rsquo|lsquo|rdquo|ldquo|middot);/g, (_, name) => ({ mdash: "—", ndash: "–", hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", middot: "·" })[name])
    .replace(/[ \t\f\v\r]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim()
}

function parseFeed(xml) {
  const doc = parser.parse(xml)
  if (doc.rss || doc["rdf:RDF"]) {
    const channel = doc.rss?.channel ?? doc["rdf:RDF"]
    const items = asArray(channel?.item ?? doc["rdf:RDF"]?.item)
    return items.map((item) => ({
      title: stripHtml(text(item.title)),
      url: text(item.link) || text(item.guid),
      summary: stripHtml(text(item.description) || text(item["content:encoded"])),
      published: text(item.pubDate) || text(item["dc:date"]),
    }))
  }
  if (doc.feed) {
    return asArray(doc.feed.entry).map((entry) => {
      const links = asArray(entry.link)
      const link = links.find((l) => typeof l === "object" && (!l["@rel"] || l["@rel"] === "alternate")) ?? links[0]
      return {
        title: stripHtml(text(entry.title)),
        url: typeof link === "object" ? link["@href"] : text(link),
        summary: stripHtml(text(entry.summary) || text(entry.content)),
        published: text(entry.published) || text(entry.updated),
      }
    })
  }
  throw new Error("Não é um feed RSS/Atom")
}

/** Bloqueia endereços internos (SSRF): só busca hosts públicos. */
async function assertPublicUrl(rawUrl) {
  const url = new URL(rawUrl)
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Só http e https.")
  const host = url.hostname.replace(/^\[|\]$/g, "")
  const addresses = net.isIP(host) ? [{ address: host }] : await lookup(host, { all: true })
  for (const { address } of addresses) {
    if (isPrivate(address)) throw new Error("Endereço interno não permitido.")
  }
  return url
}

function isPrivate(address) {
  if (net.isIPv4(address)) {
    const [a, b] = address.split(".").map(Number)
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
  }
  const lower = address.toLowerCase()
  if (lower.startsWith("::ffff:")) return isPrivate(lower.slice(7))
  return lower === "::1" || lower === "::" || lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80")
}

async function fetchText(rawUrl, maxBytes, accept) {
  let url = await assertPublicUrl(rawUrl)
  // Segue redirects manualmente para checar cada destino.
  for (let hop = 0; hop < 5; hop++) {
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_TIMEOUT),
      headers: { "user-agent": USER_AGENT, accept },
    })
    if (response.status >= 300 && response.status < 400 && response.headers.get("location")) {
      url = await assertPublicUrl(new URL(response.headers.get("location"), url).toString())
      continue
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const reader = response.body.getReader()
    const chunks = []
    let size = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > maxBytes) { await reader.cancel(); break }
      chunks.push(value)
    }
    return { body: Buffer.concat(chunks).toString("utf8"), finalUrl: url.toString(), contentType: response.headers.get("content-type") ?? "" }
  }
  throw new Error("Redirecionamentos demais.")
}

function validDate(value) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) || date.getTime() > Date.now() + 86400_000 ? null : date.toISOString()
}

export function createFeeds(store) {
  let running = null

  async function fetchSource(source) {
    try {
      const { body } = await fetchText(source.url, MAX_FEED_BYTES, "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5")
      const items = parseFeed(body).filter((item) => item.title && /^https?:\/\//.test(item.url ?? "")).slice(0, 60)
      let added = 0
      for (const item of items) {
        const { rowCount } = await store.pool.query(
          `insert into news_items (source_id, title, url, summary, published_at) values ($1, $2, $3, $4, $5)
           on conflict (url) do nothing`,
          [source.id, item.title.slice(0, 500), item.url.trim(), item.summary.slice(0, 1200), validDate(item.published)],
        )
        added += rowCount
      }
      await store.pool.query("update sources set last_fetched_at = now(), last_error = null where id = $1", [source.id])
      return { fonte: source.name, novos: added }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      await store.pool.query("update sources set last_fetched_at = now(), last_error = $2 where id = $1", [source.id, message.slice(0, 300)])
      return { fonte: source.name, erro: message }
    }
  }

  /** Atualiza todas as fontes ativas (uma execução por vez). */
  function refreshAll() {
    if (running) return running
    running = (async () => {
      const sources = (await store.pool.query("select * from sources where active order by name")).rows
      const results = []
      for (let i = 0; i < sources.length; i += 4) {
        results.push(...await Promise.all(sources.slice(i, i + 4).map(fetchSource)))
      }
      // Limpa itens antigos que não foram salvos nem usados.
      await store.pool.query(
        "delete from news_items where status in ('novo', 'descartado') and fetched_at < now() - make_interval(days => $1)",
        [KEEP_DAYS],
      )
      return results
    })().finally(() => { running = null })
    return running
  }

  async function refreshOne(id) {
    const { rows } = await store.pool.query("select * from sources where id::text = $1 or lower(name) = lower($1)", [String(id)])
    if (!rows[0]) throw new Error("Fonte não encontrada.")
    return fetchSource(rows[0])
  }

  /** Busca uma página e devolve título e texto (limitado), para análise. */
  async function readUrl(rawUrl, maxChars = 12_000) {
    const { body, finalUrl, contentType } = await fetchText(rawUrl, MAX_PAGE_BYTES, "text/html, application/xhtml+xml, text/plain;q=0.9, */*;q=0.5")
    if (/xml/.test(contentType) && /<(rss|feed)[\s>]/.test(body.slice(0, 2000))) {
      const items = parseFeed(body).slice(0, 20)
      return { url: finalUrl, titulo: "Feed", texto: items.map((item) => `- ${item.title} — ${item.url}`).join("\n") }
    }
    const title = stripHtml(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(body)?.[1] ?? "")
    const description = /<meta[^>]+(?:name|property)=["'](?:og:)?description["'][^>]+content=["']([^"']*)["']/i.exec(body)?.[1] ?? ""
    const main = /<article[\s\S]*?<\/article>/i.exec(body)?.[0] ?? /<main[\s\S]*?<\/main>/i.exec(body)?.[0] ?? body
    const content = stripHtml(main)
    return {
      url: finalUrl,
      titulo: title,
      descricao: stripHtml(description) || undefined,
      texto: content.length > maxChars ? `${content.slice(0, maxChars)}\n\n[… cortado em ${maxChars} caracteres]` : content,
    }
  }

  return { refreshAll, refreshOne, readUrl }
}
