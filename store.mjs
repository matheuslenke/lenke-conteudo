// Acesso aos dados, compartilhado pela API web e pelo MCP: as duas fazem as mesmas operações.
import { readdir, readFile } from "node:fs/promises"
import path from "node:path"

import pg from "pg"

pg.types.setTypeParser(1082, (value) => value)

export const STATUSES = ["ideia", "roteiro", "producao", "edicao", "agendado", "publicado", "arquivado"]
export const PLATFORMS = ["instagram", "linkedin", "ambos"]
export const FORMATS = ["reel", "carrossel", "post", "story", "artigo", "texto", "video"]
export const NEWS_STATUSES = ["novo", "salvo", "descartado", "usado"]
export const TIME_ZONE = "America/Sao_Paulo"

export class UserError extends Error {}

const TEXT_FIELDS = ["title", "hook", "critical_angle", "script", "caption", "cta", "notes", "published_url"]
const ARRAY_FIELDS = ["hashtags", "source_urls"]
export const ALLOWED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"])
export const MAX_MEDIA_BYTES = 10 * 1024 * 1024

function inferMimeType(filename) {
  const lower = String(filename ?? "").toLowerCase()
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg"
  if (lower.endsWith(".webp")) return "image/webp"
  if (lower.endsWith(".gif")) return "image/gif"
  return "image/png"
}

function cleanFilename(name, mimeType) {
  const base = path.basename(String(name ?? "")).replace(/[^\w.\-()+ ]+/g, "_").trim()
  if (base) return base.slice(0, 140)
  const ext = mimeType === "image/jpeg" ? ".jpg" : mimeType === "image/webp" ? ".webp" : mimeType === "image/gif" ? ".gif" : ".png"
  return `imagem${ext}`
}

