\set ON_ERROR_STOP on
\pset tuples_only on
-- as funções auxiliares pg_temp precisam de execute (a 0002 fecha o defeito)
alter default privileges grant execute on functions to public;
insert into auth.users(id,email,raw_user_meta_data) values
 ('a0000000-0000-0000-0000-000000000001','a@x','{"full_name":"PT A"}'),
 ('b0000000-0000-0000-0000-000000000002','b@x','{}'),
 ('c0000000-0000-0000-0000-00000000000a','ca@x','{}'),
 ('c0000000-0000-0000-0000-00000000000b','cb@x','{}');
insert into test_definitions(id,org_id,key,name,section_key,unit)
  values ('00000000-0000-0000-0000-00000000fe01',null,'vj','Salto vertical','power','cm');

create function pg_temp.as_user(u text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u, false); end $$;
create function pg_temp.expect_count(q text, n int, label text) returns void language plpgsql as $$
declare c int;
begin execute 'select count(*) from ('||q||') s' into c;
  if c <> n then raise exception 'FALHOU % : esperado %, obtido %', label, n, c; end if;
  raise notice 'ok   %', label; end $$;
create function pg_temp.expect_fail(q text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'ok   % (%)', label, left(sqlerrm,60); return; end;
  raise exception 'FALHOU % : devia ter falhado', label; end $$;
create function pg_temp.expect_zero_rows_changed(q text, label text) returns void language plpgsql as $$
declare c int;
begin execute q; get diagnostics c = row_count;
  if c <> 0 then raise exception 'FALHOU % : alterou % linhas', label, c; end if;
  raise notice 'ok   %', label; end $$;

set role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select public.create_organization('Org A','org-a') as org_a \gset
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select public.create_organization('Org B','org-b') as org_b \gset

-- PT A cria o seu mundo
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
insert into clients(id,org_id,full_name,email,stage) values
 ('11111111-1111-1111-1111-111111111111',:'org_a','Aluno A','ca@x','active'),
 ('11111111-1111-1111-1111-222222222222',:'org_a','Aluno A2','a2@x','active');
insert into assessments(id,org_id,client_id,status,summary) values
 ('22222222-2222-2222-2222-000000000001',:'org_a','11111111-1111-1111-1111-111111111111','final','ok'),
 ('22222222-2222-2222-2222-000000000002',:'org_a','11111111-1111-1111-1111-111111111111','draft','rascunho'),
 ('22222222-2222-2222-2222-000000000003',:'org_a','11111111-1111-1111-1111-222222222222','final','de outro aluno');
insert into assessment_sections(org_id,assessment_id,section_key,data) values
 (:'org_a','22222222-2222-2222-2222-000000000001','anamnese','{"nota":"privada"}');
insert into assessment_results(org_id,assessment_id,test_id,value) values
 (:'org_a','22222222-2222-2222-2222-000000000001','00000000-0000-0000-0000-00000000fe01',41),
 (:'org_a','22222222-2222-2222-2222-000000000003','00000000-0000-0000-0000-00000000fe01',33);
insert into training_plans(id,org_id,client_id,name,status) values
 ('33333333-3333-3333-3333-000000000001',:'org_a','11111111-1111-1111-1111-111111111111','Plano ativo','active'),
 ('33333333-3333-3333-3333-000000000002',:'org_a','11111111-1111-1111-1111-111111111111','Plano rascunho','draft'),
 ('33333333-3333-3333-3333-000000000003',:'org_a','11111111-1111-1111-1111-222222222222','Plano do A2','active');
insert into plan_days(id,org_id,plan_id,position,name) values
 ('44444444-4444-4444-4444-000000000001',:'org_a','33333333-3333-3333-3333-000000000001',0,'Dia A'),
 ('44444444-4444-4444-4444-000000000002',:'org_a','33333333-3333-3333-3333-000000000002',0,'Dia rascunho'),
 ('44444444-4444-4444-4444-000000000003',:'org_a','33333333-3333-3333-3333-000000000003',0,'Dia do A2');
insert into plan_items(id,org_id,day_id,exercise_uid,exercise_name,sets,reps_min,reps_max) values
 ('55555555-5555-5555-5555-000000000001',:'org_a','44444444-4444-4444-4444-000000000001','repdb:123','Agachamento',3,8,10),
 ('55555555-5555-5555-5555-000000000002',:'org_a','44444444-4444-4444-4444-000000000002','opengym:0042','Remada',3,8,10);
select public.create_invite('11111111-1111-1111-1111-111111111111') as tok \gset

-- PT B
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
insert into clients(id,org_id,full_name) values ('11111111-1111-1111-1111-bbbbbbbbbbbb',:'org_b','Aluno B');

\echo == Isolamento entre organizações
select pg_temp.expect_count('select 1 from clients',1,'B só vê o seu cliente');
select pg_temp.expect_count('select 1 from assessments',0,'B não vê avaliações de A');
select pg_temp.expect_count('select 1 from organizations',1,'B só vê a sua organização');
select pg_temp.expect_fail(format('insert into clients(org_id,full_name) values (%L,''intruso'')',:'org_a'),'B não insere em org A');
select pg_temp.expect_fail(format('select public.create_invite(%L)','11111111-1111-1111-1111-111111111111'),'B não cria convite para cliente de A');
select pg_temp.expect_fail(format('insert into assessments(org_id,client_id) values (%L,%L)',:'org_b','11111111-1111-1111-1111-111111111111'),'FK composta impede cliente de A em org B');
select pg_temp.expect_fail(format('insert into memberships(org_id,user_id,role) values (%L,%L,''owner'')',:'org_a','b0000000-0000-0000-0000-000000000002'),'B não se auto-adiciona a org A');

\echo == Outro utilizador com o link
select pg_temp.as_user('c0000000-0000-0000-0000-00000000000b');
select pg_temp.expect_fail(format('select public.accept_invite(%L)',:'tok'),'SEC-04 email diferente não aceita');

\echo == Aluno CA aceita convite
select pg_temp.as_user('c0000000-0000-0000-0000-00000000000a');
select pg_temp.expect_count('select 1 from clients',0,'antes do convite não vê nada');
select public.accept_invite(:'tok');
select pg_temp.expect_fail(format('select public.accept_invite(%L)',:'tok'),'token não é reutilizável');
select pg_temp.expect_count('select 1 from my_client()',1,'vê só a sua ficha');
select pg_temp.expect_count('select 1 from clients',0,'SEC-02 não lê a tabela clients');
select pg_temp.expect_count('select 1 from organizations',1,'vê a organização do PT');
select pg_temp.expect_count('select 1 from assessments',1,'só avaliação final própria');
select pg_temp.expect_count('select 1 from assessment_results',0,'SEC-14 não lê a tabela de resultados');
select pg_temp.expect_count('select 1 from my_results()',1,'só resultados próprios');
select pg_temp.expect_count('select 1 from assessment_sections',0,'não vê secções privadas');
select pg_temp.expect_count('select 1 from training_plans',1,'só plano ativo próprio');
select pg_temp.expect_count('select 1 from plan_days',1,'dias do plano ativo');
select pg_temp.expect_count('select 1 from plan_items',1,'itens do plano ativo');
select pg_temp.expect_count('select 1 from test_definitions',1,'vê testes do sistema');
select pg_temp.expect_count('select 1 from v_test_history',0,'vista não expõe resultados ao aluno');
select pg_temp.expect_count('select 1 from invites',0,'não vê convites');
select pg_temp.expect_count('select 1 from reports',0,'não vê relatórios');
select pg_temp.expect_zero_rows_changed('update clients set stage=''lead''','aluno não edita a ficha');
select pg_temp.expect_zero_rows_changed('update assessments set summary=''x''','aluno não edita avaliações');
select pg_temp.expect_fail(format('insert into clients(org_id,full_name) values (%L,''x'')',:'org_a'),'aluno não cria clientes');

\echo == Aluno regista treinos
insert into workout_sessions(id,org_id,client_id,plan_id,day_id,rpe) values
 ('66666666-6666-6666-6666-000000000001',:'org_a','11111111-1111-1111-1111-111111111111',
  '33333333-3333-3333-3333-000000000001','44444444-4444-4444-4444-000000000001',7);
insert into set_logs(org_id,session_id,item_id,exercise_uid,exercise_name,set_number,reps,load_kg) values
 (:'org_a','66666666-6666-6666-6666-000000000001','55555555-5555-5555-5555-000000000001','repdb:123','Agachamento',1,10,60);
select pg_temp.expect_count('select 1 from set_logs',1,'regista séries');
select pg_temp.expect_fail(format('insert into workout_sessions(org_id,client_id) values (%L,%L)',:'org_a','11111111-1111-1111-1111-222222222222'),'não regista em nome de outro aluno');
select pg_temp.expect_fail(format('insert into workout_sessions(org_id,client_id,plan_id) values (%L,%L,%L)',:'org_a','11111111-1111-1111-1111-111111111111','33333333-3333-3333-3333-000000000003'),'não usa plano de outro aluno');
select pg_temp.expect_fail(format('insert into set_logs(org_id,session_id,exercise_uid,exercise_name,set_number) values (%L,%L,''x:1'',''x'',1)',:'org_a','66666666-6666-6666-6666-999999999999'),'séries só em sessões válidas');
insert into body_metrics(org_id,client_id,weight_kg,source) values (:'org_a','11111111-1111-1111-1111-111111111111',80,'client');
select pg_temp.expect_fail(format('insert into body_metrics(org_id,client_id,weight_kg,source) values (%L,%L,80,''trainer'')',:'org_a','11111111-1111-1111-1111-111111111111'),'aluno não se faz passar por PT');
insert into consents(org_id,client_id,kind,version) values (:'org_a','11111111-1111-1111-1111-111111111111','health_data','v1');

select pg_temp.expect_count('select 1 from consents where granted_at > now() - interval ''1 minute''',1,'consentimento datado pela BD');
select pg_temp.expect_fail('update consents set granted_at=''2000-01-01''','SEC-03 não antedata');
select pg_temp.expect_fail('delete from consents','SEC-03 não apaga');
select public.revoke_consent(id) from consents;
select pg_temp.expect_count('select 1 from consents where revoked_at is not null',1,'SEC-03 aluno revoga');
select pg_temp.expect_fail(format('insert into workout_sessions(org_id,client_id,day_id) values (%L,%L,%L)',:'org_a','11111111-1111-1111-1111-111111111111','44444444-4444-4444-4444-000000000003'),'SEC-06 dia de outro aluno');

select pg_temp.expect_count('select 1 from my_body_metrics()',1,'vê as suas métricas');

\echo == Isolamento do aluno face à org B e ao PT B
select pg_temp.as_user('c0000000-0000-0000-0000-00000000000b');
select pg_temp.expect_count('select 1 from clients',0,'utilizador sem ficha não vê nada');
select pg_temp.expect_count('select 1 from training_plans',0,'nem planos');

\echo == PT A vê o que o aluno registou
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select pg_temp.expect_count('select 1 from set_logs',1,'PT vê séries do aluno');
select pg_temp.expect_count('select 1 from body_metrics',1,'PT vê métricas');
select pg_temp.expect_count('select 1 from consents',1,'PT vê consentimento');
select pg_temp.expect_count('select 1 from assessments',3,'PT vê tudo, inclusive rascunhos');

\echo == Correções 0002 (staff)
select pg_temp.expect_fail('update organizations set plan=''studio''','SEC-01 owner não muda o plano');
update organizations set name='Org A2';
select pg_temp.expect_fail(format('select public.create_invite(%L,365)','11111111-1111-1111-1111-222222222222'),'SEC-04 validade limitada');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
insert into test_definitions(id,org_id,key,name,section_key) values ('00000000-0000-0000-0000-00000000fe0b',:'org_b','priv','Privado B','power');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select pg_temp.expect_fail(format('insert into assessment_results(org_id,assessment_id,test_id,value) values (%L,%L,%L,1)',:'org_a','22222222-2222-2222-2222-000000000001','00000000-0000-0000-0000-00000000fe0b'),'SEC-05 teste de outra org');

\echo == Correções 0003
insert into body_metrics(org_id,client_id,weight_kg,notes) values (:'org_a','11111111-1111-1111-1111-111111111111',81,'privada');
select pg_temp.as_user('c0000000-0000-0000-0000-00000000000a');
select pg_temp.expect_count('select 1 from body_metrics where source=''trainer''',0,'SEC-14 não lê métricas do PT na tabela');
select pg_temp.expect_count('select 1 from my_body_metrics()',2,'vê os valores das duas métricas');
select pg_temp.expect_count('select 1 from my_body_metrics() where notes=''privada''',0,'SEC-14 sem notas do PT');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select pg_temp.expect_fail('update clients set user_id=null','SEC-16 staff não re-liga fichas');
select pg_temp.expect_fail(format('insert into clients(org_id,user_id,full_name) values (%L,%L,''x'')',:'org_a','c0000000-0000-0000-0000-00000000000b'),'SEC-15 não liga utilizador sem convite');
select pg_temp.expect_fail(format('insert into memberships(org_id,user_id,role) values (%L,%L,''trainer'')',:'org_a','c0000000-0000-0000-0000-00000000000b'),'SEC-15 não adiciona membros diretamente');
update clients set notes='ok' where id='11111111-1111-1111-1111-111111111111';
select pg_temp.expect_fail('delete from memberships','SEC-18 último owner não sai');
select pg_temp.expect_fail('update memberships set role=''trainer''','SEC-18 último owner não se despromove');
reset role;
insert into memberships(org_id,user_id,role) values (:'org_a','c0000000-0000-0000-0000-00000000000b','trainer');
set role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-00000000000b');
select pg_temp.expect_zero_rows_changed('delete from clients','SEC-17 trainer não apaga clientes');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
delete from clients where id='11111111-1111-1111-1111-222222222222';
select pg_temp.expect_count('select 1 from clients where id=''11111111-1111-1111-1111-222222222222''',0,'owner apaga cliente');
reset role;
delete from organizations where id=:'org_b';
select pg_temp.expect_count(format('select 1 from memberships where org_id=%L',:'org_b'),0,'apagar a org continua a funcionar');

\echo == anon não acede a nada
reset role; set role anon;
select pg_temp.expect_fail('select * from clients','anon sem acesso a clients');
\echo TESTES CONCLUIDOS
