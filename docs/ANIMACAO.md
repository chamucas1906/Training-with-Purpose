# Demonstração dos exercícios (DemoPlayer)

`src/components/DemoPlayer.tsx` escolhe como mostrar a demonstração pelo `kind` da `MediaRef`:

| kind | Como aparece |
|---|---|
| `poses` | Duas ilustrações (início e pico) com transição CSS em loop (`.demo-peak`, 2,6 s). É uma **aproximação visual**, não um vídeo; a ficha avisa. Com "reduzir movimento" do sistema fica só a posição inicial. |
| `image` | Imagem única (RepDB pose única, ou do utilizador). |
| `gif`, `video` | Ficheiro do utilizador, com licença registada. |

Nas listas usa-se só a posição inicial (miniatura sem animação). Para acrescentar `sequence` (vários frames) ou `model3d` (Blender): novo `kind` em `types.ts` e novo ramo no `DemoPlayer`; nada mais muda, porque exercício e demonstração ligam-se por `uid`.