function validateMediaUrl(url) {
  const value = String(url ?? "").trim()
  if (/^\/previews\/[^\s"'<>]+$/i.test(value) && !value.includes("..")) return value
  if (/^https?:\/\/[^\s"'<>]+$/i.test(value)) return value
  throw new UserError("URL de mídia inválida. Use /previews/... ou http(s)://...")
}

function formatMediaRow(row) {
  return {
    id: row.id,
    filename: row.filename,
    mime_type: row.mime_type,
    url: row.url ?? `/api/media/${row.id}`,
    size_bytes: row.size_bytes ?? null,
    position: row.position,
    created_at: row.created_at,
  }
}

export function createStore(databaseUrl) {
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 10 })

  async function migrate(dir) {
    await pool.query("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())")
    const done = new Set((await pool.query("select name from schema_migrations")).rows.map((row) => row.name))
    for (const name of (await readdir(dir)).filter((file) => file.endsWith(".sql")).sort()) {
      if (done.has(name)) continue
      const client = await pool.connect()
      try {
        await client.query("begin")
        await client.query(await readFile(path.join(dir, name), "utf8"))
        await client.query("insert into schema_migrations (name) values ($1)", [name])
        await client.query("commit")
        console.log(`migration applied: ${name}`)
      } catch (error) {
        await client.query("rollback")
        throw new Error(`migration ${name} failed: ${error.message}`)
      } finally {
        client.release()
      }
    }
  }

  async function tx(fn) {
    const client = await pool.connect()
    try {
      await client.query("begin")
      const result = await fn(client)
      await client.query("commit")
      return result
    } catch (error) {
      await client.query("rollback")
      throw error
    } finally {
      client.release()
    }
  }

  // ---------- perfil e pilares ----------

  async function getProfile() {
    return (await pool.query("select content, updated_at from profile where id = 1")).rows[0] ?? { content: "" }
  }

  async function setProfile(content) {
    return (await pool.query(
      "insert into profile (id, content) values (1, $1) on conflict (id) do update set content = excluded.content, updated_at = now() returning content, updated_at",
      [String(content ?? "")],
    )).rows[0]
  }

  async function listPillars() {
    return (await pool.query(
      `select p.id, p.name, p.description, p.color, p.position,
              (select count(*)::int from posts where pillar_id = p.id and status <> 'arquivado') as posts
       from pillars p order by p.position, p.name`,
    )).rows
  }

  /** Aceita id ou nome (sem diferenciar maiúsculas). */
  async function resolvePillar(ref, db = pool) {
    if (ref === undefined) return undefined
    if (ref === null || ref === "") return null
    const { rows } = await db.query("select id from pillars where id::text = $1 or lower(name) = lower($1)", [String(ref)])
    if (!rows[0]) throw new UserError(`Pilar "${ref}" não encontrado. Use listar_pilares.`)
    return rows[0].id
  }

  async function savePillar({ id, name, description, color, position }) {
    if (id) {
      const { rows } = await pool.query(
        `update pillars set name = coalesce($2, name), description = coalesce($3, description),
           color = coalesce($4, color), position = coalesce($5, position)
         where id::text = $1 or lower(name) = lower($1) returning *`,
        [id, name ?? null, description ?? null, color ?? null, position ?? null],
      )
      if (!rows[0]) throw new UserError("Pilar não encontrado.")
      return rows[0]
    }
    if (!name?.trim()) throw new UserError("Informe o nome do pilar.")
    const { rows } = await pool.query(
      `insert into pillars (name, description, color, position)
       values ($1, $2, coalesce($3, '#6366f1'), coalesce($4, (select coalesce(max(position), 0) + 1 from pillars))) returning *`,
      [name.trim(), description ?? "", color ?? null, position ?? null],
    )
    return rows[0]
  }

  async function deletePillar(id) {
    const { rowCount } = await pool.query("delete from pillars where id::text = $1 or lower(name) = lower($1)", [id])
    if (!rowCount) throw new UserError("Pilar não encontrado.")
  }

  // ---------- posts ----------

  const POST_SELECT = `select p.*, pl.name as pillar_name, pl.color as pillar_color,
      (select actor from post_events where post_id = p.id and kind = 'criado' order by created_at limit 1) as created_by,
      coalesce(
        (select json_agg(
          json_build_object(
            'id', m.id,
            'filename', m.filename,
            'mime_type', m.mime_type,
            'url', coalesce(m.url, '/api/media/' || m.id::text),
            'size_bytes', m.size_bytes,
            'position', m.position,
            'created_at', m.created_at
          ) order by m.position, m.created_at
        ) from post_media m where m.post_id = p.id),
        '[]'::json
      ) as media
    from posts p left join pillars pl on pl.id = p.pillar_id`

  async function getPost(id, db = pool) {
    const { rows } = await db.query(`${POST_SELECT} where p.id::text = $1`, [String(id)])
    if (!rows[0]) throw new UserError(`Post ${id} não encontrado.`)
    return rows[0]
  }

  async function listPosts({ status, platform, format, pillar, from, to, text, includeArchived = false, limit = 200 } = {}) {
    const where = []
    const args = []
    const add = (sql, value) => { args.push(value); where.push(sql.replaceAll("$?", `$${args.length}`)) }
    if (status) add("p.status = any($?)", [].concat(status))
    else if (!includeArchived) where.push("p.status <> 'arquivado'")
    if (platform) add("(p.platform = $? or p.platform = 'ambos')", platform)
    if (format) add("p.format = $?", format)
    if (pillar) add("p.pillar_id = $?", await resolvePillar(pillar))
    if (from) add("coalesce(p.scheduled_at, p.published_at) >= $?", from)
    if (to) add("coalesce(p.scheduled_at, p.published_at) < ($?::date + 1)", to)
    if (text) add("(p.title || ' ' || p.hook || ' ' || p.script || ' ' || p.caption || ' ' || p.notes) ilike '%' || $? || '%'", text)
    args.push(Math.min(Math.max(Number(limit) || 200, 1), 500))
    const { rows } = await pool.query(
      `${POST_SELECT} ${where.length ? `where ${where.join(" and ")}` : ""}
       order by array_position($${args.length + 1}::text[], p.status), p.position, p.created_at limit $${args.length}`,
      [...args, STATUSES],
    )
    return rows
  }

  function cleanFields(input) {
    const out = {}
    for (const key of TEXT_FIELDS) if (input[key] !== undefined) out[key] = input[key] === null ? (key === "published_url" ? null : "") : String(input[key])
    for (const key of ARRAY_FIELDS) {
      if (input[key] === undefined) continue
      const list = Array.isArray(input[key]) ? input[key] : String(input[key] ?? "").split(/[\s,]+/)
      out[key] = list.map((item) => String(item).trim()).filter(Boolean).map((item) => key === "hashtags" ? item.replace(/^#?/, "#") : item)
    }
    if (input.platform !== undefined) {
      if (!PLATFORMS.includes(input.platform)) throw new UserError(`Plataforma inválida: ${input.platform}`)
      out.platform = input.platform
    }
    if (input.format !== undefined) {
      if (!FORMATS.includes(input.format)) throw new UserError(`Formato inválido: ${input.format}`)
      out.format = input.format
    }
    if (input.status !== undefined) {
      if (!STATUSES.includes(input.status)) throw new UserError(`Status inválido: ${input.status}`)
      out.status = input.status
    }
    for (const key of ["scheduled_at", "published_at"]) {
      if (input[key] === undefined) continue
      out[key] = input[key] ? parseDateTime(input[key]) : null
    }
    if (input.metrics !== undefined) out.metrics = input.metrics ?? {}
    if (out.title !== undefined && !out.title.trim()) throw new UserError("O título não pode ficar vazio.")
    return out
  }

  async function createPost(input, actor = "web") {
    const fields = cleanFields({ status: "ideia", ...input })
    if (!fields.title) throw new UserError("Informe o título do post.")
    return tx(async (db) => {
      const pillarId = await resolvePillar(input.pillar ?? input.pillar_id, db)
      if (pillarId !== undefined) fields.pillar_id = pillarId
      if (fields.status === "agendado" && !fields.scheduled_at) throw new UserError("Para agendar, informe a data (scheduled_at).")
      if (fields.status === "publicado" && !fields.published_at) fields.published_at = new Date().toISOString()
      const { rows: [{ next }] } = await db.query("select coalesce(max(position), 0) + 1 as next from posts where status = $1", [fields.status])
      fields.position = next
      const keys = Object.keys(fields)
      const { rows } = await db.query(
        `insert into posts (${keys.join(", ")}) values (${keys.map((_, i) => `$${i + 1}`).join(", ")}) returning id`,
        keys.map((key) => fields[key]),
      )
      await db.query("insert into post_events (post_id, kind, detail, actor) values ($1, 'criado', $2, $3)", [rows[0].id, { status: fields.status }, actor])
      if (Array.isArray(input.media_urls) && input.media_urls.length) {
        for (const [idx, rawUrl] of input.media_urls.entries()) {
          const url = validateMediaUrl(rawUrl)
          const filename = cleanFilename(url.split("/").pop(), inferMimeType(url))
          await db.query(
            "insert into post_media (post_id, filename, mime_type, url, position) values ($1, $2, $3, $4, $5)",
            [rows[0].id, filename, inferMimeType(filename), url, idx + 1],
          )
        }
      }
      return getPost(rows[0].id, db)
    })
  }

  async function updatePost(id, input, actor = "web") {
    const fields = cleanFields(input)
    return tx(async (db) => {
      const current = await getPost(id, db)
      const pillarId = await resolvePillar(input.pillar ?? input.pillar_id, db)
      if (pillarId !== undefined) fields.pillar_id = pillarId
      const nextStatus = fields.status ?? current.status
      const scheduled = fields.scheduled_at !== undefined ? fields.scheduled_at : current.scheduled_at
      if (nextStatus === "agendado" && !scheduled) throw new UserError("Para agendar, informe a data (scheduled_at).")
      if (fields.status && fields.status !== current.status) {
        if (fields.status === "publicado" && !(fields.published_at ?? current.published_at)) fields.published_at = new Date().toISOString()
        if (input.position === undefined) {
          const { rows: [{ next }] } = await db.query("select coalesce(max(position), 0) + 1 as next from posts where status = $1", [fields.status])
          fields.position = next
        }
        await db.query("insert into post_events (post_id, kind, detail, actor) values ($1, 'status', $2, $3)", [current.id, { de: current.status, para: fields.status }, actor])
      }
      if (input.position !== undefined) fields.position = Number(input.position)
      const keys = Object.keys(fields)
      if (keys.length) {
        await db.query(
          `update posts set ${keys.map((key, i) => `${key} = $${i + 2}`).join(", ")}, updated_at = now() where id = $1`,
          [current.id, ...keys.map((key) => fields[key])],
        )
      }
      return getPost(current.id, db)
    })
  }

  /** Coloca os ids na ordem dada dentro de um status (e move para esse status, se preciso). */
  async function reorder(status, ids, actor = "web") {
    if (!STATUSES.includes(status)) throw new UserError(`Status inválido: ${status}`)
    return tx(async (db) => {
      for (const [index, id] of ids.entries()) {
        const current = await getPost(id, db)
        if (current.status !== status) {
          if (status === "agendado" && !current.scheduled_at) throw new UserError(`"${current.title}" não tem data: agende antes de mover para agendado.`)
          await db.query("insert into post_events (post_id, kind, detail, actor) values ($1, 'status', $2, $3)", [current.id, { de: current.status, para: status }, actor])
        }
        await db.query(
          `update posts set status = $2, position = $3, updated_at = now(),
             published_at = case when $2 = 'publicado' then coalesce(published_at, now()) else published_at end
           where id = $1`,
          [current.id, status, index + 1],
        )
      }
      return ids.length
    })
  }

  async function deletePost(id) {
    const { rowCount } = await pool.query("delete from posts where id::text = $1", [String(id)])
    if (!rowCount) throw new UserError("Post não encontrado.")
  }

  async function postHistory(id) {
    return (await pool.query("select kind, detail, actor, created_at from post_events where post_id::text = $1 order by created_at desc limit 50", [String(id)])).rows
  }

  // ---------- mídias do post ----------

  async function addPostMedia(postId, { filename, mimeType, data, url }) {
    return tx(async (db) => {
      const post = await getPost(postId, db)
      const { rows: [{ next }] } = await db.query("select coalesce(max(position), 0) + 1 as next from post_media where post_id = $1", [post.id])
      if (data !== undefined && data !== null) {
        const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data)
        if (!buffer.length) throw new UserError("Arquivo vazio.")
        if (buffer.length > MAX_MEDIA_BYTES) throw new UserError("Imagem grande demais (máximo 10 MB).")
        const mime = String(mimeType ?? "").split(";")[0].trim().toLowerCase()
        if (!ALLOWED_IMAGE_TYPES.has(mime)) throw new UserError("Formato não suportado. Envie PNG, JPG, WebP ou GIF.")
        const safeName = cleanFilename(filename, mime)
        const { rows } = await db.query(
          `insert into post_media (post_id, filename, mime_type, data, size_bytes, position)
           values ($1, $2, $3, $4, $5, $6)
           returning id, filename, mime_type, url, size_bytes, position, created_at`,
          [post.id, safeName, mime, buffer, buffer.length, next],
        )
        return formatMediaRow(rows[0])
      }
      if (url) {
        const cleanUrl = validateMediaUrl(url)
        const mime = ALLOWED_IMAGE_TYPES.has(String(mimeType ?? "").toLowerCase()) ? String(mimeType).toLowerCase() : inferMimeType(filename || cleanUrl)
        const safeName = cleanFilename(filename || cleanUrl.split("/").pop(), mime)
        const { rows } = await db.query(
          `insert into post_media (post_id, filename, mime_type, url, position)
           values ($1, $2, $3, $4, $5)
           returning id, filename, mime_type, url, size_bytes, position, created_at`,
          [post.id, safeName, mime, cleanUrl, next],
        )
        return formatMediaRow(rows[0])
      }
      throw new UserError("Envie um arquivo de imagem ou uma URL válida.")
    })
  }

  async function getMedia(id) {
    const { rows } = await pool.query(
      "select id, post_id, filename, mime_type, url, data, size_bytes from post_media where id::text = $1",
      [String(id)],
    )
    if (!rows[0]) throw new UserError("Mídia não encontrada.")
    return rows[0]
  }

  async function deletePostMedia(postId, mediaId) {
    const { rowCount } = await pool.query(
      "delete from post_media where id::text = $1 and post_id::text = $2",
      [String(mediaId), String(postId)],
    )
    if (!rowCount) throw new UserError("Mídia não encontrada.")
  }

  async function reorderPostMedia(postId, mediaIds) {
    if (!Array.isArray(mediaIds) || !mediaIds.length) throw new UserError("Informe a ordem das mídias.")
    return tx(async (db) => {
      const post = await getPost(postId, db)
      for (const [index, mediaId] of mediaIds.entries()) {
        await db.query("update post_media set position = $3 where id::text = $1 and post_id = $2", [String(mediaId), post.id, index + 1])
      }
      return getPost(post.id, db)
    })
  }

  async function overview() {
    const [byStatus, upcoming, cadence, pillars, news] = await Promise.all([
      pool.query("select status, count(*)::int as total from posts group by status"),
      pool.query(`${POST_SELECT} where p.status in ('agendado', 'edicao', 'producao', 'roteiro') and p.scheduled_at >= now() - interval '1 day' order by p.scheduled_at limit 10`),
      pool.query(`select platform, format, count(*)::int as total from posts
                  where status = 'publicado' and published_at >= now() - interval '30 days' group by platform, format order by total desc`),
      listPillars(),
      pool.query("select count(*)::int as novas from news_items where status = 'novo' and fetched_at >= now() - interval '7 days'"),
    ])
    return {
      por_status: Object.fromEntries(STATUSES.map((status) => [status, byStatus.rows.find((row) => row.status === status)?.total ?? 0])),
      proximos: upcoming.rows.map(summarizePost),
      publicados_30_dias: cadence.rows,
      pilares: pillars.map(({ name, posts }) => ({ name, posts })),
      novidades_nao_lidas_7_dias: news.rows[0].novas,
    }
  }

  // ---------- fontes e novidades ----------

  async function listSources() {
    return (await pool.query(
      `select s.*, (select count(*)::int from news_items where source_id = s.id) as items from sources s order by s.name`,
    )).rows
  }

  async function addSource({ name, url, kind = "rss" }) {
    if (!/^https?:\/\//i.test(String(url ?? ""))) throw new UserError("Informe a URL do feed RSS/Atom (http ou https).")
    const { rows } = await pool.query(
      `insert into sources (name, url, kind) values ($1, $2, $3)
       on conflict (url) do update set name = excluded.name, active = true returning *`,
      [String(name || new URL(url).hostname), url, kind === "x" ? "x" : "rss"],
    )
    return rows[0]
  }

  async function updateSource(id, { active, name }) {
    const { rows } = await pool.query(
      "update sources set active = coalesce($2, active), name = coalesce($3, name) where id::text = $1 or lower(name) = lower($1) returning *",
      [String(id), active ?? null, name ?? null],
    )
    if (!rows[0]) throw new UserError("Fonte não encontrada.")
    return rows[0]
  }

  async function deleteSource(id) {
    const { rowCount } = await pool.query("delete from sources where id::text = $1 or lower(name) = lower($1)", [String(id)])
    if (!rowCount) throw new UserError("Fonte não encontrada.")
  }

  async function listNews({ status, source, since, text, limit = 50 } = {}) {
    const where = []
    const args = []
    const add = (sql, value) => { args.push(value); where.push(sql.replaceAll("$?", `$${args.length}`)) }
    if (status) add("n.status = any($?)", [].concat(status))
    else where.push("n.status <> 'descartado'")
    if (source) add("(s.id::text = $? or s.name ilike '%' || $? || '%')", String(source))
    if (since) add("coalesce(n.published_at, n.fetched_at) >= $?", parseDateTime(since))
    if (text) add("(n.title || ' ' || n.summary) ilike '%' || $? || '%'", text)
    args.push(Math.min(Math.max(Number(limit) || 50, 1), 200))
    const { rows } = await pool.query(
      `select n.id, n.title, n.url, n.summary, n.published_at, n.fetched_at, n.status, n.post_id, s.name as source
       from news_items n left join sources s on s.id = n.source_id
       ${where.length ? `where ${where.join(" and ")}` : ""}
       order by coalesce(n.published_at, n.fetched_at) desc limit $${args.length}`,
      args,
    )
    return rows
  }

  async function setNewsStatus(id, status, postId) {
    if (!NEWS_STATUSES.includes(status)) throw new UserError(`Status inválido: ${status}`)
    const { rows } = await pool.query(
      "update news_items set status = $2, post_id = coalesce($3, post_id) where id::text = $1 returning *",
      [String(id), status, postId ?? null],
    )
    if (!rows[0]) throw new UserError("Novidade não encontrada.")
    return rows[0]
  }

  async function getNews(id) {
    const { rows } = await pool.query("select n.*, s.name as source from news_items n left join sources s on s.id = n.source_id where n.id::text = $1", [String(id)])
    if (!rows[0]) throw new UserError(`Novidade ${id} não encontrada.`)
    return rows[0]
  }

  return {
    pool, migrate, tx,
    getProfile, setProfile, listPillars, savePillar, deletePillar, resolvePillar,
    getPost, listPosts, createPost, updatePost, reorder, deletePost, postHistory, overview,
    addPostMedia, getMedia, deletePostMedia, reorderPostMedia,
    listSources, addSource, updateSource, deleteSource, listNews, setNewsStatus, getNews,
  }
}

/** Aceita ISO com fuso, "AAAA-MM-DD HH:MM" ou "AAAA-MM-DD" (horário de São Paulo, 09:00 se sem hora). */
export function parseDateTime(value) {
  const text = String(value).trim()
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(text)) {
    const date = new Date(text)
    if (Number.isNaN(date.getTime())) throw new UserError(`Data inválida: ${value}`)
    return date.toISOString()
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(text)
  if (!match) throw new UserError(`Data inválida: ${value}. Use AAAA-MM-DD ou AAAA-MM-DD HH:MM.`)
  const [, y, m, d, hh = "09", mm = "00"] = match
  // São Paulo não tem horário de verão desde 2019: UTC-3 fixo.
  const date = new Date(`${y}-${m}-${d}T${hh}:${mm}:00-03:00`)
  if (Number.isNaN(date.getTime())) throw new UserError(`Data inválida: ${value}`)
  return date.toISOString()
}

export function formatLocal(iso) {
  if (!iso) return null
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, dateStyle: "short", timeStyle: "short" }).format(new Date(iso))
}

export function summarizePost(post) {
  return {
    id: post.id,
    titulo: post.title,
    status: post.status,
    plataforma: post.platform,
    formato: post.format,
    pilar: post.pillar_name ?? null,
    agendado_para: formatLocal(post.scheduled_at),
    publicado_em: formatLocal(post.published_at),
    gancho: post.hook || undefined,
  }
}
