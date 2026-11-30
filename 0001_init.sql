-- HPPA · Migração 0001 · esquema multi-tenant
-- Tenant = organização (um PT ou estúdio). Hoje existe uma só: a do Rafael.
-- Alunos NÃO são membros da organização: são linhas em `clients` ligadas a um
-- utilizador (clients.user_id). Membros (memberships) são sempre staff (owner/trainer).
-- Todas as tabelas de dados levam org_id e RLS. O catálogo de exercícios
-- (openGym/RepDB) fica fora da base de dados: os planos guardam só o uid.

create schema if not exists app;

-- ============================================================
-- Utilitários
-- ============================================================
create or replace function app.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ============================================================
-- Tenancy e utilizadores
-- ============================================================
create table public.organizations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  plan        text not null default 'free' check (plan in ('free','pro','studio')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  avatar_url  text,
  locale      text not null default 'pt-PT',
  created_at  timestamptz not null default now()
);

create table public.memberships (
  org_id      uuid not null references public.organizations (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  role        text not null check (role in ('owner','trainer')),
  created_at  timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index memberships_user_idx on public.memberships (user_id);

-- ============================================================
-- Funções auxiliares para RLS (schema `app`, não exposto pela API)
-- ============================================================
create or replace function app.is_member(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = p_org and m.user_id = (select auth.uid())
  );
$$;

create or replace function app.is_owner(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = p_org and m.user_id = (select auth.uid()) and m.role = 'owner'
  );
$$;

-- ============================================================
-- Clientes (alunos), pipeline comercial, consentimentos, convites
-- ============================================================
create table public.clients (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid not null references public.organizations (id) on delete cascade,
  user_id           uuid references auth.users (id) on delete set null,
  trainer_id        uuid references auth.users (id) on delete set null,
  full_name         text not null,
  email             text,
  phone             text,
  birth_date        date,
  sex               text check (sex in ('f','m','other')),
  height_cm         numeric(5,1) check (height_cm between 50 and 260),
  stage             text not null default 'lead'
                    check (stage in ('lead','trial','active','paused','churned')),
  stage_changed_at  timestamptz not null default now(),
  source            text,
  goal              text,
  notes             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (id, org_id),
  unique (org_id, user_id)
);
create index clients_org_idx  on public.clients (org_id, stage);
create index clients_user_idx on public.clients (user_id);

create or replace function app.clients_stage_changed() returns trigger
language plpgsql as $$
begin
  if new.stage is distinct from old.stage then
    new.stage_changed_at = now();
  end if;
  return new;
end $$;
create trigger clients_stage before update on public.clients
  for each row execute function app.clients_stage_changed();

-- Ids do aluno autenticado (definidas aqui porque dependem de public.clients).
create or replace function app.my_client_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select c.id from public.clients c where c.user_id = (select auth.uid());
$$;

create or replace function app.my_org_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select c.org_id from public.clients c where c.user_id = (select auth.uid());
$$;

-- RGPD: dados de saúde exigem consentimento explícito e revogável.
create table public.consents (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null,
  client_id   uuid not null,
  kind        text not null check (kind in ('health_data','terms','marketing')),
  version     text not null,
  granted_at  timestamptz not null default now(),
  revoked_at  timestamptz,
  foreign key (client_id, org_id) references public.clients (id, org_id) on delete cascade
);
create index consents_client_idx on public.consents (client_id);

create table public.invites (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null,
  client_id    uuid not null,
  email        text,
  token_hash   text not null unique,
  expires_at   timestamptz not null,
  accepted_at  timestamptz,
  created_by   uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  foreign key (client_id, org_id) references public.clients (id, org_id) on delete cascade
);
create index invites_client_idx on public.invites (client_id);

-- ============================================================
-- Avaliações e motor de testes
-- ============================================================
-- org_id nulo = teste do sistema (visível a todos); preenchido = teste da organização.
create table public.test_definitions (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid references public.organizations (id) on delete cascade,
  key          text not null,
  name         text not null,
  section_key  text not null,
  unit         text,
  direction    text not null default 'higher' check (direction in ('higher','lower','none')),
  bilateral    boolean not null default false,
  protocol     text,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now()
);
create unique index test_definitions_key_uq
  on public.test_definitions (coalesce(org_id, '00000000-0000-0000-0000-000000000000'::uuid), key);

create table public.assessments (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null,
  client_id    uuid not null,
  assessed_by  uuid references auth.users (id) on delete set null,
  assessed_at  date not null default current_date,
  status       text not null default 'draft' check (status in ('draft','final')),
  summary      text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (id, org_id),
  foreign key (client_id, org_id) references public.clients (id, org_id) on delete cascade
);
create index assessments_client_idx on public.assessments (client_id, assessed_at desc);

-- As 9 secções (anamnese, antropometria, etc.) como jsonb: o formato pode evoluir
-- no código sem migrações. Notas privadas do PT: o aluno nunca lê esta tabela.
create table public.assessment_sections (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null,
  assessment_id  uuid not null,
  section_key    text not null,
  data           jsonb not null default '{}'::jsonb,
  updated_at     timestamptz not null default now(),
  unique (assessment_id, section_key),
  foreign key (assessment_id, org_id) references public.assessments (id, org_id) on delete cascade
);

create table public.assessment_results (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null,
  assessment_id  uuid not null,
  test_id        uuid not null references public.test_definitions (id),
  side           text not null default 'both' check (side in ('both','left','right')),
  value          numeric,
  value_text     text,
  notes          text,
  created_at     timestamptz not null default now(),
  unique (assessment_id, test_id, side),
  foreign key (assessment_id, org_id) references public.assessments (id, org_id) on delete cascade
);
create index assessment_results_test_idx on public.assessment_results (test_id);

-- ============================================================
-- Exercícios próprios e planos de treino
-- ============================================================
create table public.custom_exercises (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references public.organizations (id) on delete cascade,
  name             text not null,
  description      text,
  instructions     text,
  primary_muscles  text[] not null default '{}',
  equipment        text[] not null default '{}',
  media            jsonb not null default '[]'::jsonb,
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (id, org_id)
);

create table public.training_plans (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null,
  client_id   uuid not null,
  name        text not null,
  goal        text,
  status      text not null default 'draft' check (status in ('draft','active','archived')),
  starts_on   date,
  ends_on     date,
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, org_id),
  foreign key (client_id, org_id) references public.clients (id, org_id) on delete cascade
);
create index training_plans_client_idx on public.training_plans (client_id, status);

create table public.plan_days (
  id        uuid primary key default gen_random_uuid(),
  org_id    uuid not null,
  plan_id   uuid not null,
  position  int  not null default 0,
  name      text not null,
  unique (id, org_id),
  foreign key (plan_id, org_id) references public.training_plans (id, org_id) on delete cascade
);
create index plan_days_plan_idx on public.plan_days (plan_id, position);

-- exercise_uid = 'opengym:0042' | 'repdb:<id>' (catálogo estático) OU custom_exercise_id.
-- exercise_name é um snapshot: o plano continua legível se o catálogo mudar.
create table public.plan_items (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null,
  day_id              uuid not null,
  position            int  not null default 0,
  exercise_uid        text,
  custom_exercise_id  uuid,
  exercise_name       text not null,
  sets                int  check (sets > 0),
  reps_min            int  check (reps_min > 0),
  reps_max            int  check (reps_max >= reps_min),
  load_note           text,
  rest_seconds        int  check (rest_seconds >= 0),
  tempo               text,
  notes               text,
  unique (id, org_id),
  check (num_nonnulls(exercise_uid, custom_exercise_id) = 1),
  foreign key (day_id, org_id) references public.plan_days (id, org_id) on delete cascade,
  foreign key (custom_exercise_id, org_id) references public.custom_exercises (id, org_id)
);
create index plan_items_day_idx on public.plan_items (day_id, position);

-- ============================================================
-- Registos do aluno
-- ============================================================
create table public.workout_sessions (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null,
  client_id     uuid not null,
  plan_id       uuid,
  day_id        uuid,
  performed_at  timestamptz not null default now(),
  duration_min  int check (duration_min > 0),
  rpe           numeric(3,1) check (rpe between 1 and 10),
  notes         text,
  created_at    timestamptz not null default now(),
  unique (id, org_id),
  foreign key (client_id, org_id) references public.clients (id, org_id) on delete cascade,
  foreign key (plan_id, org_id) references public.training_plans (id, org_id) on delete set null (plan_id),
  foreign key (day_id, org_id) references public.plan_days (id, org_id) on delete set null (day_id)
);
create index workout_sessions_client_idx on public.workout_sessions (client_id, performed_at desc);

create table public.set_logs (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null,
  session_id          uuid not null,
  item_id             uuid,
  exercise_uid        text,
  custom_exercise_id  uuid,
  exercise_name       text not null,
  set_number          int  not null check (set_number > 0),
  reps                int  check (reps >= 0),
  load_kg             numeric(6,2) check (load_kg >= 0),
  rpe                 numeric(3,1) check (rpe between 1 and 10),
  notes               text,
  check (num_nonnulls(exercise_uid, custom_exercise_id) = 1),
  foreign key (session_id, org_id) references public.workout_sessions (id, org_id) on delete cascade,
  foreign key (item_id, org_id) references public.plan_items (id, org_id) on delete set null (item_id),
  foreign key (custom_exercise_id, org_id) references public.custom_exercises (id, org_id)
);
create index set_logs_session_idx on public.set_logs (session_id, set_number);

create table public.body_metrics (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null,
  client_id     uuid not null,
  measured_on   date not null default current_date,
  weight_kg     numeric(5,2) check (weight_kg > 0),
  body_fat_pct  numeric(4,1) check (body_fat_pct between 1 and 70),
  waist_cm      numeric(5,1) check (waist_cm > 0),
  source        text not null default 'trainer' check (source in ('trainer','client')),
  notes         text,
  created_at    timestamptz not null default now(),
  foreign key (client_id, org_id) references public.clients (id, org_id) on delete cascade
);
create index body_metrics_client_idx on public.body_metrics (client_id, measured_on desc);

-- Relatórios gerados (ficheiro em Storage, caminho {org_id}/...).
create table public.reports (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null,
  client_id      uuid not null,
  assessment_id  uuid,
  kind           text not null default 'assessment',
  storage_path   text not null,
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  foreign key (client_id, org_id) references public.clients (id, org_id) on delete cascade,
  foreign key (assessment_id, org_id) references public.assessments (id, org_id) on delete set null (assessment_id)
);
create index reports_client_idx on public.reports (client_id);

-- Histórico por teste (ecrã Evolução). security_invoker: respeita a RLS de quem consulta.
create view public.v_test_history with (security_invoker = true) as
  select a.org_id, a.client_id, a.assessed_at, r.test_id, t.key as test_key,
         t.name as test_name, t.unit, r.side, r.value
    from public.assessment_results r
    join public.assessments a on a.id = r.assessment_id
    join public.test_definitions t on t.id = r.test_id
   where a.status = 'final';

-- ============================================================
-- updated_at
-- ============================================================
do $$
declare t text;
begin
  foreach t in array array['organizations','clients','assessments','assessment_sections',
                           'custom_exercises','training_plans']
  loop
    execute format('create trigger set_updated_at before update on public.%I
                    for each row execute function app.set_updated_at()', t);
  end loop;
end $$;

-- ============================================================
-- Funções expostas (RPC)
-- ============================================================
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name')
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.create_organization(p_name text, p_slug text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;
  insert into public.organizations (name, slug) values (p_name, p_slug) returning id into v_id;
  insert into public.memberships (org_id, user_id, role) values (v_id, (select auth.uid()), 'owner');
  return v_id;
end $$;

-- Devolve o token em claro uma única vez; na base de dados fica só o hash.
create or replace function public.create_invite(p_client_id uuid, p_days int default 14) returns text
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_email text; v_token text;
begin
  select c.org_id, c.email into v_org, v_email from public.clients c where c.id = p_client_id;
  if v_org is null or not app.is_member(v_org) then
    raise exception 'forbidden';
  end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.invites (org_id, client_id, email, token_hash, expires_at, created_by)
  values (v_org, p_client_id, v_email,
          encode(sha256(convert_to(v_token, 'utf8')), 'hex'),
          now() + make_interval(days => p_days), (select auth.uid()));
  return v_token;
end $$;

create or replace function public.accept_invite(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_inv public.invites;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;
  select * into v_inv from public.invites
   where token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex')
     and accepted_at is null and expires_at > now()
   for update;
  if not found then
    raise exception 'invalid_or_expired_invite';
  end if;
  update public.clients set user_id = (select auth.uid())
   where id = v_inv.client_id and user_id is null;
  if not found then
    raise exception 'client_already_linked';
  end if;
  update public.invites set accepted_at = now() where id = v_inv.id;
  return v_inv.client_id;
end $$;

-- ============================================================
-- RLS
-- ============================================================
alter table public.organizations     enable row level security;
alter table public.profiles          enable row level security;
alter table public.memberships       enable row level security;
alter table public.test_definitions  enable row level security;

-- Staff: acesso total às linhas da sua organização.
do $$
declare t text;
begin
  foreach t in array array['clients','consents','invites','assessments','assessment_sections',
      'assessment_results','custom_exercises','training_plans','plan_days','plan_items',
      'workout_sessions','set_logs','body_metrics','reports']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy staff_all on public.%I for all to authenticated
                    using (app.is_member(org_id)) with check (app.is_member(org_id))', t);
  end loop;
end $$;

-- Organizações e membros
create policy org_read on public.organizations for select to authenticated
  using (app.is_member(id) or id in (select app.my_org_ids()));
create policy org_update on public.organizations for update to authenticated
  using (app.is_owner(id)) with check (app.is_owner(id));

create policy membership_read on public.memberships for select to authenticated
  using (user_id = (select auth.uid()) or app.is_owner(org_id));
create policy membership_write on public.memberships for all to authenticated
  using (app.is_owner(org_id)) with check (app.is_owner(org_id));

create policy profile_own on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Catálogo de testes
create policy tests_read on public.test_definitions for select to authenticated
  using (org_id is null or app.is_member(org_id) or org_id in (select app.my_org_ids()));
create policy tests_write on public.test_definitions for all to authenticated
  using (org_id is not null and app.is_member(org_id))
  with check (org_id is not null and app.is_member(org_id));

-- Aluno: só o que é seu.
create policy client_read on public.clients for select to authenticated
  using (user_id = (select auth.uid()));

create policy client_read on public.consents for select to authenticated
  using (client_id in (select app.my_client_ids()));
create policy client_grant on public.consents for insert to authenticated
  with check (client_id in (select app.my_client_ids()));

create policy client_read on public.assessments for select to authenticated
  using (status = 'final' and client_id in (select app.my_client_ids()));
create policy client_read on public.assessment_results for select to authenticated
  using (exists (select 1 from public.assessments a
                  where a.id = assessment_id and a.status = 'final'
                    and a.client_id in (select app.my_client_ids())));
-- assessment_sections: sem política de aluno (privado do PT).

create policy client_read on public.custom_exercises for select to authenticated
  using (org_id in (select app.my_org_ids()));

create policy client_read on public.training_plans for select to authenticated
  using (status = 'active' and client_id in (select app.my_client_ids()));
create policy client_read on public.plan_days for select to authenticated
  using (exists (select 1 from public.training_plans p
                  where p.id = plan_id and p.status = 'active'
                    and p.client_id in (select app.my_client_ids())));
create policy client_read on public.plan_items for select to authenticated
  using (exists (select 1 from public.plan_days d
                  join public.training_plans p on p.id = d.plan_id
                 where d.id = day_id and p.status = 'active'
                   and p.client_id in (select app.my_client_ids())));

create policy client_manage on public.workout_sessions for all to authenticated
  using (client_id in (select app.my_client_ids()))
  with check (client_id in (select app.my_client_ids())
              and (plan_id is null or plan_id in
                    (select p.id from public.training_plans p
                      where p.client_id in (select app.my_client_ids()))));
create policy client_manage on public.set_logs for all to authenticated
  using (exists (select 1 from public.workout_sessions s
                  where s.id = session_id and s.client_id in (select app.my_client_ids())))
  with check (exists (select 1 from public.workout_sessions s
                       where s.id = session_id and s.client_id in (select app.my_client_ids())));

create policy client_read on public.body_metrics for select to authenticated
  using (client_id in (select app.my_client_ids()));
create policy client_manage on public.body_metrics for all to authenticated
  using (source = 'client' and client_id in (select app.my_client_ids()))
  with check (source = 'client' and client_id in (select app.my_client_ids()));
-- reports: só staff (o aluno recebe o PDF por outro canal, se quiseres).

-- ============================================================
-- Permissões
-- ============================================================
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from public, anon;
grant execute on function public.create_organization(text, text) to authenticated;
grant execute on function public.create_invite(uuid, int)        to authenticated;
grant execute on function public.accept_invite(text)             to authenticated;

grant usage on schema app to authenticated;
grant execute on all functions in schema app to authenticated;
