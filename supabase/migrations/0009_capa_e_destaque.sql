-- Foto de capa da categoria (caminho no Storage "fotos"), mostrada na página inicial.
alter table categories add column if not exists cover text;
-- Itens em destaque na página inicial.
alter table items add column if not exists featured boolean not null default false;

-- Fotos da galeria da página inicial.
create table if not exists gallery (
  id uuid primary key default gen_random_uuid(),
  path text not null,
  created_at timestamptz not null default now()
);
alter table gallery enable row level security;
drop policy if exists "publico le galeria" on gallery;
create policy "publico le galeria" on gallery for select using (true);
drop policy if exists "admin total" on gallery;
create policy "admin total" on gallery for all using (is_admin()) with check (is_admin());
