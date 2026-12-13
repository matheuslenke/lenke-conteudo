// Conteúdo Lenke — app web sem build: quadro (kanban), calendário, novidades e estratégia.

const STATUS_LABEL = { ideia: "Ideia", roteiro: "Roteiro", producao: "Produção", edicao: "Edição", agendado: "Agendado", publicado: "Publicado", arquivado: "Arquivado" }
const PLATFORM_LABEL = { instagram: "Instagram", linkedin: "LinkedIn", ambos: "IG + LinkedIn" }
const FORMAT_LABEL = { reel: "Reel", carrossel: "Carrossel", post: "Post", story: "Story", artigo: "Artigo", texto: "Texto", video: "Vídeo" }
const METRICS = { visualizacoes: "Visualizações", alcance: "Alcance", curtidas: "Curtidas", comentarios: "Comentários", salvamentos: "Salvamentos", compartilhamentos: "Compartilhamentos", novos_seguidores: "Novos seguidores" }
const TZ = "America/Sao_Paulo"

const state = { meta: null, posts: [], filters: { text: "", platform: "", pillar: "", archived: false }, calMonth: null, newsStatus: "" }
const $ = (selector, root = document) => root.querySelector(selector)
const view = $("#view")

// ---------- utilidades ----------

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue
    if (key.startsWith("on")) el.addEventListener(key.slice(2), value)
    else if (key === "style" && typeof value === "object") Object.assign(el.style, value)
    else if (key === "dataset") Object.assign(el.dataset, value)
    else el.setAttribute(key, value === true ? "" : value)
  }
  for (const child of children.flat()) if (child !== null && child !== undefined && child !== false) el.append(child instanceof Node ? child : String(child))
  return el
}

async function api(path, { method = "GET", body } = {}) {
  const response = await fetch(`/api/${path}`, {
    method,
    headers: { "content-type": "application/json", "x-app": "1" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (response.status === 401) { location.href = `/login?next=${encodeURIComponent(location.pathname + location.hash)}`; throw new Error("login") }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error ?? `Erro ${response.status}`)
  return data
}

let toastTimer
function toast(message, error = false) {
  const el = $("#toast")
  el.textContent = message
  el.className = `show${error ? " error" : ""}`
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { el.className = "" }, 2600)
}
const guard = (fn) => async (...args) => { try { await fn(...args) } catch (error) { if (error.message !== "login") toast(error.message, true) } }

const dateKey = (iso) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(iso))
const fmtShort = (iso) => iso ? new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) : ""
const fmtDate = (iso) => iso ? new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit", month: "short" }).format(new Date(iso)) : ""
/** ISO → valor de <input type=datetime-local> em São Paulo. */
function toLocalInput(iso) {
  if (!iso) return ""
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso)).map((p) => [p.type, p.value]))
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}
const fromLocalInput = (value) => value ? value.replace("T", " ") : null

function pillarOf(post) { return state.meta.pillars.find((p) => p.id === post.pillar_id) }

// ---------- dados ----------

async function loadMeta() { state.meta = await api("bootstrap") }
async function loadPosts() { state.posts = await api(`posts${state.filters.archived ? "?arquivados=1" : ""}`) }

function filteredPosts() {
  const { text, platform, pillar } = state.filters
  const needle = text.trim().toLowerCase()
  return state.posts.filter((post) =>
    (!platform || post.platform === platform || post.platform === "ambos") &&
    (!pillar || post.pillar_id === pillar) &&
    (!needle || `${post.title} ${post.hook} ${post.script} ${post.caption} ${post.notes}`.toLowerCase().includes(needle)))
}

// ---------- navegação ----------

const VIEWS = { quadro: renderBoard, calendario: renderCalendar, novidades: renderNews, estrategia: renderStrategy }
function currentView() { const name = location.hash.slice(1); return VIEWS[name] ? name : "quadro" }
async function render() {
  const name = currentView()
  document.querySelectorAll("#tabs a").forEach((a) => a.classList.toggle("active", a.dataset.view === name))
  await guard(VIEWS[name])()
}
window.addEventListener("hashchange", render)

