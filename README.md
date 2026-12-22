# Conteúdo Lenke

Planejamento de conteúdo do Lenke, tech lead de IA: Instagram **@lenke.ai** e **LinkedIn**.
É um app web (quadro, calendário, novidades, estratégia) com um **servidor MCP remoto**, para que
o Muse (Meta), o Claude, o ChatGPT e outros assistentes criem posts, mudem status, reorganizem o quadro e
tragam novidades de IA com olhar crítico.

- Servidor Node 22: `server.mjs` (HTTP + API + MCP), `store.mjs` (dados), `feeds.mjs` (RSS/Atom e leitura de páginas), `auth.mjs` (login e OAuth), `mcp/tools.mjs` (ferramentas).
- App web em `web/`: React 19 + TypeScript + Vite, Tailwind v4, Motion, Radix UI, CVA, Lucide, dnd-kit (arrastar com mouse e toque), Vaul (folhas do celular), cmdk (⌘K), Sonner (toasts), TanStack Query e vite-plugin-pwa. O servidor entrega o build (`web/dist`).
- Design system **Lenke Pixel v4** (o DS da marca @lenke.ai aplicado ao app): preto, vermelho da foto, azul de apoio e o amarelo do patinho; canto vivo/degrau, sombra dura, fontes Sora/Inter/JetBrains Mono/Silkscreen empacotadas. Tokens em `web/src/styles/tokens.css`, página viva em `#/design` (aberta, sem login, em `/design`), versão da marca em `docs/design-system-lenke.html`.
- **Revoada de patinhos** (pattern): `web/scripts/ducks.ts` gera `public/patterns/*.svg` e o ícone do app a partir do sprite em `web/src/lib/duck-sprites.ts` (`cd web && node --experimental-strip-types scripts/ducks.ts`).
- Postgres 17. As migrações em `migrations/` rodam sozinhas na subida.
- Um único dono: login com `OWNER_EMAIL` e a senha do hash `OWNER_PASSWORD_HASH` (bcrypt), no app web e na tela de autorização do MCP.

## O app web

| Aba | O que faz |
| --- | --- |
| Quadro | Kanban: ideia → roteiro → produção → edição → agendado → publicado (e arquivado). Arraste para mudar de status ou de ordem. No celular, uma coluna por vez; segure o cartão para reordenar e use ⋯ para mover. |
| Calendário | Mês com os agendados e publicados. Arraste um post "sem data" ou de outro dia para agendar. |
| Novidades | Itens coletados dos feeds a cada 2 horas. "Virar ideia" cria um post com a fonte; salvar e descartar filtram a lista. |
| Estratégia | Números do quadro, **perfil editorial** (voz, público, estrutura de reel, que o assistente lê antes de criar), pilares e fontes. |

Atalhos: `⌘K`/`Ctrl+K` abre a busca de comandos, `N` cria um post, `1`–`4` trocam de aba, `⌘↵` salva o editor.

**Teleprompter:** nos reels, vídeos e stories com roteiro, o botão no cartão (ou no editor) abre as falas em tela cheia, com contagem de 3 s, velocidade, tamanho da letra, parada a cada fala e espelhamento. Toque na tela para começar ou pausar e arraste para reposicionar; espaço e setas (teclado ou controle Bluetooth) também funcionam. Cada parágrafo do roteiro é uma fala; títulos (`#`), citações (`>`) e linhas `[entre colchetes]` são anotações e não aparecem. No iPad, um painel ao lado do texto (embaixo, em retrato) traz a lista de falas, as notas e os ajustes, e pode ser escondido. Se o roteiro mudar com o teleprompter aberto, o texto novo entra sozinho em alguns segundos ou, durante a leitura, na próxima pausa.

**PWA:** instalável (Chrome/Edge/Android pelo botão em Estratégia; no iPhone, Compartilhar → Adicionar à Tela de Início), funciona offline com a última versão dos dados, avisa "Atualização disponível" depois de cada deploy (procura ao abrir, ao voltar para o app e a cada 5 minutos; a versão em uso aparece na barra lateral e em Estratégia → Preferências) e tem atalhos (Novo post, Novidades, Calendário).

Cada post tem gancho, ângulo crítico, roteiro, legenda, CTA, hashtags, fontes, notas, URL publicada e métricas.

## MCP

Endpoint: `https://conteudo.prontera.tech/mcp` (Streamable HTTP, sem estado, OAuth 2.1 com registro dinâmico e PKCE).

