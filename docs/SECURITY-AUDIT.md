# Security audit inicial — 2026-12-04 (Europe/Lisbon)

Âmbito: leitura de `0001_init.sql`, `rls_test.sql`, pesquisa de padrões em `src/` e `scripts/`, histórico git (padrões de segredos), `npm audit`.
Não verificado: nenhuma base de dados real ou local (achados de RLS vêm de leitura, não foram reproduzidos; `rls_test.sql` não foi executado); sem pentest; imagens e conteúdo dos zips não revistos.

A app atual não tem backend nem autenticação (dados fictícios em `localStorage`). Os achados de SQL têm de ser corrigidos **antes** de aplicar o esquema com dados reais.

## Estado em 2026-12-04
SEC-01 a 06 e SEC-08 corrigidos em `0002_security.sql`, validados com `rls_test.sql` num Postgres 17 descartável (todos `ok`; ordem em `tests/sql/supabase_stub.sql`). Sem teste dedicado: `item_id` (SEC-06) e SEC-08. Não aplicado a nenhum Supabase. SEC-07 e SEC-09 a 13 em aberto.
Consequências: o aluno lê a sua ficha por `rpc('my_client')`, não por `clients`; convites exigem email na ficha; funções novas precisam de `grant execute` explícito; o staff continua a poder registar consentimentos (fica em `recorded_by`).

## Corrigir antes de ligar o Supabase

| ID | Gravidade | Achado | Correção proposta |
|---|---|---|---|
| SEC-01 | Alta | `org_update` (SQL l.463) deixa o owner alterar todas as colunas, incluindo `plan`. Como `create_organization` é aberta a qualquer autenticado, qualquer pessoa cria uma org e passa-a a `studio`. | `revoke update on public.organizations from authenticated; grant update (name, slug) ...` |
| SEC-02 | Alta | `client_read` em `clients` (l.482) expõe a linha inteira ao aluno: `notes`, `stage`, `source`. | Mover campos privados para tabela só-staff, ou dar ao aluno uma view/RPC com colunas escolhidas. |
| SEC-03 | Média | Consentimentos RGPD forjáveis: o aluno define `granted_at`/`revoked_at` à vontade (l.487), o staff pode criar/alterar/apagar consentimentos (`staff_all`), e o aluno não consegue revogar. | Tabela append-only; datas postas por trigger; RPC de revogação. |
| SEC-04 | Média | `accept_invite` não compara o email do convite com o do utilizador: quem tiver o link fica com a ficha. | Exigir email confirmado igual a `invites.email`; limitar `p_days` (ex. 1–30). |
| SEC-05 | Baixa | `assessment_results.test_id` pode apontar para um teste privado de outra org. | Trigger que exija teste do sistema ou da mesma org. |
| SEC-06 | Baixa | Aluno pode referenciar `day_id`/`item_id` de outro aluno da mesma org. | Validar no `with check`. |
| SEC-07 | Baixa | Alunos `churned`/`paused` mantêm acesso (as funções `my_*` ignoram `stage`). | Decisão de produto. |
| SEC-08 | Baixa | Os `revoke ... from anon` só cobrem objetos já existentes; migrações futuras herdam os grants por defeito do Supabase. Funções de trigger sem `search_path`. | `alter default privileges`; `set search_path = ''`. |

Decisões de produto a confirmar: `trainer` tem acesso e delete total sobre todos os clientes da org; o consentimento de saúde não é exigido pela BD para gravar dados de saúde; qualquer aluno pode criar organizações.

## Ambiente e repositório

| ID | Gravidade | Achado | Correção |
|---|---|---|---|
| SEC-09 | Média (só dev) | `npm audit`: 6 vulnerabilidades (2 críticas, 1 alta, 3 moderadas) em vitest/vite/esbuild/tinypool. `npm audit --omit=dev`: 0. | Atualizar vite e vitest (major, testar). |
| SEC-10 | Média (local) | `.claude/launch.json` (alteração não commitada): `python -m http.server` escuta em toda a rede local; contém caminho com o nome do utilizador. | `--bind 127.0.0.1`; não commitar (repo público). |
| SEC-11 | Baixa | `.gitignore` não cobre `.env*` nem `*.zip` (`rc-hppa-mockup.zip` está por seguir). | Acrescentar ambos. |
| SEC-12 | Baixa | Google Fonts remoto (IP enviado à Google, RGPD) e sem CSP. | Alojar fontes; CSP no deploy (atenção ao build single-file, tudo inline). |
| SEC-13 | Nota | Dados de saúde em claro no `localStorage`. | Aceitável só com dados fictícios. |