function filterBar(extra = []) {
  const { filters } = state
  return h("div", { class: "toolbar" },
    h("input", { type: "search", placeholder: "Buscar…", value: filters.text, oninput: (e) => { filters.text = e.target.value; rerenderSoon() } }),
    h("select", { onchange: (e) => { filters.platform = e.target.value; render() } },
      h("option", { value: "" }, "Todas as plataformas"),
      ["instagram", "linkedin"].map((p) => h("option", { value: p, selected: filters.platform === p }, PLATFORM_LABEL[p]))),
    h("select", { onchange: (e) => { filters.pillar = e.target.value; render() } },
      h("option", { value: "" }, "Todos os pilares"),
      state.meta.pillars.map((p) => h("option", { value: p.id, selected: filters.pillar === p.id }, p.name))),
    extra)
}
let rerenderTimer
function rerenderSoon() {
  clearTimeout(rerenderTimer)
  rerenderTimer = setTimeout(() => {
    const active = document.activeElement
    const position = active?.selectionStart
    render().then(() => { const input = $("input[type=search]"); if (input && active?.type === "search") { input.focus(); input.setSelectionRange(position, position) } })
  }, 200)
}

// ---------- cartão ----------

function card(post, { draggable = true } = {}) {
  const pillar = pillarOf(post)
  const when = post.status === "publicado" ? post.published_at : post.scheduled_at
  return h("article", {
    class: "card", draggable: draggable ? "true" : undefined, dataset: { id: post.id },
    style: pillar ? { "--pillar": pillar.color } : undefined,
    onclick: () => openEditor(post.id),
    ondragstart: (e) => { e.dataTransfer.setData("text/plain", post.id); e.dataTransfer.effectAllowed = "move"; e.currentTarget.classList.add("dragging") },
    ondragend: (e) => e.currentTarget.classList.remove("dragging"),
  },
  h("div", { class: "title" }, post.title),
  post.hook ? h("div", { class: "hook" }, post.hook) : null,
  h("div", { class: "tags" },
    h("span", { class: "chip" }, PLATFORM_LABEL[post.platform]),
    h("span", { class: "chip" }, FORMAT_LABEL[post.format]),
    when ? h("span", { class: "chip" }, `📅 ${fmtShort(when)}`) : null,
    post.metrics?.visualizacoes ? h("span", { class: "chip" }, `👁 ${Number(post.metrics.visualizacoes).toLocaleString("pt-BR")}`) : null))
}

// ---------- quadro ----------

async function renderBoard() {
  await loadPosts()
  const posts = filteredPosts()
  const statuses = state.meta.statuses.filter((s) => s !== "arquivado" || state.filters.archived)
  const board = h("div", { class: "board" }, statuses.map((status) => {
    const list = posts.filter((p) => p.status === status)
    const cards = h("div", { class: "cards" }, list.map((post) => card(post)))
    const column = h("section", { class: "column", dataset: { status } },
      h("h3", {}, STATUS_LABEL[status], h("span", {}, list.length)),
      cards,
      status === "ideia" ? h("button", { class: "add", onclick: () => openEditor(null, { status }) }, "+ Ideia") : null)
    setupDrop(column, cards, status)
    return column
  }))
  view.replaceChildren(
    filterBar([h("span", { class: "spacer" }), h("label", { class: "chip" }, h("input", { type: "checkbox", style: { width: "auto" }, checked: state.filters.archived, onchange: (e) => { state.filters.archived = e.target.checked; render() } }), "Mostrar arquivados")]),
    board)
}

