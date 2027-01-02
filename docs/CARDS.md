# Cards para redes (Story, Status e X)

> Em 02/01/2027. Complementa [ARQUITETURA.md](ARQUITETURA.md) e [PENDENCIAS.md](PENDENCIAS.md).

## O que é

Card é a imagem de compartilhamento do Entende Pinheiro: o dado principal de uma publicação em um cartão branco sobre papel, com a marca, o número em destaque, até três pontos, a fonte e o endereço da página no rodapé. Serve para Story do Instagram e Status do WhatsApp (9:16) e para o X (16:9).

São dois formatos, sempre gerados do mesmo JSON:

| Formato | Tamanho | Onde usar |
| --- | --- | --- |
| `-9x16.png` | 1080 × 1920 | Story do Instagram, Status do WhatsApp |
| `-16x9.png` | 1200 × 675 | X/Twitter |

Cada card sai do mesmo dado que está na página do site: o card não inventa número, arredonda nem troca a fonte. A nota e a linha **Fonte:** são parte do desenho, e o rodapé sempre diz "site independente, não é órgão oficial".

## Onde mora cada coisa

| Caminho | Papel |
| --- | --- |
| `data/cards/<slug>.json` | O card: um JSON por card (os exemplos e os publicados) |
| `scripts/gerar_cards.py` | Gerador em Python (Pillow) — gera os PNGs de um JSON ou de uma pasta |
| `content/cards/_index.md` + `layouts/cards/list.html` | A página `/cards/` no site |
| `static/js/cards.js` + `static/css/cards.css` | O gerador no navegador: prévia e download do PNG |
| `static/cards/` | Saída padrão do script (os PNGs gerados, quando forem publicados) |

## O JSON de um card

Um arquivo por card em `data/cards/`, com o nome do `slug`:

```json
{
  "slug": "iss-autonomo-156",
  "kicker": "Quanto eu pago · Pinheiro (MA)",
  "titulo": "Trabalha por conta própria? Este é o ISS fixo por mês",
  "destaque": "R$ 156",
  "destaque_label": "por mês, no nível superior",
  "itens": [
    "Elementar: R$ 15 · Médio: R$ 53 (por mês)",
    "Alvará do autônomo à parte: de R$ 56,90 a R$ 283,33 por ano",
    "MEI continua no DAS e é isento do alvará"
  ],
  "nota": "PL 020/2026, art. 101, I: aprovado em 29/12/2026, ainda sem sanção do prefeito. Valores previstos para 2027; a lei não lista as profissões de cada nível.",
  "fonte": "PL 020/2026, art. 101, I, e Tabela V.1",
  "url": "pinheiro.tecnocivismo.com.br/quanto-eu-pago"
}
```

- `slug` — nome do arquivo de saída (`<slug>-9x16.png`, `<slug>-16x9.png`).
- `kicker` — linha de cima, em caixa alta (seção · data).
- `titulo` — a manchete; quebra sozinha e diminui a fonte para caber (até 5 linhas no 9:16, 4 no 16:9).
- `destaque` e `destaque_label` — o número ou placar grande e o que ele significa (opcionais).
- `itens` — até 3 pontos curtos (opcionais).
- `nota` — ressalva em letra fina, acima da linha de rodapé (opcional; no 16:9 cabe uma linha).
- `fonte` — de onde veio o dado, vira a linha "Fonte: …" (opcional).
- `url` — o endereço que aparece no rodapé (padrão `pinheiro.tecnocivismo.com.br`).

## Gerar no site (`/cards/`)

A página `/cards/` tem o gerador no próprio navegador:

1. Preencha os campos (ou clique em **Usar este card** num exemplo).
2. Alterne entre **Story/Status · 9:16** e **X · 16:9** para ver a prévia.
3. **Baixar 9:16** ou **Baixar 16:9** salva o PNG no tamanho certo, com o nome `<slug>-<formato>.png`.
4. **Copiar JSON** copia o card no formato de `data/cards/<slug>.json`, para guardar no repositório ou rodar no script.

A página lê os exemplos de `data/cards/` (o site mostra todos os JSON que estiverem ali) e desenha cada um na hora, com as fontes do site (Inter e Merriweather) e o escudo em `static/brand/escudo.png`. Não há PNG fixo no repositório: o desenho é sempre o mesmo da página.

## Gerar pelo script

Na raiz do repositório:

```bash
python3 scripts/gerar_cards.py --spec data/cards/iss-autonomo-156.json
python3 scripts/gerar_cards.py --spec data/cards                  # todos os JSON da pasta
python3 scripts/gerar_cards.py --spec data/cards/novo.json --saida tmp/cards
```

Precisa de Python 3 e Pillow. As fontes padrão no servidor são Noto Sans variável (`/usr/share/fonts/google-noto-vf/NotoSans[wght].ttf`) e C059 Bold (`/usr/share/fonts/urw-base35/C059-Bold.otf`); o script procura outras no lugar e aceita `CARD_FONTE_SANS` e `CARD_FONTE_SERIF` para apontar os arquivos. Sem `--saida`, os PNGs vão para `static/cards/`; sem `--repo`, a raiz é a pasta acima de `scripts/`.

## Identidade

- Fundo `#F7F4EC`, cartão `#FFFFFF` com borda `#E3DDCF`, texto `#1C1F1D`, secundário `#39413C`, discreto `#5C6660`.
- Verde `#1E4D33` (marca, número, marcadores), link `#1F6B45`, terracota `#B5533C` (só em aviso).
- Fontes: Inter (sem serifa) e Merriweather (serifa) no site; Noto Sans e C059 no script — mesma hierarquia e mesmos tamanhos.
- Marca: escudo `static/brand/escudo.png` + "ENTENDE PINHEIRO / Pinheiro · Maranhão".
- Rodapé: endereço em verde e "site independente, não é órgão oficial".

## Junto com cada publicação

Toda publicação do Entende Pinheiro (resumo da Câmara de sexta, artigo de segunda, post) sai com o seu card:

1. Escreva o card com o mesmo texto e os mesmos números da publicação, conferidos na fonte (em tributos, cada número com o artigo da lei; valor anterior e data quando o dado mudou).
2. Guarde o JSON em `data/cards/<slug>.json` se ele deve ficar como exemplo na página `/cards/`; para um card avulso, use `tmp/cards/<slug>.json`.
3. Gere os dois formatos com `python3 scripts/gerar_cards.py --spec <arquivo>` (ou pelo botão da página `/cards/`) e mande o PNG junto com a publicação.
