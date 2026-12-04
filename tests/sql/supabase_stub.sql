-- Imitação mínima do Supabase para correr as migrações num Postgres vazio.
-- Ordem: este ficheiro, 0001_init.sql, 0002_security.sql, 0003_security.sql, rls_test.sql
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (
  id uuid primary key,
  email text,
  raw_user_meta_data jsonb,
  email_confirmed_at timestamptz default now()
);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth, public to anon, authenticated;
grant execute on function auth.uid() to public;
-- defeito do Supabase: tudo aberto, a RLS e os revokes é que fecham
alter default privileges in schema public grant all on tables to anon, authenticated;