function setupDrop(column, cards, status) {
  const marker = h("div", { class: "drop-marker" })
  const afterCard = (y) => [...cards.querySelectorAll(".card:not(.dragging)")].find((el) => y < el.getBoundingClientRect().top + el.offsetHeight / 2)
  column.addEventListener("dragover", (e) => {
    e.preventDefault()
    column.classList.add("drag-over")
    const before = afterCard(e.clientY)
    before ? cards.insertBefore(marker, before) : cards.append(marker)
  })
  column.addEventListener("dragleave", (e) => { if (!column.contains(e.relatedTarget)) { column.classList.remove("drag-over"); marker.remove() } })
  column.addEventListener("drop", guard(async (e) => {
    e.preventDefault()
    column.classList.remove("drag-over")
    const id = e.dataTransfer.getData("text/plain")
    const ids = [...cards.children].map((el) => (el === marker ? id : el.dataset.id)).filter((x, i, all) => x && (x !== id || all.indexOf(x) === i))
    if (!ids.includes(id)) ids.push(id)
    marker.remove()
    const post = state.posts.find((p) => p.id === id)
    if (status === "agendado" && post && !post.scheduled_at) {
      toast("Defina a data antes de agendar")
      openEditor(id, { status: "agendado" })
      return
    }
    // Só os cartões visíveis (filtrados) foram reordenados; os ocultos ficam depois.
    const hidden = state.posts.filter((p) => p.status === status && !ids.includes(p.id)).map((p) => p.id)
    await api("reorder", { method: "POST", body: { status, ids: [...ids, ...hidden] } })
    await render()
  }))
}

// ---------- calendário ----------

async function renderCalendar() {
  await loadPosts()
  const today = dateKey(new Date().toISOString())
  state.calMonth ??= today.slice(0, 7)
  const [year, month] = state.calMonth.split("-").map(Number)
  const first = new Date(Date.UTC(year, month - 1, 1))
  const start = new Date(first.getTime() - ((first.getUTCDay() + 6) % 7) * 86400_000) // semana começa na segunda
  const posts = filteredPosts()
  const byDay = {}
  for (const post of posts) {
    const when = post.status === "publicado" ? post.published_at ?? post.scheduled_at : post.scheduled_at
    if (when) (byDay[dateKey(when)] ??= []).push(post)
  }
  const shift = (delta) => { const d = new Date(Date.UTC(year, month - 1 + delta, 1)); state.calMonth = d.toISOString().slice(0, 7); render() }
  const monthName = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(first)
  const title = monthName[0].toUpperCase() + monthName.slice(1)

  const grid = h("div", { class: "calendar" }, ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map((d) => h("div", { class: "dow" }, d)))
  for (let i = 0; i < 42; i++) {
    const day = new Date(start.getTime() + i * 86400_000).toISOString().slice(0, 10)
    if (i >= 35 && day.slice(0, 7) !== state.calMonth) break
    const cell = h("div", { class: `day${day.slice(0, 7) !== state.calMonth ? " other" : ""}${day === today ? " today" : ""}`, dataset: { day } },
      h("span", { class: "num" }, Number(day.slice(8))),
      (byDay[day] ?? []).sort((a, b) => (a.scheduled_at ?? "").localeCompare(b.scheduled_at ?? "")).map((post) => {
        const pillar = pillarOf(post)
        return h("div", {
          class: `cal-item ${post.status}`, draggable: "true", title: `${post.title} — ${STATUS_LABEL[post.status]}`,
          style: pillar ? { "--pillar": pillar.color } : undefined,
          onclick: () => openEditor(post.id),
          ondragstart: (e) => e.dataTransfer.setData("text/plain", post.id),
        }, `${fmtShort(post.scheduled_at ?? post.published_at).slice(-5)} ${post.title}`)
      }))
    cell.addEventListener("dragover", (e) => { e.preventDefault(); cell.classList.add("drag-over") })
    cell.addEventListener("dragleave", () => cell.classList.remove("drag-over"))
    cell.addEventListener("drop", guard(async (e) => {
      e.preventDefault()
      cell.classList.remove("drag-over")
      const post = state.posts.find((p) => p.id === e.dataTransfer.getData("text/plain"))
      if (!post) return
      const time = post.scheduled_at ? toLocalInput(post.scheduled_at).slice(11) : "09:00"
      await api(`posts/${post.id}`, { method: "PATCH", body: { scheduled_at: `${day} ${time}` } })
      toast(`Agendado para ${day.split("-").reverse().join("/")} ${time}`)
      await render()
    }))
    grid.append(cell)
  }

  const unscheduled = posts.filter((p) => !p.scheduled_at && !["publicado", "arquivado"].includes(p.status))
  view.replaceChildren(
    filterBar([h("span", { class: "spacer" }), h("div", { class: "cal-head" },
      h("button", { onclick: () => shift(-1) }, "‹"), h("h2", {}, title), h("button", { onclick: () => shift(1) }, "›"),
      h("button", { class: "ghost", onclick: () => { state.calMonth = today.slice(0, 7); render() } }, "Hoje"))]),
    grid,
    h("section", { class: "unscheduled" },
      h("h3", {}, `Sem data (${unscheduled.length}) `, h("small", {}, "arraste para um dia")),
      h("div", { class: "cards" }, unscheduled.map((post) => card(post)))))
}

