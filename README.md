# Jogo do impostor

Jogo de festa para 3 a 20 pessoas com um só telemóvel. Abre `index.html` num browser; não precisa de instalação.

1. Escrevem-se os nomes e escolhe-se o número de impostores e se há dica.
2. O telemóvel passa de mão em mão: cada jogador mantém o dedo na lata para ver a palavra, ou descobrir que é impostor.
3. Discutem, votam em segredo e o jogo revela os impostores e soma os pontos.

## Pontuação (opcional)

| Situação | Pontos |
| --- | --- |
| Inocente vota num impostor | +2 (+1 se um impostor adivinhar a palavra) |
| Inocente recebe o voto de outro inocente | +1 por voto, só se um impostor for apanhado |
| Impostor escapa | +3 |
| Impostor apanhado adivinha a palavra | +2 |

Um impostor é apanhado se ninguém tiver mais votos do que ele. Compensa dar pistas que
confundam um colega, sem desviar a mesa toda; pistas óbvias ajudam o impostor a adivinhar.

As palavras e as dicas estão na lista `WORDS`, em `index.html`, no formato `palavra:dica`.
