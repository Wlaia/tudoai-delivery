-- Foto de capa da categoria (caminho no Storage "fotos"), mostrada na página inicial.
alter table categories add column if not exists cover text;
-- Itens em destaque na página inicial.
alter table items add column if not exists featured boolean not null default false;
