# Virada de 21:00 — o que este repositório já tem e o que falta

> **Nota de 01/01/2027:** documento histórico do planejamento de 31/12/2026. Depois dele: o relato de problemas foi removido e `/problemas/` virou `/prefeitos/acoes/` (301); o tema claro e a revisão de layout foram aplicados; a arquitetura atual está em [ARQUITETURA.md](ARQUITETURA.md) e a migração dos sites antigos em [MIGRACAO-SITES-ANTIGOS.md](MIGRACAO-SITES-ANTIGOS.md).

Feito em 31/12/2026, antes das 21:00, só com o que não toca no D1 nem no PocketBase.

## Contrato de caminhos

O site novo usa estes caminhos; os templates e o menu já apontam para eles.

| Menu | Caminho | Arquivo de conteúdo | Template |
| --- | --- | --- | --- |
| Leis | `/normas/` | `content/normas/_index.md` + `content/normas/*.md` (normas) | `layouts/normas/list.html`, `layouts/normas/single.html` |
| Câmara | `/camara/` | `content/camara/_index.md` | `layouts/camara/list.html` |
| — Sessões | `/sessoes/` | `content/sessoes/_index.md` + `content/sessoes/*.md` | `layouts/_default/list.html`, `single.html` |
| — Proposições | `/proposicoes/` | `content/proposicoes/_index.md` + páginas | idem |
| — Vereadores | `/vereadores/` | `content/vereadores/_index.md` + páginas | idem |
| Diário Oficial | `/diario/` | `content/diario/_index.md` + `content/diario/ed-*.md` | `layouts/diario/list.html`, `single.html` |
| Problemas do povo | `/problemas/` | `content/problemas/_index.md` (+ páginas) | `layouts/problemas/list.html` |
| Como ler | `/como-ler/` | `content/como-ler.md` (layout `como-ler`) | `layouts/_default/como-ler.html` |
| Newsletter | `/newsletter/` | `content/newsletter.md` (layout `newsletter`) | `layouts/_default/newsletter.html` |
| Sobre | `/sobre/` | `content/sobre.md` | `layouts/_default/single.html` |

## Front matter que os templates já leem

- **Normas** (como o `gen.py` do entende-leis escreve): `title`, `tipo_label`, `numero`, `data` (AAAA-MM-DD), `situacao_label`, `ementa`. Lista ordenada por `data` desc; página única mostra o `Content` (HTML `texto-legal`). Chips: `.chip.ok` (neutro) — a paleta de situação pode ser afinada depois.
- **Sessões**: `title`, `data`, `n_presentes`, `n_pauta`, `n_votacoes`.
- **Diário** (gerado por `scripts/gerar_paginas_diario.py`): `title` ("Diário Oficial nº 0163"), `date` (ISO), `numero`, `volume`, `categoria` (`EXECUTIVO`/`LEGISLATIVO`), `categoria_label`, `data_fmt`, `url_pdf`, `arquivo`, `n_atos`; o corpo é HTML com blocos `.ato-bloco`.
- **Home**: conta as páginas de `normas`, `sessoes` e `diario`; se não houver, mostra o bloco vazio. Não depende de `data/*.json` (o `data/glossario.json` é o único dado, e é editorial, da apostila do Como ler).

## O que fica para as 21:00 (na ordem do plano)

1. **Pacote de dados do site** lendo direto do D1: `gen.py` e os templates de melhorias-site (normas com texto e PDF, página de vereador, índices por ano e tipo, páginas vazias, responsivo) portados para este tema (baseof/menu/rodapé daqui) e commitados aqui. A branch `melhorias-site` do entende-leis continua sendo a referência do que aqueles templates fazem.
2. **Diário no D1**: `migrations/0001_diario.sql`, depois `scripts/diario_para_d1.py` e `scripts/vincular_atos_normas.py` (ver `docs/DIARIO.md`), e `scripts/gerar_paginas_diario.py` para `content/diario/`.
3. **Publicar**: criar o projeto Cloudflare Pages `entende-pinheiro` (nome já em `wrangler.toml`), ligar `pinheiro.tecnocivismo.com.br`, conferir ao vivo.
4. **Depois**: redirecionar a raiz do `leis.tecnocivismo.com.br`, apagar os repos antigos, newsletter para a lista General, Diário da Câmara, edições 0001–0027 se faltarem.

## Pendências conhecidas deste pacote estático

- **Não foi possível rodar o Hugo aqui** (não há binário do Hugo neste ambiente): os templates seguem a sintaxe e as funções usadas no entende-leis e foram revisados um a um, mas o primeiro `hugo --minify` de verdade tem de rodar antes de publicar. Se algo falhar, o erro aparece no build, sem tocar em dado.
- **Imagem de compartilhamento (og:image)**: não foi incluída; o baseof traz og:title/description/url e `twitter:card=summary`. Gerar depois com o `og.py` (1200×630) e acrescentar a tag.
- **Busca**: a caixa de busca da home não entrou (depende do `/api/busca` e dos dados); a rota fica para o passo 1.
- **Votações**: a página única `/votacoes/` do entende-leis não foi trazida; votações aparecem dentro das sessões. Decidir no passo 1 se volta como página.
- **Problemas do povo**: sem mapa e sem relatos (nada foi copiado do mapa-cidadão); a página só tem o texto e o estado vazio.
- **A marca**: o favicon/logo é o recorte da foto oficial (inbox/2026-12-31/attachment-1-1d17d0.jpg), 108×170 px, dentro de SVG — nítido no tamanho do site; a versão vetorial da v3 (`tmp/logo_brasao_v3.png`, redesenhada) não foi usada porque ele pediu fidelidade ao brasão.
