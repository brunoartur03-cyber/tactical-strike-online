# Tactical Strike Online

FPS 3D original para navegador, versão 0.1. Protótipo contra bots, sem multiplayer nesta etapa.

## Jogar

Após habilitar GitHub Pages, acesse https://brunoartur03-cyber.github.io/tactical-strike-online/ em uma aba normal do navegador desktop com WebGL. É necessário teclado e mouse. Three.js 0.170.0 é carregado via jsDelivr; requer internet.

## Controles

- W/A/S/D: movimentação
- Mouse: mira
- Botão esquerdo: disparo contínuo
- R: recarga
- Shift: corrida
- Esc: pausa

Elimine os bots para avançar à próxima rodada. Vida e munição são restauradas entre rodadas. Escolha Recruta, Operador ou Veterano.

## Publicação

Em Settings > Pages, selecione Deploy from a branch, branch main, diretório /(root) e Save.

## Desenvolvimento local

Sirva o diretório com um servidor HTTP, por exemplo `python -m http.server 8000`, e abra http://localhost:8000. Não há etapa de build.

## Limitações

Código, conectividade do mapa e pontos de spawn verificados estaticamente. Teste de jogabilidade real pendente. Modelos geométricos originais. Não há ativos de Counter-Strike, servidor multiplayer, contas, persistência ou suporte touch nesta versão.

Motor gráfico: [Three.js](https://threejs.org/) (MIT).
