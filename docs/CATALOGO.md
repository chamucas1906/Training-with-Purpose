# Catálogo de exercícios

Duas fontes, um só modelo (`uid = <fonte>:<id>`): **openGym** (5 632, só texto, nomes pt-PT) e **RepDB free tier** (708, texto EN + ilustrações). Planos guardam só o `uid`.

Fonte: openGym (https://github.com/DuarteSantos8/openGym) @ e4a68a94, **só dados de texto**. Sem código, sem frontend, sem media.

## Importar / atualizar

    node scripts/import-catalogue.mjs --src <openGym>/catalogue        # escreve src/data/catalogue/*
    node scripts/import-catalogue.mjs --src <openGym>/catalogue --check # falha se a saída em disco diferir

Idempotente: saída determinística (ordenada, sem datas). Duas corridas = ficheiros idênticos.
Falha sem escrever nada se aparecer um valor de vocabulário sem rótulo pt-PT (acrescentar em `labels.ts`).

## Modelo (independente da fonte) — `src/data/catalogue/types.ts`

- `uid` = `<fonte>:<id na fonte>` (ex.: `opengym:0042`, `manual:lx3k9`). É a única chave a guardar em planos/notas.
- Textos por idioma (`name`, `description`, `instructions`: `en`, `pt-PT`). Novo idioma = nova chave, sem migração.
- `license` por registo (`AGPL-3.0-only` ou `MIT`), `textSource`, `sourceExtra` (muscleMap, variantes) preservados.
- `movementPattern` e `difficulty`: a fonte não os tem; só existem em exercícios manuais.
- Media separada: `media.registry.json` (projeto) + `catalogo.media` (local). Exercício e demonstração ligam-se por `uid`; trocar a media não toca no exercício.

## Licenças

| Parte | Licença | Estado |
|---|---|---|
| Texto `textSource: exercisedb` (1 323) | MIT (ExerciseDB v1 via hasaneyldrm) | Importado; aviso em `THIRD_PARTY_NOTICES.md` |
| Texto `textSource: opengym` (4 309) | AGPL-3.0 | Importado; ver nota abaixo |
| Nomes pt-PT | Escritos para o openGym (AGPL) | Importados |
| GIFs/imagens (Gym visual) | Proprietária; reutilização fora do openGym proibida | **Excluídos. Nada lido nem copiado.** |

Uso privado: sem restrições práticas. Se a app for oferecida a outros PTs (acesso em rede), as obrigações da AGPL sobre o texto de 4 309 registos têm de ser avaliadas por um jurista. Cada registo traz `license`, por isso é possível filtrar só os MIT.

## RepDB (free tier) · texto + ilustrações

Fonte: github.com/RepDB/exercise-dataset @ f12da45. 708 exercícios (o README diz 701), 1 231 WebP 512×512 (523 com início+pico, 185 com pose única) e 29 ícones de músculo. Texto em EN/DE/ES, **sem pt-PT**: a app usa EN e não traduz para não inventar.

    node scripts/import-repdb.mjs --src <clone RepDB>          # escreve src/data/catalogue/repdb.*.json e public/media/repdb/*
    node scripts/import-repdb.mjs --src <clone RepDB> --check  # falha se a saída em disco diferir

Idempotente e determinístico. Falha sem escrever se aparecer um valor de zona, categoria, equipamento ou músculo sem rótulo pt-PT (acrescentar em `labels.ts`).

- Vários músculos principais: guardados todos em `sourceExtra.primaryMuscles`; o filtro "Músculo" apanha qualquer um deles (ex.: quadríceps = 124, não 12). `secondaryMuscles` só tem os secundários reais.
- Equipamento: usa o campo da fonte; sem campo e `is_bodyweight` → "Peso do corpo"; senão fica vazio ("Não indicado"). Não se adivinha.
- 126 nomes EN iguais aos do openGym (comparação exata, sem maiúsculas): listados em `repdb.meta.json`, não fundidos.
- Não é lido nem copiado: `premium-samples/` (evaluation-only), `images/equipment/`, textos DE/ES.

### Licença RepDB (LICENSE-DATA.md)

Uso comercial **dentro de aplicações**, com atribuição visível "Exercise data by RepDB (repdb.co)" (rodapé da página Exercícios e ficha do exercício). Proibido: redistribuir como dataset/API (por isso o catálogo fica em ficheiros estáticos do build e não na base de dados), usar as imagens em IA generativa, usar `premium-samples/` em produção. Se a app for oferecida a outros PTs, confirmar por escrito com support@repdb.co.
