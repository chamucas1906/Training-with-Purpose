# Plano — modo aluno e restantes ecrãs do mockup

**Data:** 2026-11-30 · **Fonte:** `rc-hppa-mockup.zip` (62 ecrãs, telemóvel) + app atual (React/Vite, desktop, `localStorage`) + `0001_init.sql`.
**Objetivo:** levar o modo aluno (17 ecrãs) para a app e, depois, o resto do mockup, começando por algo que já dê para mostrar a um aluno.

## Ponto de partida

- A app cobre ~26 dos 62 ecrãs (modo PT desktop). Faltam ~36: modo aluno, login/RGPD, onboarding, pedidos e pagamentos, planos/construtor/sessões, alimentação, licenças.
- **O esquema SQL já tem boa parte do que o aluno precisa:** `training_plans`, `plan_days`, `plan_items`, `workout_sessions`, `set_logs`, `body_metrics`, `consents`, `invites`, `reports`, e políticas `client_read`/`client_manage`.
- **Falta no SQL:** política de leitura de `reports` para o aluno (nota do ecrã 39), tabelas de pagamentos/mensalidades, de alimentação (registos e recomendações) e o bucket privado de comprovativos.
- Reaproveitável: tipos e motor de testes, catálogo de exercícios, `DemoPlayer` (poses início→pico do ecrã 32), gráficos Recharts, primitivas de `ui.tsx`.

## Decisões a tomar (com a minha recomendação)

| # | Decisão | Recomendação |
|---|---|---|
| 1 | O modo PT passa a telemóvel como no mockup? | **Não, por agora.** Manter o PT em desktop e fazer só o aluno mobile. Ecrãs do PT em mobile ficam para a Fase 6. |
| 2 | Cantos: mockup arredondado vs app com raio 0 | Criar um token de raio. O shell do aluno usa o do mockup; o PT mantém 0 até decidires unificar. |
| 3 | Backend: já ou depois? | **Primeiro com dados de exemplo** (Fase 1), para mostrar cedo. Supabase na Fase 3. |
| 4 | Um só código ou duas apps? | **Um só:** depois do login, PT → Dashboard, aluno → Hoje (sem ecrã de escolha de modo, como diz o mockup). |

## Fases

### Fase 1 — Modo aluno demonstrável (dados de exemplo) · tamanho M
Resultado: abrir a app como a aluna "Ana" e percorrer o treino do dia.
- Shell mobile do aluno com barra de 5 tabs (Hoje, Plano, Alimentação, Evolução, Perfil) e entrada "Pré-visualizar como aluno" nas Definições do PT.
- Tipos + dados de exemplo para plano, dia, item, sessão, séries e medidas (espelham as tabelas SQL).
- Ecrãs: **28** Início · **29** Plano · **30** Dia · **31** Exercício · **32** Treino em curso (séries kg/reps, descanso com +15 s/saltar, `DemoPlayer`) · **33** Concluído · **34** Histórico.
- Evolução com dados já existentes: **35** Evolução · **36** Testes · **37** Registar medidas · **38** Avaliações · **40** Perfil.
- Lógica pura testada com Vitest: progresso da semana, "sugerido X kg", cálculo de variação entre avaliações.

### Fase 2 — Lado do PT que alimenta o aluno · tamanho M
- **20** Planos do cliente · **21** Construtor de plano · **22/23/24** escolher/ver/criar exercício (reutiliza `Exercicios`) · **25** Sessões registadas · **52.1** Os meus treinos.
- O que o PT constrói aparece no Hoje/Plano do aluno.

### Fase 3 — Backend real (Supabase) · tamanho L
- Autenticação e papéis (PT vs aluno), aplicar `0001_init.sql` e estender o `rls_test.sql`.
- Novas migrações: política `client_read` em `reports` (ecrã 39), tabelas de pagamentos/mensalidades e de alimentação, bucket privado para comprovativos e formulário.
- Camada de dados no lugar do `localStorage`; **01** Login e **04** Consentimentos (RGPD) como porta de entrada.
- Pré-requisito legal antes de ligar dados reais: base legal e consentimento para dados de saúde (formulário e avaliações).

### Fase 4 — Novo aluno e pagamentos · tamanho L
- **41/41.1** boas-vindas e criar conta (link do PT com o slug da organização; função cria o cliente como lead ligado ao `user_id`) · **42** formulário de conhecimento · **43** registar pagamento · **44** à espera de confirmação.
- PT: **45** pedidos · **46** pedido de novo aluno · **48** confirmar comprovativo · **47** pagamentos · **51.1** método de pagamento. Aluno: **54** mensalidade.
- Pagamento MB WAY manual no início; guardar meses, valor declarado e confirmado, e calcular o fim do acesso. Automatizar mais tarde.

### Fase 5 — Alimentação · tamanho M
- **49** recomendações (PT) · **50** registo alimentar do aluno · **51/52/53** alimentação, registar refeição, recomendações do treinador.
- **Parar e confirmar o limite legal** antes de lançar: recomendações gerais sim, planos alimentares são da competência de nutricionistas.

### Fase 6 — Fecho · tamanho S/M
- **39** relatório em PDF para o aluno, **27** licenças, **08/11** ajustes do PT, ecrãs do PT em mobile se a decisão 1 mudar.
- Repetir a passagem de acessibilidade (rótulos, teclado, foco, contraste) sobre todos os ecrãs novos.

## Verificação (proporcional, sem repetir o que já passou)

- **Lógica:** Vitest nos cálculos novos (progresso, sugestões, variações).
- **RLS:** estender `rls_test.sql` para cada tabela nova e para o caso "aluno A não vê dados do aluno B".
- **Ecrãs:** comparar cada ecrã com o PNG do mockup uma vez, em 390×844, e correr a medição de acessibilidade já usada (campos sem nome, alvos < 44px no aluno, texto < 12px).
- **Não** voltar a testar ecrãs do PT que a mudança não toca.

## Riscos

- **Dados pessoais de saúde** (formulário, comprovativos, medidas): bucket privado, RLS testada, consentimento registado.
- **Pesquisa de exercícios em português:** a base RepDB não tem nomes pt-PT; até haver tradução a pesquisa só encontra o openGym.
- **Pagamento manual** não escala; planear a automação cedo.
- **Identidade visual:** mistura de raio 0 (PT) e arredondado (aluno) precisa de decisão para não parecerem duas apps.
- **O mockup tem "Rafael" e valores de exemplo** nos ecrãs: tirar de dentro do código, vir sempre de `settings`/dados.

## Próximo passo sugerido

Confirmar as decisões 1–4 e começar a **Fase 1**. É a que dá um resultado mostrável ao teu aluno mais depressa.
