# Wormhole

Corrida de carros vista de cima, com tiros e portais, para dois jogadores em dois telemóveis. Corre no browser, sem instalar nada.

## Jogar

1. Num telemóvel: **Convidar jogador**. No outro: ler o QR code (ou escrever o código) e **Entrar na corrida**.
2. Arrastar o dedo para conduzir. O carro acelera sozinho.
3. O botão redondo dispara. Depois de apanhar uma caixa **?**, usa o que saiu: míssil, mina, turbo ou escudo.
4. Os portais em espiral saltam uma parte da pista. Há sempre um caixote à frente: rebenta-o a tiro.

Também dá para dois no mesmo telemóvel e para treinar contra o robô. No computador: setas e espaço (segundo jogador: A/D e W).

## Publicar

Site estático, sem compilação: Settings > Pages > Deploy from a branch, pasta `/ (root)`.
Localmente: `python3 -m http.server`.

## Código

- `js/world.js`: regras e pista. Cada telemóvel manda no seu carro e decide se foi atingido.
- `js/net.js`: ligação direta (WebRTC, com o servidor público do PeerJS só para os telemóveis se encontrarem).
- `js/draw.js`, `js/sound.js`, `js/main.js`: desenho, sons e ecrãs.
- `vendor/`: PeerJS (MIT), qrcode-generator (MIT) e a fonte Lilita One (OFL).
