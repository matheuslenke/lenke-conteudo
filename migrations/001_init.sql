-- Planejamento de conteúdo do Lenke: posts (Instagram lenke.ai e LinkedIn), pilares,
-- fontes de novidades (RSS/Atom) e as novidades coletadas. App de um único dono.

create extension if not exists pgcrypto;

-- Perfil editorial: voz, público, posicionamento. O assistente lê antes de criar conteúdo.
create table profile (
  id int primary key default 1 check (id = 1),
  content text not null default '',
  updated_at timestamptz not null default now()
);

create table pillars (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null default '',
  color text not null default '#6366f1',
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  platform text not null default 'instagram' check (platform in ('instagram', 'linkedin', 'ambos')),
  format text not null default 'reel' check (format in ('reel', 'carrossel', 'post', 'story', 'artigo', 'texto', 'video')),
  status text not null default 'ideia' check (status in ('ideia', 'roteiro', 'producao', 'edicao', 'agendado', 'publicado', 'arquivado')),
  pillar_id uuid references pillars(id) on delete set null,
  position double precision not null default 0,
  scheduled_at timestamptz,
  published_at timestamptz,
  published_url text,
  hook text not null default '',
  critical_angle text not null default '',
  script text not null default '',
  caption text not null default '',
  hashtags text[] not null default '{}',
  cta text not null default '',
  notes text not null default '',
  source_urls text[] not null default '{}',
  metrics jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index posts_status_idx on posts(status, position);
create index posts_scheduled_idx on posts(scheduled_at) where scheduled_at is not null;

-- Histórico de mudanças de status (para ver o ritmo de produção).
create table post_events (
  id bigserial primary key,
  post_id uuid not null references posts(id) on delete cascade,
  kind text not null,
  detail jsonb not null default '{}',
  actor text not null default 'web',
  created_at timestamptz not null default now()
);
create index post_events_post_idx on post_events(post_id, created_at desc);

create table sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  url text not null unique,
  kind text not null default 'rss' check (kind in ('rss', 'x')),
  active boolean not null default true,
  last_fetched_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);

create table news_items (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references sources(id) on delete set null,
  title text not null,
  url text not null unique,
  summary text not null default '',
  published_at timestamptz,
  fetched_at timestamptz not null default now(),
  status text not null default 'novo' check (status in ('novo', 'salvo', 'descartado', 'usado')),
  post_id uuid references posts(id) on delete set null
);
create index news_items_published_idx on news_items(coalesce(published_at, fetched_at) desc);

-- OAuth do MCP (um único dono: os tokens não têm usuário).
create table mcp_oauth_clients (
  client_id text primary key,
  client_name text not null default 'Cliente MCP',
  redirect_uris text[] not null check (cardinality(redirect_uris) between 1 and 10),
  created_at timestamptz not null default now()
);

create table mcp_oauth_codes (
  code_hash text primary key,
  client_id text not null references mcp_oauth_clients(client_id) on delete cascade,
  redirect_uri text not null,
  code_challenge text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table mcp_tokens (
  token_hash text primary key,
  kind text not null check (kind in ('access', 'refresh', 'personal')),
  client_id text references mcp_oauth_clients(client_id) on delete cascade,
  label text,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create table login_attempts (
  key text not null,
  created_at timestamptz not null default now()
);
create index login_attempts_idx on login_attempts(key, created_at);

-- Dados iniciais: perfil, pilares e fontes de IA.
insert into profile (content) values ($$# Perfil editorial — Lenke (@lenke.ai)

**Quem sou:** tech lead de IA. Falo de IA aplicada de verdade, com olhar crítico: o que funciona em produção, o que é hype, custos, riscos e trade-offs.

**Plataformas:** Instagram @lenke.ai (reels curtos, carrosséis) e LinkedIn (posts de texto, carrosséis, opinião técnica).

**Público:** devs, líderes técnicos e profissionais de produto que querem usar IA com critério.

**Voz:** direta, técnica sem jargão gratuito, bem-humorada quando cabe, em português do Brasil. Sem "isso vai mudar tudo" — sempre com prova, exemplo ou contraponto.

**Estrutura de reel (30–60 s):** gancho nos 3 primeiros segundos → contexto em 1 frase → 2–3 pontos com exemplo concreto → a visão crítica (o que ninguém está dizendo) → CTA (comentar, salvar, seguir).

**Regras:** citar a fonte da novidade; separar fato de opinião; nada de promessas de ganho fácil.

_Edite este texto à vontade: o assistente lê este perfil antes de criar conteúdo._$$);

insert into pillars (name, description, color, position) values
  ('Novidades com olhar crítico', 'Lançamentos e notícias de IA analisados: o que muda de verdade, o que é hype.', '#ef4444', 1),
  ('IA na prática', 'Como usar IA no dia a dia de dev e de time: fluxos, ferramentas, prompts, agentes.', '#10b981', 2),
  ('Liderança técnica', 'Tech lead, carreira, times e decisões técnicas na era da IA.', '#6366f1', 3),
  ('Bastidores', 'Projetos próprios, erros, aprendizados e o que estou construindo.', '#f59e0b', 4);

insert into sources (name, url) values
  ('OpenAI News', 'https://openai.com/news/rss.xml'),
  ('Google DeepMind', 'https://deepmind.google/blog/rss.xml'),
  ('Google AI Blog', 'https://blog.google/technology/ai/rss/'),
  ('Hugging Face Blog', 'https://huggingface.co/blog/feed.xml'),
  ('Simon Willison', 'https://simonwillison.net/atom/everything/'),
  ('Latent Space', 'https://www.latent.space/feed'),
  ('Import AI', 'https://importai.substack.com/feed'),
  ('The Verge — IA', 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml'),
  ('TechCrunch — IA', 'https://techcrunch.com/category/artificial-intelligence/feed/'),
  ('MIT Technology Review — IA', 'https://www.technologyreview.com/topic/artificial-intelligence/feed'),
  ('Hacker News — IA (100+ pontos)', 'https://hnrss.org/newest?q=AI+OR+LLM+OR+Claude+OR+OpenAI&points=100');
