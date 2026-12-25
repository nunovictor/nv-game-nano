# Wormhole

Corrida de carros vista de cima, em circuitos fechados de 3 voltas, com alguns tiros e portais, para 2 a 4 jogadores, cada um no seu telemóvel. Corre no browser, sem instalar nada.

## Jogar

1. Num telemóvel: **Convidar jogadores**. Nos outros (até 3): ler o QR code ou escrever o código e **Entrar na corrida**. Quem criou a sala carrega em **Começar**.
2. Botões da esquerda: rodar o carro. Botões da direita: avançar, travar/recuar e disparar. A câmara não roda. Na relva perde-se velocidade e, longe demais da pista, o carro volta ao sítio de onde saiu.
3. Depois de apanhar uma caixa **?**, o botão de disparo usa o que saiu: míssil, mina, turbo ou escudo.
4. Os portais em espiral saltam uma parte da pista. Há sempre um caixote à frente: rebenta-o a tiro.

5. Cinco mundos: Boca do Vulcão (fogo), Glaciar (gelo que escorrega), Recife (água que trava), Oficina (óleo) e Doçaria (caramelo que prende). Todos têm rampa sobre um buraco, loop, túnel e bifurcação. Quem cai volta atrás, sem perder voltas.

Também dá para dois no mesmo telemóvel e para treinar contra três robôs. No computador: setas e espaço (segundo jogador: WASD e F).

## Publicar

Site estático, sem compilação: Settings > Pages > Deploy from a branch, pasta `/ (root)`.
Localmente: `python3 -m http.server`.

## Código

Ao mudar ficheiros em `js/`, aumentar o `?v=` nos imports e no `index.html`, e o `VERSION` em `js/diag.js`, para os telemóveis não misturarem versões.

- `js/track.js`: circuitos (pontos desenhados à mão em `LAYOUTS`) e o que há na pista.
- `js/worlds.js`: aspeto dos cinco mundos (cores, chão, objetos, superfícies).
- `js/music.js`: uma música por mundo, em notação simples.
- `js/world.js`: regras da corrida. Cada telemóvel manda no seu carro e decide se foi atingido.
- `js/net.js`: ligação direta em estrela, com quem cria a sala a retransmitir (WebRTC, com o servidor público do PeerJS só para os telemóveis se encontrarem).
- `js/relay.js`: plano B. Se a ligação direta não abrir em 4 segundos, passa por servidores MQTT públicos (EMQX e HiveMQ). O canal é público: só lá podem passar dados do jogo.
- `js/diag.js`: ecrã "Testar ligação", registo de eventos e relatório para depurar (sem IPs nem códigos de sala).
- `js/draw.js`, `js/sound.js`, `js/main.js`: desenho, sons e ecrãs.
- `vendor/`: PeerJS (MIT), Eclipse Paho MQTT (EPL/EDL), qrcode-generator (MIT) e a fonte Lilita One (OFL).
