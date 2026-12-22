-- Peças visuais e prints vinculados diretamente ao post (independente do campo `notes`).
create table if not exists post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts(id) on delete cascade,
  filename text not null,
  mime_type text not null default 'image/png',
  url text,
  data bytea,
  size_bytes int,
  position int not null default 0,
  created_at timestamptz not null default now(),
  constraint post_media_source_chk check (data is not null or url is not null)
);

create index if not exists post_media_post_idx on post_media(post_id, position, created_at);

-- Migra quaisquer URLs /previews/... ainda citadas em posts.notes para post_media.
with extracted as (
  select
    p.id as post_id,
    m[1] as url,
    row_number() over (partition by p.id order by ord) as pos
  from posts p
  cross join lateral regexp_matches(p.notes, '/previews/[^\s)"'']+\.(?:png|jpe?g|webp)', 'gi') with ordinality as t(m, ord)
),
dedup as (
  select distinct on (post_id, url) post_id, url, pos
  from extracted
  order by post_id, url, pos
)
insert into post_media (post_id, filename, mime_type, url, position)
select
  d.post_id,
  regexp_replace(d.url, '^.*/', ''),
  case
    when lower(d.url) like '%.jpg' or lower(d.url) like '%.jpeg' then 'image/jpeg'
    when lower(d.url) like '%.webp' then 'image/webp'
    else 'image/png'
  end,
  d.url,
  d.pos
from dedup d
where not exists (
  select 1 from post_media pm where pm.post_id = d.post_id and pm.url = d.url
);

-- Restaura os 8 slides do carrossel "Dots vs Gemini Minis vs Claude Duet" caso o post exista e esteja sem mídia.
insert into post_media (post_id, filename, mime_type, url, position)
select
  p.id,
  v.filename,
  'image/png',
  '/previews/dots-gemini-duet/carrossel/' || v.filename,
  v.pos
from posts p
cross join (
  values
    (1, 'c01.png'),
    (2, 'c02.png'),
    (3, 'c03.png'),
    (4, 'c04.png'),
    (5, 'c05.png'),
    (6, 'c06.png'),
    (7, 'c07.png'),
    (8, 'c08.png')
) as v(pos, filename)
where p.id = 'd40ee576-394b-4a76-90f2-bd147ad76acb'
  and not exists (
    select 1 from post_media pm
    where pm.post_id = p.id
      and pm.url = '/previews/dots-gemini-duet/carrossel/' || v.filename
  );