// ---------- novidades ----------

async function renderNews() {
  const items = await api(`news${state.newsStatus ? `?status=${state.newsStatus}` : ""}`)
  const needle = state.filters.text.trim().toLowerCase()
  const list = items.filter((item) => !needle || `${item.title} ${item.summary} ${item.source}`.toLowerCase().includes(needle))
  const setStatus = (item, status) => guard(async () => { await api(`news/${item.id}`, { method: "PATCH", body: { status } }); await render() })
  view.replaceChildren(
    h("div", { class: "toolbar" },
      h("input", { type: "search", placeholder: "Buscar novidades…", value: state.filters.text, oninput: (e) => { state.filters.text = e.target.value; rerenderSoon() } }),
      h("select", { onchange: (e) => { state.newsStatus = e.target.value; render() } },
        [["", "Novas e salvas"], ["novo", "Novas"], ["salvo", "Salvas"], ["usado", "Usadas"], ["descartado", "Descartadas"]].map(([value, label]) => h("option", { value, selected: state.newsStatus === value }, label))),
      h("span", { class: "spacer" }),
      h("button", { onclick: guard(async (e) => {
        e.target.disabled = true; e.target.textContent = "Buscando…"
        const results = await api("news/refresh", { method: "POST" })
        const added = results.reduce((sum, r) => sum + (r.novos ?? 0), 0)
        const errors = results.filter((r) => r.erro).length
        toast(`${added} novidades novas${errors ? ` · ${errors} fontes com erro` : ""}`)
        await render()
      }) }, "↻ Buscar agora")),
    list.length ? h("div", { class: "news" }, list.map((item) => h("article", { class: `news-item ${item.status}` },
      h("h4", {}, h("a", { href: item.url, target: "_blank", rel: "noopener noreferrer" }, item.title)),
      h("div", { class: "meta" }, h("span", {}, item.source ?? "—"), h("span", {}, fmtDate(item.published_at ?? item.fetched_at)), item.status !== "novo" ? h("span", { class: "chip" }, item.status) : null),
      item.summary ? h("p", {}, item.summary.length > 320 ? `${item.summary.slice(0, 320)}…` : item.summary) : null,
      h("div", { class: "actions" },
        item.post_id
          ? h("button", { onclick: () => openEditor(item.post_id) }, "Ver post")
          : h("button", { class: "primary", onclick: guard(async () => { const post = await api(`news/${item.id}/idea`, { method: "POST" }); toast("Ideia criada"); await loadPosts(); openEditor(post.id) }) }, "→ Virar ideia"),
        item.status !== "salvo" ? h("button", { onclick: setStatus(item, "salvo") }, "★ Salvar") : h("button", { onclick: setStatus(item, "novo") }, "☆ Tirar"),
        item.status !== "descartado" ? h("button", { class: "ghost", onclick: setStatus(item, "descartado") }, "Descartar") : null))))
      : h("p", { class: "empty" }, "Nenhuma novidade. Clique em “Buscar agora” ou adicione fontes em Estratégia."))
}

// ---------- estratégia: visão geral, perfil, pilares, fontes ----------

