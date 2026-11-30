# QA · reconstrução de 2026-11-25

Reconstruído sobre o zip da primeira ronda (só openGym, tema escuro) a partir da especificação guardada no Project e do artefacto publicado. O zip de 18/11 com 24 testes não estava acessível, por isso **não é uma cópia dele**: o código da biblioteca RepDB, o DemoPlayer e os testes foram reescritos.

## Verificado
- `npx tsc` sem erros; `npm run build` ok; `npm test` 28 testes ok (contagens, uids únicos, vocabulário pt-PT, media no disco, licença/atribuição, filtros).
- `import-repdb.mjs --check` idempotente.
- Verificação visual em Chrome 1440×900: Dashboard, Clientes, Avaliações, Motor, Evolução, Relatórios, Exercícios (lista, cartões, ficha). Sem erros de JavaScript.

## Não verificado
- Safari, Firefox, ecrãs < 1280 px (a app é desktop-first).
- Os ficheiros de tipo de letra vêm do Google Fonts; no ambiente de teste não carregaram (o logótipo cai para a fonte de reserva).
- Contraste de todas as combinações do tema claro; só verificado por amostragem.
- Os tamanhos de letra seguem o mesmo critério do artefacto (9–11 px para 11–13 px), mas não foram comparados pixel a pixel.
