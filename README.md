# Tactical Strike Online

FPS 3D original para navegador, versão 0.2 Arsenal. Protótipo contra bots, sem multiplayer nesta etapa.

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

## Arsenal e economia

- Saldo inicial: 800 CR; abate: 200 CR; vitória: 1000 + 150 × rodada concluída.
- Viper P9 grátis, Vector S 650 CR, Sentinel R 1350 CR, Titan H 2200 CR.
- Escudo: 350 CR por reposição a 50 pontos.
- Loja inicial e entre rodadas; armas adquiridas permanecem disponíveis durante a partida.
- Modelos procedurais de personagens, armas, texturas e detalhes arquitetônicos.

## Publicação

Em Settings > Pages, selecione Deploy from a branch, branch main, diretório /(root) e Save.

## Desenvolvimento local

Sirva o diretório com um servidor HTTP, por exemplo `python -m http.server 8000`, e abra http://localhost:8000. Não há etapa de build.

## Limitações

Código, conectividade do mapa e pontos de spawn verificados estaticamente. Testes de navegador da versão 0.1 aprovados; v0.2 em validação. Modelos geométricos originais. Não há ativos de Counter-Strike, servidor multiplayer, contas, persistência ou suporte touch nesta versão.

Motor gráfico: [Three.js](https://threejs.org/) (MIT).
