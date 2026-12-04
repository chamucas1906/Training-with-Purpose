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