## Sem achados
- Pesquisa por padrões de chaves/passwords no histórico git: nada.
- Sem `dangerouslySetInnerHTML`, `eval` ou `innerHTML` em `src/`.
- Dados mock usam `@exemplo.pt`.
- Isolamento entre organizações: FKs compostas e RLS em todas as tabelas, por leitura.
- Tokens de convite aleatórios, guardados só em hash, de uso único.

O repositório é **público**: ponderar não publicar este ficheiro antes de corrigir os achados.

## Estado após a 0003 — 2026-12-04
SEC-14 a 18 corrigidos em `0003_security.sql`; migrações 0001–0003 e `rls_test.sql` passam num Postgres 17 descartável (59 `ok`). Não aplicado a nenhum Supabase.
Consequências: o aluno usa `my_results()` e `my_body_metrics()` (`v_test_history` fica só para staff); `assessments.summary` continua visível ao aluno; membros novos só pelo backend; uma ficha já ligada só se desliga pelo backend; colunas novas em `clients` precisam de grant; o último owner não consegue apagar a conta sem transferir a org.
Residual: um trainer ainda pode mudar o email de uma ficha não ligada e convidar-se.

## Segunda passagem — 2026-12-04 (testes de ataque)
Método: cenários de ataque sobre 0001+0002 num Postgres 17 descartável com `tests/sql/supabase_stub.sql`; leitura dos scripts de importação, store e media; lockfile; padrões de segredos no histórico; definições do GitHub.

| ID | Gravidade | Achado (R = reproduzido) | Correção proposta |
|---|---|---|---|
| SEC-14 | Alta | R. O aluno lê `assessment_results.notes` e `body_metrics.notes` escritas pelo PT (também expostas por desenho: `assessments.summary`). A 0002 só fechou `clients`. | Confirmar que campos o aluno pode ver; dar-lhos por RPC/view, como `my_client`. |
| SEC-15 | Média | R. Quem criar uma org liga qualquer utilizador (conhecendo o uuid) a uma ficha ou como membro, sem consentimento; `my_client()` passa a devolver a ficha falsa. | `clients.user_id` só por `accept_invite` (grants por coluna); membros só por convite. |
| SEC-16 | Média | R. `trainer` re-liga a ficha de um aluno a outra conta (a própria incluída), contornando o SEC-04. | Mesma correção do SEC-15. |
| SEC-17 | Média | R. `trainer` apaga todos os clientes, com avaliações e consentimentos em cascata. | Delete só para owner, ou arquivar em vez de apagar. |
| SEC-18 | Média | R. O owner pode remover o último owner e deixar a org órfã. | Trigger que o impeça. |
| SEC-19 | Baixa | R. Sem limites de tamanho nem de datas: um aluno gravou 5 MB numa nota. | `check (length(...))`, limites em datas, rate limiting. |
| SEC-20 | Baixa | R. `assessed_by` (e, por leitura, `created_by`) é falsificável pelo staff. | Preencher por trigger. |
| SEC-21 | Baixa | `authenticated` tem TRUNCATE (ignora RLS) pelos grants por defeito; confirmado o privilégio no stub, sem caminho conhecido pela API. | `revoke truncate, references, trigger`. |
| SEC-22 | Média | GitHub: `main` sem proteção; Dependabot security updates desligado. Secret scanning e push protection ligados. | Ativar ambos. |
| SEC-23 | Baixa | Email pessoal nos autores de commits de um repo público. | Usar o endereço `noreply` do GitHub. |
| SEC-24 | Baixa | `import-repdb.mjs` aceita caminhos `../` vindos do dataset e copiaria o ficheiro para `public/`. Só com fonte maliciosa. | Rejeitar caminhos fora de `--src`. |

Confirmado por R: criação ilimitada de organizações por alunos. Bloqueado: trainer promover-se a owner; trainer tornar um teste global.

A verificar ao ligar o Supabase: "Confirm email" ativo (sem isso o SEC-04 não protege); schema `app` não exposto; políticas de Storage para `reports` (não existem); advisors do projeto.
No frontend (protótipo): `?aluno=<id>` abre o modo aluno de qualquer cliente sem autenticação, o que não pode passar para produção; URLs de media externas permitem rastreio se vierem a ser partilhadas.
Sem achados: lockfile (249 pacotes, todos do registry npm com integrity; scripts de instalação só em esbuild e fsevents); padrões de chaves no histórico; metadados Exif nas imagens.
Não verificado: nenhum Supabase real, conteúdo dos zips, licenças.
