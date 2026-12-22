// Ferramentas MCP do Conteúdo Lenke: planejar, criar e organizar posts de Instagram (@lenke.ai)
// e LinkedIn, e consultar as novidades de IA coletadas dos feeds.
import { z } from "zod"

import { FORMATS, NEWS_STATUSES, PLATFORMS, STATUSES, UserError, formatLocal, summarizePost } from "../store.mjs"

export const INSTRUCTIONS = `Conteúdo Lenke: planejamento de conteúdo do Lenke, tech lead de IA (Instagram @lenke.ai e LinkedIn), com olhar crítico sobre IA.
- Antes de criar ou sugerir conteúdo, leia o perfil editorial com ver_perfil (voz, público, estrutura de reel) e os pilares com listar_pilares.
- Fluxo de status: ideia → roteiro → producao → edicao → agendado → publicado (ou arquivado). Use mover_post para mudar o status e reordenar_coluna para mudar a ordem.
- Para pautas atuais: novidades lista o que foi coletado dos feeds de IA (atualizar_novidades busca de novo); ler_url lê uma notícia ou página. Complemente com sua própria busca na web e no X/Twitter quando disponível. Sempre cite a fonte (source_urls) e separe fato de opinião.
- Um bom post aqui tem: gancho forte (hook), ângulo crítico (critical_angle: o que ninguém está dizendo, riscos, custo, hype x realidade), roteiro (script) e legenda (caption) com CTA.
- Em reel, vídeo e story, o roteiro abre no teleprompter do app: escreva só o que será falado, um parágrafo por fala. Indicações de cena e texto na tela vão em notas ou em linhas [entre colchetes], que o teleprompter ignora.
- Peças visuais e prints ficam anexados no post via midias (use adicionar_midia / remover_midia ou midias_urls em criar_post), nunca soltos apenas em notas.
- Datas no fuso America/Sao_Paulo, no formato AAAA-MM-DD HH:MM. Textos em português do Brasil.
- Criar, editar, mover e reordenar são diretos. excluir_post é definitivo: só chame depois que o usuário confirmar; prefira arquivar (mover_post para arquivado).`

class ToolError extends Error {}
const ok = (data) => ({ content: [{ type: "text", text: JSON.stringify(data, null, 2) }], structuredContent: Array.isArray(data) ? { items: data } : data })
const fail = (message) => ({ content: [{ type: "text", text: message }], isError: true })

const READ = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
const WRITE = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false }
const WEB = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true }

const dateTime = z.string().min(10).max(40).describe("AAAA-MM-DD HH:MM (São Paulo) ou ISO 8601")
const postId = z.string().uuid().describe("id do post")
const postFields = {
  titulo: z.string().min(1).max(300).describe("Título interno do post"),
  plataforma: z.enum(PLATFORMS).describe("instagram, linkedin ou ambos"),
  formato: z.enum(FORMATS).describe("reel, carrossel, post, story, artigo, texto ou video"),
  pilar: z.string().max(120).nullable().describe("Pilar de conteúdo: id ou nome (null remove)"),
  gancho: z.string().max(2000).describe("Gancho dos primeiros 3 segundos / primeira linha"),
  angulo_critico: z.string().max(5000).describe("A visão crítica: hype x realidade, riscos, custos, o que ninguém está dizendo"),
  roteiro: z.string().max(30000).describe("Roteiro do reel/vídeo, texto do post ou slides do carrossel (markdown)"),
  legenda: z.string().max(5000).describe("Legenda/copy final"),
  hashtags: z.array(z.string().max(80)).max(40),
  cta: z.string().max(1000).describe("Chamada para ação"),
  notas: z.string().max(10000).describe("Notas livres: referências visuais, b-roll, ideias de edição"),
  fontes: z.array(z.string().url()).max(30).describe("URLs das fontes/novidades usadas"),
  agendado_para: dateTime.nullable(),
}

const optionalFields = Object.fromEntries(Object.entries(postFields).map(([key, schema]) => [key, schema.optional()]))

/** Converte os nomes em português das ferramentas para as colunas do banco. */
function toColumns(args) {
  const map = { titulo: "title", plataforma: "platform", formato: "format", pilar: "pillar", gancho: "hook", angulo_critico: "critical_angle", roteiro: "script", legenda: "caption", hashtags: "hashtags", cta: "cta", notas: "notes", fontes: "source_urls", agendado_para: "scheduled_at", status: "status", url_publicado: "published_url", publicado_em: "published_at" }
  const out = {}
  for (const [key, column] of Object.entries(map)) if (args[key] !== undefined) out[column] = args[key]
  return out
}

