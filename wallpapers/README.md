# Wallpapers 3D do patinho

![As quatro cenas](previa.jpg)

Quatro cenas em three.js com o patinho em voxel, gerado do sprite oficial de 28×22 (`web/src/lib/duck-sprites.ts`):

| Cena | O que mostra |
| --- | --- |
| `debug` | o patinho de óculos lendo o código na mesa |
| `esc` | o patinho sentado numa tecla do teclado mecânico |
| `merge` | o histórico do git, com o patinho no HEAD |
| `deploy` | o patinho cargueiro levando contêineres no mar |

As mesmas cenas (`src/scenes.js`) servem para as imagens, com path tracing, e para a versão animada.

```bash
npm ci
node render.mjs                              # tudo, em out/ (macbook, ultrawide e celular)
node render.mjs debug,esc 4k 300             # cenas, formatos e amostras
node render.mjs todas previa,previacel 60    # prévia rápida
node live.mjs serve                          # versão animada em http://127.0.0.1:4173
```

O render usa o Google Chrome instalado e a GPU; `CHROMIUM=/caminho` troca o navegador.
Esta pasta não entra no build nem no deploy do app, e `out/` e `dist/` ficam fora do git.

O `three-gpu-pathtracer` está fixo na 0.0.24, a versão WebGL usada aqui (a 0.0.31 só tem WebGPU). Ela tem dois
problemas já contornados no código: zera as cores ao misturar atributos `color` RGB e RGBA, e deixa
a malha preta com `clearcoat` maior que zero.
