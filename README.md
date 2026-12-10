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


## Multiplayer beta (v0.7)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/brunoartur03-cyber/tactical-strike-online)

The offline browser game remains available on GitHub Pages. Online rooms need the Node.js service in `server/index.mjs` (WebSocket `/ws`); GitHub Pages cannot execute it. Deploy the included `render.yaml` blueprint in your own Render account, review the Free plan, and open the service HTTPS URL. From the game's Multiplayer menu the service URL is pre-filled when hosted by this service. On GitHub Pages, paste that HTTPS service URL manually. Private rooms have eight-character codes; a public room appears in the browser list. All humans must mark ready before the host can start. Bots fill vacancies if enabled. Room state is in memory; restart or deployment ends active rooms. No account system, reconnect recovery, persistent ranking or competitive anti-cheat is included in this beta.

Local server (Node.js 22+):

```sh
npm install
npm start
# open http://localhost:3000 in two independent tabs
npm test
```

The test runs a separate server and exercises two WebSocket clients, room creation, readiness, bot filling, inventory purchase and replicated movement. The browser menu and gameplay are separate integration concerns. Network game uses server-authoritative movement, inventory, round timer and health, with simplified server bots and hit detection. Offline play retains the previous engine.