function fullPost(post) {
  return {
    ...summarizePost(post),
    angulo_critico: post.critical_angle,
    roteiro: post.script,
    legenda: post.caption,
    hashtags: post.hashtags,
    cta: post.cta,
    notas: post.notes,
    fontes: post.source_urls,
    midias: (post.media ?? []).map((m) => ({ id: m.id, arquivo: m.filename, url: m.url, posicao: m.position })),
    url_publicado: post.published_url,
    metricas: post.metrics,
    atualizado_em: formatLocal(post.updated_at),
  }
}

export function registerTools(server, { store, feeds }) {
  const tool = (name, config, handler) =>
    server.registerTool(name, config, async (args) => {
      try {
        return ok(await handler(args ?? {}))
      } catch (error) {
        if (error instanceof UserError || error instanceof ToolError) return fail(error.message)
        console.error(`mcp tool ${name} failed:`, error)
        return fail(`Erro ao executar ${name}: ${error instanceof Error ? error.message : error}`)
      }
    })

  // ---------- leitura ----------

  tool("visao_geral", {
    title: "Visão geral do planejamento",
    description: "Contagem de posts por status, próximos agendados, ritmo de publicação nos últimos 30 dias, pilares e novidades não lidas. Bom ponto de partida.",
    inputSchema: {},
    annotations: READ,
  }, () => store.overview())

  tool("ver_perfil", {
    title: "Ver perfil editorial",
    description: "Perfil editorial do Lenke: posicionamento, público, voz, estrutura de reel e regras. Leia antes de criar conteúdo.",
    inputSchema: {},
    annotations: READ,
  }, async () => {
    const profile = await store.getProfile()
    return { perfil: profile.content, atualizado_em: formatLocal(profile.updated_at) }
  })

  tool("listar_pilares", {
    title: "Listar pilares de conteúdo",
    description: "Pilares (temas recorrentes) com descrição e quantidade de posts ativos.",
    inputSchema: {},
    annotations: READ,
  }, async () => (await store.listPillars()).map(({ id, name, description, posts }) => ({ id, nome: name, descricao: description, posts })))

  tool("listar_posts", {
    title: "Listar posts",
    description: "Lista posts com filtros. Sem status, traz todos menos os arquivados, na ordem do quadro (status, posição).",
    inputSchema: {
      status: z.array(z.enum(STATUSES)).optional(),
      plataforma: z.enum(PLATFORMS).optional().describe("instagram ou linkedin também trazem os de 'ambos'"),
      formato: z.enum(FORMATS).optional(),
      pilar: z.string().optional().describe("id ou nome do pilar"),
      de: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Agendados/publicados a partir de AAAA-MM-DD"),
      ate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Até AAAA-MM-DD (inclusive)"),
      texto: z.string().max(200).optional().describe("Busca em título, gancho, roteiro, legenda e notas"),
      limite: z.number().int().min(1).max(500).optional(),
    },
    annotations: READ,
  }, async (args) => (await store.listPosts({
    status: args.status, platform: args.plataforma, format: args.formato, pillar: args.pilar,
    from: args.de, to: args.ate, text: args.texto, limit: args.limite, includeArchived: Boolean(args.status),
  })).map(summarizePost))

  tool("ver_post", {
    title: "Ver post",
    description: "Todos os campos de um post (roteiro, legenda, ângulo crítico, fontes, métricas) e o histórico de mudanças.",
    inputSchema: { id: postId },
    annotations: READ,
  }, async ({ id }) => ({
    ...fullPost(await store.getPost(id)),
    historico: (await store.postHistory(id)).map((event) => ({ ...event, created_at: formatLocal(event.created_at) })),
  }))

  tool("calendario", {
    title: "Calendário de publicações",
    description: "Posts agendados e publicados num período, agrupados por dia, e os dias sem nada. Use para achar buracos na agenda.",
    inputSchema: {
      de: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("AAAA-MM-DD"),
      ate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("AAAA-MM-DD (inclusive, até 92 dias)"),
      plataforma: z.enum(PLATFORMS).optional(),
    },
    annotations: READ,
  }, async ({ de, ate, plataforma }) => {
    const start = new Date(`${de}T12:00:00Z`)
    const end = new Date(`${ate}T12:00:00Z`)
    const days = Math.round((end - start) / 86400_000) + 1
    if (!(days >= 1 && days <= 92)) throw new ToolError("Período deve ter de 1 a 92 dias.")
    const posts = await store.listPosts({ from: de, to: ate, platform: plataforma, status: STATUSES.filter((s) => s !== "arquivado"), limit: 500 })
    const byDay = {}
    for (const post of posts) {
      const when = post.scheduled_at ?? post.published_at
      if (!when) continue
      const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(when))
      ;(byDay[day] ??= []).push(summarizePost(post))
    }
    const empty = []
    for (let i = 0; i < days; i++) {
      const day = new Date(start.getTime() + i * 86400_000).toISOString().slice(0, 10)
      if (!byDay[day]) empty.push(day)
    }
    return { dias: byDay, dias_sem_post: empty }
  })

  // ---------- escrita de posts ----------

  tool("criar_post", {
    title: "Criar post",
    description: "Cria um post (por padrão no status ideia). Preencha o máximo que puder: gancho, ângulo crítico, roteiro, legenda, CTA, fontes.",
    inputSchema: {
      ...optionalFields,
      titulo: postFields.titulo,
      status: z.enum(STATUSES).optional().describe("Padrão: ideia"),
      novidade_id: z.string().uuid().optional().describe("Se o post nasceu de uma novidade, o id dela (marca a novidade como usada e adiciona a URL às fontes)"),
      midias_urls: z.array(z.string().max(500)).max(30).optional().describe("URLs de peças/prints (/previews/... ou https://...) para anexar ao post"),
    },
    annotations: WRITE,
  }, async (args) => {
    const columns = toColumns(args)
    if (args.midias_urls) columns.media_urls = args.midias_urls
    if (args.novidade_id) {
      const news = await store.getNews(args.novidade_id)
      columns.source_urls = [...new Set([...(columns.source_urls ?? []), news.url])]
    }
    const post = await store.createPost(columns, "mcp")
    if (args.novidade_id) await store.setNewsStatus(args.novidade_id, "usado", post.id)
    return { criado: fullPost(post) }
  })

  tool("atualizar_post", {
    title: "Atualizar post",
    description: "Altera campos de um post. Só os campos enviados mudam. Para mudar status use mover_post.",
    inputSchema: {
      id: postId,
      ...optionalFields,
      url_publicado: z.string().url().nullable().optional(),
    },
    annotations: WRITE,
  }, async ({ id, ...rest }) => ({ atualizado: fullPost(await store.updatePost(id, toColumns(rest), "mcp")) }))

  tool("mover_post", {
    title: "Mudar status do post",
    description: "Move o post para outro status (vai para o fim da coluna). Para 'agendado' informe agendado_para se o post ainda não tiver data. Para 'publicado' pode informar url_publicado e publicado_em.",
    inputSchema: {
      id: postId,
      status: z.enum(STATUSES),
      agendado_para: dateTime.optional(),
      url_publicado: z.string().url().optional(),
      publicado_em: dateTime.optional(),
    },
    annotations: WRITE,
  }, async ({ id, ...rest }) => ({ atualizado: summarizePost(await store.updatePost(id, toColumns(rest), "mcp")) }))

  tool("reordenar_coluna", {
    title: "Reordenar coluna do quadro",
    description: "Define a ordem (prioridade) dos posts dentro de um status. Os ids vêm na nova ordem; posts de outros status são movidos para este. Posts da coluna que não estiverem na lista vão para o fim.",
    inputSchema: { status: z.enum(STATUSES), ids: z.array(postId).min(1).max(200) },
    annotations: WRITE,
  }, async ({ status, ids }) => {
    const rest = (await store.listPosts({ status: [status], limit: 500 })).map((post) => post.id).filter((id) => !ids.includes(id))
    await store.reorder(status, [...ids, ...rest], "mcp")
    return { status, ordem: (await store.listPosts({ status: [status], limit: 500 })).map(summarizePost) }
  })

  tool("registrar_metricas", {
    title: "Registrar métricas",
    description: "Guarda métricas de um post publicado (substitui só as chaves enviadas).",
    inputSchema: {
      id: postId,
      visualizacoes: z.number().int().min(0).optional(),
      alcance: z.number().int().min(0).optional(),
      curtidas: z.number().int().min(0).optional(),
      comentarios: z.number().int().min(0).optional(),
      salvamentos: z.number().int().min(0).optional(),
      compartilhamentos: z.number().int().min(0).optional(),
      novos_seguidores: z.number().int().min(0).optional(),
      observacao: z.string().max(1000).optional(),
    },
    annotations: WRITE,
  }, async ({ id, ...metrics }) => {
    const post = await store.getPost(id)
    const merged = { ...post.metrics, ...Object.fromEntries(Object.entries(metrics).filter(([, v]) => v !== undefined)), atualizado_em: new Date().toISOString() }
    return { metricas: (await store.updatePost(id, { metrics: merged }, "mcp")).metrics }
  })

  tool("excluir_post", {
    title: "Excluir post",
    description: "Apaga o post de vez. Só use depois de o usuário confirmar explicitamente; para tirar do quadro, prefira mover_post para arquivado.",
    inputSchema: { id: postId },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  }, async ({ id }) => {
    const post = await store.getPost(id)
    await store.deletePost(id)
    return { excluido: post.title }
  })

  tool("adicionar_midia", {
    title: "Anexar imagem/peça ao post",
    description: "Vincula uma peça visual ou print (/previews/... ou https://...) diretamente ao post, separado das notas.",
    inputSchema: {
      post_id: postId,
      url: z.string().min(1).max(500).describe("URL da imagem (/previews/... ou https://...)"),
      arquivo: z.string().max(140).optional().describe("Nome opcional do arquivo"),
    },
    annotations: WRITE,
  }, async ({ post_id, url, arquivo }) => ({ midia: await store.addPostMedia(post_id, { url, filename: arquivo }) }))

  tool("remover_midia", {
    title: "Remover imagem/peça do post",
    description: "Remove uma peça visual anexada ao post. Só use quando o usuário pedir.",
    inputSchema: { post_id: postId, media_id: z.string().uuid().describe("id da mídia") },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  }, async ({ post_id, media_id }) => {
    await store.deletePostMedia(post_id, media_id)
    return { removida: media_id }
  })

  // ---------- perfil e pilares ----------

  tool("atualizar_perfil", {
    title: "Atualizar perfil editorial",
    description: "Substitui o texto do perfil editorial (markdown). Leia com ver_perfil antes e mande o texto completo.",
    inputSchema: { perfil: z.string().min(1).max(30000) },
    annotations: WRITE,
  }, async ({ perfil }) => ({ perfil: (await store.setProfile(perfil)).content }))

  tool("salvar_pilar", {
    title: "Criar ou editar pilar",
    description: "Sem id cria um pilar; com id (ou nome atual) edita.",
    inputSchema: {
      id: z.string().max(120).optional().describe("id ou nome atual, para editar"),
      nome: z.string().min(1).max(80).optional(),
      descricao: z.string().max(1000).optional(),
      cor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    },
    annotations: WRITE,
  }, async ({ id, nome, descricao, cor }) => {
    const pillar = await store.savePillar({ id, name: nome, description: descricao, color: cor })
    return { id: pillar.id, nome: pillar.name, descricao: pillar.description, cor: pillar.color }
  })

  // ---------- novidades ----------

  tool("novidades", {
    title: "Novidades de IA coletadas",
    description: "Itens recentes dos feeds de IA (blogs, laboratórios, imprensa, Hacker News). Por padrão esconde os descartados. Use para achar pautas.",
    inputSchema: {
      status: z.array(z.enum(NEWS_STATUSES)).optional(),
      desde: z.string().optional().describe("AAAA-MM-DD; padrão: últimos 7 dias"),
      fonte: z.string().max(120).optional().describe("id ou parte do nome da fonte"),
      texto: z.string().max(200).optional(),
      limite: z.number().int().min(1).max(200).optional(),
    },
    annotations: READ,
  }, async ({ status, desde, fonte, texto, limite }) => {
    const since = desde ?? new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10)
    return (await store.listNews({ status, since, source: fonte, text: texto, limit: limite ?? 40 })).map((item) => ({
      id: item.id,
      titulo: item.title,
      fonte: item.source,
      url: item.url,
      data: formatLocal(item.published_at ?? item.fetched_at),
      status: item.status,
      resumo: item.summary.length > 400 ? `${item.summary.slice(0, 400)}…` : item.summary,
      post_id: item.post_id ?? undefined,
    }))
  })

  tool("marcar_novidade", {
    title: "Marcar novidade",
    description: "Marca uma novidade como salvo (quero usar), descartado ou usado (opcionalmente ligada a um post).",
    inputSchema: { id: z.string().uuid(), status: z.enum(NEWS_STATUSES), post_id: postId.optional() },
    annotations: WRITE,
  }, async ({ id, status, post_id: linkedPost }) => {
    const item = await store.setNewsStatus(id, status, linkedPost)
    return { id: item.id, titulo: item.title, status: item.status }
  })

  tool("atualizar_novidades", {
    title: "Buscar novidades agora",
    description: "Busca agora todos os feeds ativos (normalmente roda sozinho a cada 2 horas). Devolve quantos itens novos cada fonte trouxe.",
    inputSchema: {},
    annotations: { ...WRITE, openWorldHint: true },
  }, async () => ({ resultado: await feeds.refreshAll() }))

  tool("ler_url", {
    title: "Ler página",
    description: "Busca uma URL pública (notícia, post de blog, documentação, feed) e devolve título e texto, para você analisar e citar.",
    inputSchema: { url: z.string().url(), max_caracteres: z.number().int().min(1000).max(40000).optional() },
    annotations: WEB,
  }, async ({ url, max_caracteres }) => {
    try {
      return await feeds.readUrl(url, max_caracteres)
    } catch (error) {
      throw new ToolError(`Não consegui ler ${url}: ${error instanceof Error ? error.message : error}`)
    }
  })

  tool("listar_fontes", {
    title: "Listar fontes de novidades",
    description: "Feeds acompanhados, com última coleta, erro (se houver) e quantidade de itens.",
    inputSchema: {},
    annotations: READ,
  }, async () => (await store.listSources()).map((s) => ({ id: s.id, nome: s.name, url: s.url, tipo: s.kind, ativa: s.active, ultima_coleta: formatLocal(s.last_fetched_at), erro: s.last_error ?? undefined, itens: s.items })))

  tool("adicionar_fonte", {
    title: "Adicionar fonte de novidades",
    description: "Adiciona um feed RSS/Atom (blog, newsletter Substack, hnrss.org, ou um feed RSS de perfil/lista do X gerado por um serviço como rss.app) e já faz a primeira coleta.",
    inputSchema: { nome: z.string().min(1).max(120), url: z.string().url(), tipo: z.enum(["rss", "x"]).optional() },
    annotations: { ...WRITE, openWorldHint: true },
  }, async ({ nome, url, tipo }) => {
    const source = await store.addSource({ name: nome, url, kind: tipo })
    return { fonte: { id: source.id, nome: source.name, url: source.url }, coleta: await feeds.refreshOne(source.id) }
  })

  tool("remover_fonte", {
    title: "Desativar ou remover fonte",
    description: "Desativa (padrão) ou apaga uma fonte de novidades.",
    inputSchema: { id: z.string().max(120).describe("id ou nome"), apagar: z.boolean().optional() },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  }, async ({ id, apagar }) => {
    if (apagar) { await store.deleteSource(id); return { apagada: id } }
    const source = await store.updateSource(id, { active: false })
    return { desativada: source.name }
  })

  // ---------- prompts ----------

  server.registerPrompt("roteiro_reel", {
    title: "Roteiro de reel a partir de uma novidade",
    description: "Pesquisa uma novidade e cria o post com roteiro de reel com olhar crítico.",
    argsSchema: { tema: z.string().describe("Tema, URL ou id da novidade") },
  }, ({ tema }) => ({
    messages: [{ role: "user", content: { type: "text", text: `Leia ver_perfil e listar_pilares. Pesquise "${tema}" (use novidades, ler_url e sua busca na web). Depois crie com criar_post um reel de 30–60 s para o Instagram: gancho nos 3 primeiros segundos, contexto, 2–3 pontos concretos, o ângulo crítico (hype x realidade, riscos, custos), CTA, legenda e hashtags, citando as fontes. Mostre o roteiro final para eu revisar.` } }],
  }))

  server.registerPrompt("pauta_da_semana", {
    title: "Pauta da semana",
    description: "Propõe a pauta da semana a partir das novidades e dos buracos no calendário.",
    argsSchema: {},
  }, () => ({
    messages: [{ role: "user", content: { type: "text", text: "Leia ver_perfil, visao_geral, o calendario dos próximos 7 dias e as novidades dos últimos 7 dias (busque também no X/Twitter e na web, se puder). Proponha uma pauta com 3–5 posts equilibrando os pilares e Instagram/LinkedIn, cada um com gancho e ângulo crítico. Espere minha aprovação antes de criar os posts com criar_post." } }],
  }))
}
