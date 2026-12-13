// Banco em memória com TODAS as migrations e o seed, como numa instalação do zero.
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readFileSync, readdirSync } from 'node:fs'

const pasta = new URL('../../supabase/', import.meta.url)
// pg_net não existe no PGlite: net.http_post vira um registro na tabela net.log
export const sql = (f: string) => readFileSync(new URL(f, pasta), 'utf8').replace(/create extension if not exists pg_net[^;]*;/g, '')

export async function instalarBanco({ comHorario = false } = {}) {
  const db = new PGlite({ extensions: { pgcrypto } })
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin;
    create schema auth; create schema extensions; create schema net; create schema storage;
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    create table auth.users (id uuid primary key, email text);
    create table storage.buckets (id text primary key, name text, public boolean);
    create table storage.objects (bucket_id text, name text);
    create function storage.foldername(n text) returns text[] language sql as $$ select string_to_array(n, '/') $$;
    create table net.log (body jsonb, timeout int);
    create function net.http_post(url text, headers jsonb, body jsonb, timeout_milliseconds int default 5000) returns bigint
      language sql security definer as $$ insert into net.log values (body, timeout_milliseconds) returning 1::bigint $$;
    grant usage on schema auth, public, extensions to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;`)
  for (const f of readdirSync(new URL('migrations/', pasta)).sort()) await db.exec(sql(`migrations/${f}`))
  await db.exec(sql('seed.sql'))
  // os testes criam pedidos a qualquer hora: sem horário cadastrado a loja fica sempre aberta
  if (!comHorario) await db.exec("delete from settings where key in ('opens_at', 'closes_at')")
  return db
}
