-- HPPA · Migração 0002 · correções do audit de 2026-12-04 (docs/SECURITY-AUDIT.md)
begin;

-- SEC-01: o owner só altera nome e slug; `plan` fica para o backend (service_role).
revoke update on public.organizations from authenticated, anon;
grant update (name, slug) on public.organizations to authenticated;

-- SEC-02: o aluno deixa de ler a linha de `clients` (notes, stage, source) e usa o RPC.
drop policy client_read on public.clients;
create function public.my_client()
returns table (id uuid, org_id uuid, full_name text, email text, phone text,
               birth_date date, sex text, height_cm numeric, goal text)
language sql stable security definer set search_path = '' as $$
  select c.id, c.org_id, c.full_name, c.email, c.phone, c.birth_date, c.sex, c.height_cm, c.goal
    from public.clients c where c.user_id = (select auth.uid());
$$;

-- SEC-03: consentimentos só se acrescentam; datas e autor são postos pela BD.
alter table public.consents add column recorded_by uuid references auth.users (id) on delete set null;
create function app.consents_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.granted_at  = now();
  new.revoked_at  = null;
  new.recorded_by = (select auth.uid());
  return new;
end $$;
create trigger consents_stamp before insert on public.consents
  for each row execute function app.consents_stamp();
revoke update, delete, truncate on public.consents from authenticated, anon;

create function public.revoke_consent(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.consents c set revoked_at = now()
   where c.id = p_id and c.revoked_at is null
     and (c.client_id in (select app.my_client_ids()) or app.is_member(c.org_id));
  if not found then
    raise exception 'forbidden';
  end if;
end $$;

-- SEC-04: o convite só serve ao email convidado, já confirmado; validade de 1 a 30 dias.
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
  if not exists (select 1 from auth.users u
                  where u.id = (select auth.uid())
                    and u.email_confirmed_at is not null
                    and lower(u.email) = lower(v_inv.email)) then
    raise exception 'invite_email_mismatch';
  end if;
  update public.clients set user_id = (select auth.uid())
   where id = v_inv.client_id and user_id is null;
  if not found then
    raise exception 'client_already_linked';
  end if;
  update public.invites set accepted_at = now() where id = v_inv.id;
  return v_inv.client_id;
end $$;
-- NOT VALID: não falha com convites antigos; aplica-se a todos os novos.
alter table public.invites add constraint invites_validity
  check (expires_at > created_at and expires_at <= created_at + interval '30 days') not valid;

-- SEC-05: um resultado só usa testes do sistema ou da própria organização.
create function app.check_result_test() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.test_definitions t
                  where t.id = new.test_id and (t.org_id is null or t.org_id = new.org_id)) then
    raise exception 'test_from_other_org';
  end if;
  return new;
end $$;
create trigger result_test_org before insert or update on public.assessment_results
  for each row execute function app.check_result_test();

-- SEC-06: o aluno só referencia dias e itens dos seus próprios planos.
create function app.my_day_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select d.id from public.plan_days d
    join public.training_plans p on p.id = d.plan_id
    join public.clients c on c.id = p.client_id
   where c.user_id = (select auth.uid());
$$;
create function app.my_item_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select i.id from public.plan_items i where i.day_id in (select app.my_day_ids());
$$;
-- Restritivas: juntam-se (AND) às políticas existentes; o staff não é afetado.
create policy own_day on public.workout_sessions as restrictive for all to authenticated
  using (true)
  with check (app.is_member(org_id) or day_id is null or day_id in (select app.my_day_ids()));
create policy own_item on public.set_logs as restrictive for all to authenticated
  using (true)
  with check (app.is_member(org_id) or item_id is null or item_id in (select app.my_item_ids()));

-- SEC-08: objetos futuros não nascem abertos; search_path fixo nos triggers.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke execute on functions from anon;
alter default privileges revoke execute on functions from public;
alter function app.set_updated_at() set search_path = '';
alter function app.clients_stage_changed() set search_path = '';

revoke all on function public.my_client(), public.revoke_consent(uuid) from public, anon;
grant execute on function public.my_client(), public.revoke_consent(uuid) to authenticated;
grant execute on all functions in schema app to authenticated;

commit;