async function renderStrategy() {
  const [overview, profile, sources] = await Promise.all([api("overview"), api("profile"), api("sources")])
  await loadMeta()

  const profileBox = h("textarea", { rows: 22, class: "mono" })
  profileBox.value = profile.content

  const pillarRows = state.meta.pillars.map((pillar) => {
    const color = h("input", { type: "color", value: pillar.color })
    const name = h("input", { value: pillar.name })
    const description = h("input", { value: pillar.description, placeholder: "Descrição" })
    return h("div", { class: "list-row" }, color, h("div", { class: "grow" }, name, description),
      h("small", {}, `${pillar.posts} posts`),
      h("button", { onclick: guard(async () => { await api(`pillars/${pillar.id}`, { method: "PATCH", body: { name: name.value, description: description.value, color: color.value } }); toast("Pilar salvo"); await render() }) }, "Salvar"),
      h("button", { class: "ghost danger", onclick: guard(async () => { if (!confirm(`Apagar o pilar "${pillar.name}"? Os posts ficam sem pilar.`)) return; await api(`pillars/${pillar.id}`, { method: "DELETE" }); await render() }) }, "✕"))
  })
  const newPillar = h("input", { placeholder: "Novo pilar" })

  const newSourceName = h("input", { placeholder: "Nome" })
  const newSourceUrl = h("input", { placeholder: "URL do feed RSS/Atom", type: "url" })

  view.replaceChildren(
    h("div", { class: "stats" }, state.meta.statuses.filter((s) => s !== "arquivado").map((status) =>
      h("div", { class: "stat" }, h("b", {}, overview.por_status[status]), h("span", {}, STATUS_LABEL[status]))),
      h("div", { class: "stat" }, h("b", {}, overview.publicados_30_dias.reduce((sum, row) => sum + row.total, 0)), h("span", {}, "publicados em 30 dias")),
      h("div", { class: "stat" }, h("b", {}, overview.novidades_nao_lidas_7_dias), h("span", {}, "novidades (7 dias)"))),
    h("div", { class: "strategy" },
      h("section", { class: "panel" },
        h("h2", {}, "Perfil editorial ", h("small", {}, "— o assistente lê isto antes de criar conteúdo")),
        profileBox,
        h("div", { class: "inline-form" }, h("span", { class: "spacer", style: { flex: 1 } }),
          h("button", { class: "primary", onclick: guard(async () => { await api("profile", { method: "PUT", body: { content: profileBox.value } }); toast("Perfil salvo") }) }, "Salvar perfil"))),
      h("div", {},
        h("section", { class: "panel" },
          h("h2", {}, "Pilares de conteúdo"),
          pillarRows,
          h("div", { class: "inline-form" }, newPillar,
            h("button", { onclick: guard(async () => { if (!newPillar.value.trim()) return; await api("pillars", { method: "POST", body: { name: newPillar.value } }); await render() }) }, "Adicionar"))),
        h("section", { class: "panel" },
          h("h2", {}, "Fontes de novidades"),
          sources.map((source) => h("div", { class: "list-row" },
            h("input", { type: "checkbox", style: { width: "auto" }, checked: source.active, title: "Ativa", onchange: guard(async (e) => { await api(`sources/${source.id}`, { method: "PATCH", body: { active: e.target.checked } }) }) }),
            h("div", { class: "grow" }, h("div", {}, source.name, source.kind === "x" ? " 𝕏" : ""),
              h("small", { class: source.last_error ? "err-text" : "" }, source.last_error ? `Erro: ${source.last_error}` : `${source.items} itens · ${source.last_fetched_at ? `coletado ${fmtShort(source.last_fetched_at)}` : "ainda não coletado"}`)),
            h("button", { class: "ghost danger", onclick: guard(async () => { if (!confirm(`Remover a fonte "${source.name}"?`)) return; await api(`sources/${source.id}`, { method: "DELETE" }); await render() }) }, "✕"))),
          h("div", { class: "inline-form" }, newSourceName, newSourceUrl,
            h("button", { onclick: guard(async () => { await api("sources", { method: "POST", body: { name: newSourceName.value, url: newSourceUrl.value } }); toast("Fonte adicionada"); await render() }) }, "Adicionar")),
          h("p", {}, h("small", {}, "Para acompanhar perfis ou listas do X/Twitter, gere um feed RSS (ex.: rss.app) e adicione aqui."))))))
}

// ---------- editor de post ----------

const dialog = $("#editor")
const form = $("#post-form")
let editing = null

function fillSelect(select, values, labels, extra) {
  select.replaceChildren(...(extra ? [h("option", { value: "" }, extra)] : []), ...values.map((value) => h("option", { value }, labels ? labels[value] ?? value : value)))
}