| Cliente | Como conectar |
| --- | --- |
| Meta Muse | Conectores → Adicionar conector personalizado → URL acima. Abre a tela de login do Conteúdo Lenke. |
| Claude (web, desktop, celular) | Configurações → Conectores → Adicionar conector personalizado → URL acima. |
| Claude Code | `claude mcp add --transport http conteudo-lenke https://conteudo.prontera.tech/mcp` e depois `/mcp`. |
| ChatGPT | Configurações → Apps e conectores → Modo desenvolvedor → Criar → URL acima, OAuth. |
| Sem OAuth | Token pessoal no header `Authorization: Bearer <token>` (abaixo). |

Token pessoal: `docker exec <container do app> node server.mjs token "nome do cliente" 365`. Ele aparece uma vez.

### Ferramentas

| Grupo | Ferramentas |
| --- | --- |
| Leitura | `visao_geral`, `ver_perfil`, `listar_pilares`, `listar_posts`, `ver_post`, `calendario` |
| Posts | `criar_post` (pode nascer de uma novidade), `atualizar_post`, `mover_post`, `reordenar_coluna`, `registrar_metricas`, `excluir_post` |
| Estratégia | `atualizar_perfil`, `salvar_pilar` |
| Novidades | `novidades`, `marcar_novidade`, `atualizar_novidades`, `ler_url` (lê uma página pública; bloqueia endereços internos) |
| Fontes | `listar_fontes`, `adicionar_fonte`, `remover_fonte` |
| Prompts | `roteiro_reel` (pesquisa um tema e cria o reel), `pauta_da_semana` (propõe a pauta e espera aprovação) |

As instruções do servidor pedem ao assistente que leia o perfil editorial antes de criar, cite as fontes e
separe fato de opinião. `excluir_post` só depois de o usuário confirmar; o normal é arquivar.

### Novidades e X/Twitter

As fontes iniciais são feeds de OpenAI, Google DeepMind, Google AI, Hugging Face, Simon Willison, Latent Space,
Import AI, The Verge, TechCrunch, MIT Technology Review e Hacker News (IA, 100+ pontos). A API do X é paga,
então o caminho é: o assistente busca no X/web por conta própria, e perfis ou listas do X que você quiser
acompanhar sempre entram como feed RSS gerado por um serviço como rss.app (`adicionar_fonte` com `tipo: "x"`).

## Rodar localmente

Servidor na porta 18090 (abaixo) e, em outro terminal, `cd web && npm ci && npm run dev` (Vite em :5173 com proxy para a API).

```bash
docker run -d --name lc-db -e POSTGRES_PASSWORD=test -e POSTGRES_USER=conteudo -e POSTGRES_DB=conteudo -p 127.0.0.1:55499:5432 postgres:17-alpine
npm ci
HASH=$(node -e 'import("bcryptjs").then(b=>console.log(b.default.hashSync("minha-senha",10)))')
DATABASE_URL=postgres://conteudo:test@127.0.0.1:55499/conteudo PUBLIC_URL=http://localhost:18090 PORT=18090 \
  OWNER_EMAIL=voce@exemplo.com OWNER_PASSWORD_HASH="$HASH" SESSION_SECRET=dev node server.mjs
```

Variáveis: `DATABASE_URL`, `PUBLIC_URL`, `OWNER_EMAIL`, `OWNER_PASSWORD_HASH`, `SESSION_SECRET`,
`PORT` (8080), `FEED_INTERVAL_MINUTES` (120; 0 desliga a coleta automática).

## Deploy (Dokploy)

Em produção desde 2026-12-13 em https://conteudo.prontera.tech. Projeto "Conteúdo Lenke" no Dokploy,
compose `conteudo` (appName `lenke-conteudo-ropo0e`, composeId `rPOpxlNub0DE_3iXQ-Qq-`), compose bruto
(`docker-compose.yml`) com a imagem local `lenke-conteudo:latest` e um Postgres próprio (volume `db-data`).

- Atualizar: `./deploy.sh` constrói a imagem e dispara o deploy. O compose guardado no Dokploy é uma cópia:
  se mudar `docker-compose.yml`, atualize-o também no Dokploy.
- Variáveis no Dokploy: o hash bcrypt fica entre aspas simples (`OWNER_PASSWORD_HASH='$2b$...'`) para o `$` não ser interpretado.
- Trocar a senha: gere um hash novo com bcryptjs e troque `OWNER_PASSWORD_HASH` no Dokploy, depois redeploy.
- Backups: incluído em `/home/dev/db-backup/projects.conf` como `conteudo-lenke` (2x por dia, Google Drive).
