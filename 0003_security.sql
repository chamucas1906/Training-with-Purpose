-- HPPA · Migração 0003 · SEC-14..18 (docs/SECURITY-AUDIT.md)
begin;

-- SEC-14: o aluno deixa de ler as tabelas com notas do PT; recebe só os valores por RPC.
-- (assessments.summary continua visível, por decisão.)
drop policy client_read on public.assessment_results;
create function public.my_results()
returns table (assessment_id uuid, assessed_at date, test_id uuid, test_key text,
               test_name text, unit text, side text, value numeric, value_text text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.assessed_at, t.id, t.key, t.name, t.unit, r.side, r.value, r.value_text
    from public.assessment_results r
    join public.assessments a on a.id = r.assessment_id
    join public.test_definitions t on t.id = r.test_id
   where a.status = 'final' and a.client_id in (select app.my_client_ids());
$$;

-- Os registos do próprio aluno continuam legíveis por `client_manage` (source = 'client').
drop policy client_read on public.body_metrics;
create function public.my_body_metrics()
returns table (id uuid, measured_on date, weight_kg numeric, body_fat_pct numeric,
               waist_cm numeric, source text, notes text)
language sql stable security definer set search_path = '' as $$
  select m.id, m.measured_on, m.weight_kg, m.body_fat_pct, m.waist_cm, m.source,
         case when m.source = 'client' then m.notes end
    from public.body_metrics m
   where m.client_id in (select app.my_client_ids());
$$;

revoke all on function public.my_results(), public.my_body_metrics() from public, anon;
grant execute on function public.my_results(), public.my_body_metrics() to authenticated;

-- SEC-15/16: `clients.user_id` só muda por accept_invite (security definer).
-- Colunas novas em `clients` têm de ser acrescentadas a estes grants.
revoke insert, update on public.clients from authenticated, anon;
grant insert (id, org_id, trainer_id, full_name, email, phone, birth_date, sex,
              height_cm, stage, source, goal, notes) on public.clients to authenticated;
grant update (trainer_id, full_name, email, phone, birth_date, sex,
              height_cm, stage, source, goal, notes) on public.clients to authenticated;

-- ponytail: sem convites de equipa, membros novos só pelo backend; criar o RPC quando houver 2.º PT.
revoke insert, update on public.memberships from authenticated, anon;
grant update (role) on public.memberships to authenticated;

-- SEC-17: apagar clientes (e tudo em cascata) é só do owner.
create policy owner_delete on public.clients as restrictive for delete to authenticated
  using (app.is_owner(org_id));

-- SEC-18: uma organização existente tem sempre pelo menos um owner.
create function app.keep_one_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- o lock serializa remoções concorrentes; se a org já não existe, é a cascata a apagá-la
  perform 1 from public.organizations o where o.id = old.org_id for update;
  if found and old.role = 'owner'
     and not exists (select 1 from public.memberships m
                      where m.org_id = old.org_id and m.role = 'owner' and m.user_id <> old.user_id) then
    if tg_op = 'DELETE' then raise exception 'last_owner'; end if;
    if new.role <> 'owner' then raise exception 'last_owner'; end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create trigger keep_one_owner before update or delete on public.memberships
  for each row execute function app.keep_one_owner();

commit;