async function openEditor(id, defaults = {}) {
  const post = id ? await api(`posts/${id}`).catch((error) => { toast(error.message, true); return null }) : null
  if (id && !post) return
  editing = post
  fillSelect(form.status, state.meta.statuses, STATUS_LABEL)
  fillSelect(form.platform, state.meta.platforms, PLATFORM_LABEL)
  fillSelect(form.format, state.meta.formats, FORMAT_LABEL)
  form.pillar_id.replaceChildren(h("option", { value: "" }, "— sem pilar —"), ...state.meta.pillars.map((p) => h("option", { value: p.id }, p.name)))
  const values = { status: "ideia", platform: "instagram", format: "reel", ...post, ...defaults }
  for (const name of ["title", "status", "platform", "format", "hook", "critical_angle", "script", "caption", "cta", "notes", "published_url"]) form[name].value = values[name] ?? ""
  form.pillar_id.value = values.pillar_id ?? ""
  form.hashtags.value = (values.hashtags ?? []).join(" ")
  form.source_urls.value = (values.source_urls ?? []).join("\n")
  form.scheduled_at.value = toLocalInput(values.scheduled_at)
  form.published_at.value = toLocalInput(values.published_at)
  $("#metric-grid").replaceChildren(...Object.entries(METRICS).map(([key, label]) =>
    h("label", {}, label, h("input", { type: "number", min: 0, name: `m_${key}`, value: values.metrics?.[key] ?? "" }))))
  $("#delete-post").hidden = !post
  $("#history").replaceChildren()
  if (post) {
    api(`posts/${post.id}/history`).then((events) => $("#history").replaceChildren(...events.map((ev) =>
      h("li", {}, `${fmtShort(ev.created_at)} · ${ev.kind === "status" ? `${STATUS_LABEL[ev.detail.de]} → ${STATUS_LABEL[ev.detail.para]}` : ev.kind} (${ev.actor === "mcp" ? "assistente" : "web"})`)))).catch(() => {})
  }
  dialog.showModal()
  if (!post) form.title.focus()
}

form.addEventListener("submit", guard(async (e) => {
  e.preventDefault()
  const metrics = { ...(editing?.metrics ?? {}) }
  for (const key of Object.keys(METRICS)) {
    const value = form[`m_${key}`].value
    if (value === "") delete metrics[key]
    else metrics[key] = Number(value)
  }
  const body = {
    title: form.title.value, status: form.status.value, platform: form.platform.value, format: form.format.value,
    pillar_id: form.pillar_id.value || null,
    hook: form.hook.value, critical_angle: form.critical_angle.value, script: form.script.value, caption: form.caption.value,
    cta: form.cta.value, notes: form.notes.value, published_url: form.published_url.value || null,
    hashtags: form.hashtags.value, source_urls: form.source_urls.value.split(/\s+/).filter(Boolean),
    scheduled_at: fromLocalInput(form.scheduled_at.value), published_at: fromLocalInput(form.published_at.value),
    metrics,
  }
  if (editing) await api(`posts/${editing.id}`, { method: "PATCH", body })
  else await api("posts", { method: "POST", body })
  dialog.close()
  toast("Post salvo")
  await render()
}))

$("#delete-post").addEventListener("click", guard(async () => {
  if (!editing || !confirm(`Excluir "${editing.title}" de vez? Para só tirar do quadro, mude o status para Arquivado.`)) return
  await api(`posts/${editing.id}`, { method: "DELETE" })
  dialog.close()
  toast("Post excluído")
  await render()
}))

$("#copy-post").addEventListener("click", guard(async () => {
  const text = [form.caption.value.trim(), form.cta.value.trim(), form.hashtags.value.trim()].filter(Boolean).join("\n\n")
  await navigator.clipboard.writeText(text)
  toast("Legenda copiada")
}))

dialog.addEventListener("click", (e) => { if (e.target === dialog || e.target.closest("[data-close]")) dialog.close() })
$("#new-post").addEventListener("click", () => openEditor(null))
document.addEventListener("keydown", (e) => {
  if (e.key === "n" && !dialog.open && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) { e.preventDefault(); openEditor(null) }
})

// ---------- início ----------

await guard(loadMeta)()
if (state.meta) await render()
