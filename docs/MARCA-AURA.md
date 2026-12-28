# Guia curto da marca Aura

Para quem escreve textos, faz artes, vídeos ou telas da Aura. Uma página só, de propósito.

## Quem é a Aura

A Aura é uma **coruja**: sábia, curiosa e prestativa. Ela guia a visita (dicas entre as seções do site), conversa no chat (a coruja do canto da tela) e apresenta os produtos nos vídeos. Não é uma professora séria nem um robô: é uma amiga que entende de IA e explica sem complicar.

- **Fala:** curta, direta, em segunda pessoa ("você"), com calor humano. Uma ideia por frase.
- **Promete só o que existe.** Nada de depoimento inventado, números inventados, "preço antigo" falso ou marca de cliente sem autorização.
- **Sem medo de vender, sem pressão:** "Dá para começar grátis, sem cartão" e "7 dias para pedir o dinheiro de volta" são as frases de confiança da marca, porque são verdade.
- **Evitar:** termos técnicos sem explicação, ironia, gírias, exclamações em excesso, urgência falsa ("só hoje").

## A coruja

- Desenho vetorial em `components/brand/CorujaAura.tsx` (site) e `koda-videos/src/auracoruja/Coruja.tsx` (vídeos). Corpo azul em degradê, olhos âmbar, chapéu de mago azul-noite com uma constelação.
- **Estados no chat:** parada (pisca e respira), ouvindo (inclina a cabeça e os olhos seguem o mouse), pensando (as estrelas do chapéu piscam), falando (balança de leve).
- Respeita "menos movimento" do aparelho: fica parada, sem piscar.
- Não deformar, não trocar as cores, não pôr roupa de outra marca. No Natal, a versão de festa fica só na branch `natal`.

## Cores

| Uso | Cor |
|---|---|
| Fundo escuro (céu) | `#050d24` → `#12306e` |
| Azul principal | `#2563eb` (claro: `#1d4ed8`) |
| Azul de destaque | `#3b82f6`, `#9cc0ff` |
| Âmbar (olhos, brilho) | `#ffd36b` → `#f5a524` |
| Destaque em degradê nos títulos | `#adffe4` → `#68f3e7` → `#6fb2ff` |

## Letras

- **Geist** para tudo (títulos e textos).
- **Fraunces itálico** só nas palavras em destaque dos títulos, em degradê (função `destacar()` em `components/ui/Destaque.tsx`).
- Nos vídeos, títulos em **Instrument Serif** com degradê branco → azul → âmbar.

## Imagens e vídeos

- Imagem que não foi feita na própria Aura leva o selo **"Imagem ilustrativa"**.
- Vídeo da home: `public/videos/aura-coruja-{pt,en}.mp4` (30 s, sem som, feito no Remotion em `koda-videos/src/auracoruja/Apresenta.tsx`). Português no site em pt, inglês nos outros idiomas.
- Para refazer: `npx remotion render Aura-Coruja-pt out/aura/aura-coruja-pt.mp4 --scale=0.6666666666666666 --crf=26 --concurrency=2 --muted` (e o mesmo com `-en`).
- Preço não entra em vídeo nem em arte fixa (muda e precisa do OK do dono); só no site, que lê a tabela.
