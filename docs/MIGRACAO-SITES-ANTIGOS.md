# Dos sites antigos ao Entende Pinheiro

Feito em 01/01/2027. Este documento diz o que cada repositório antigo tinha, para onde foi no `entende-pinheiro` e o que ficou de fora — para dar segurança de apagar os repositórios arquivados sem perder conteúdo.

## entende-leis (`leis.tecnocivismo.com.br`)

Era o site das leis e da Câmara: Hugo + `gen.py` lendo `db/legislacao_pinheiro.db` (SQLite) + JSONs em `data/` e `static/dados/`, PDFs no R2 e Pages Functions lendo o D1.

**Foi para o entende-pinheiro:** normas (`/normas/`, por ano e por tipo), proposições (`/proposicoes/`, por tipo e ano), sessões (`/sessoes/`), vereadores (`/vereadores/`), estatísticas (`/estatisticas/`), busca (`/busca/`), newsletter (`/newsletter/`), sobre (`/sobre/`), e as APIs `busca`, `resumo`, `estatisticas`, `proposicoes` (+ `filtros` e `[id]`), `votacoes` (+ `opcoes`), `autores/[slug]`, `newsletter`. O SQLite e o `gen.py` foram substituídos pelo D1 + scripts (`exportar_d1.py`, `gerar_paginas_d1.py`, `gerar_proposicoes.py`).

**Ficou de fora:**
- **Página `/votacoes/`**: as APIs existem, mas a página não foi recriada. As votações aparecem dentro de cada sessão. Pendência registrada.
- **Glossário** (`/api/glossario`, `_glossario.js`, `data/glossario.json`) e **Como ler uma lei** (`/como-ler/`): saíram por decisão do dono (explicação curta no topo de cada seção, em vez de página própria).
- **Página Fontes e dados**: não foi trazida como página; cada página cita a fonte oficial e o `/sobre/` explica o propósito.
- **Parciais `jsonld.html` e `share.html`**: o compartilhamento no WhatsApp foi mantido nas normas e sessões; o JSON-LD (schema.org) não foi trazido. Pendência registrada.
- **JSONs estáticos** (`static/dados/*.json`, `data/*.json` de normas/proposições/sessões/votações/autores): substituídos pelas APIs do D1.

## retrato-cidadao (`retrato-cidadao.tecnocivismo.com.br`)

Indicadores sociais e públicos de Pinheiro (IDHM, IDEB, saúde, renda) via proxy GET para a Plataforma Municipal.

**Foi para o entende-pinheiro:** `/indicadores/` (indicadores, saúde, educação, renda, 17 ODS, finanças e emendas) e `/api/indicadores`.

**Ficou de fora:** nada de conteúdo — o proxy antigo `/api/municipios/2108603` foi substituído por `/api/indicadores`.

## entende-contas (`contas.tecnocivismo.com.br`)

Receitas, despesas, indicadores fiscais e transferências de Pinheiro, além das páginas Orçamento 2027 e Quanto eu pago.

**Foi para o entende-pinheiro:** `/orcamento-2027/`, `/quanto-eu-pago/` (com `static/data/tributos/*.json`), a parte de finanças em `/indicadores/#financas` e a página `/contas/` como índice das ferramentas. O proxy `/api/[[path]]` foi substituído por `/api/indicadores`.

**Ficou de fora:** a página inicial antiga (receitas/despesas/transferências em cartões) não foi reproduzida à parte; os números fiscais estão em `/indicadores/` e os links oficiais em `/transparencia/`.

## mapa-cidadao (`mapa-cidadao.tecnocivismo.com.br`)

Mapa colaborativo de problemas urbanos (casos, fotos, ofícios, ações da prefeitura, opiniões), somente leitura, com página `/prefeitura/`.

**Foi para o entende-pinheiro:** as **31 ações e anúncios da Prefeitura** (`data/mapa_acoes.json`), hoje em `/prefeitos/acoes/` (somente leitura).

**Ficou de fora:** casos (`mapa_problemas`), ofícios, eventos, fotos (R2), opiniões, mapa e a página `/prefeitura/`. O formulário de relato que chegou a existir no entende-pinheiro foi removido em 01/01/2027, junto com a tabela `mapa_problemas` e o endpoint `/api/relato`. Se o dono quiser os casos antigos de volta, é preciso importar o acervo do mapa-cidadao para uma estrutura nova — decisão pendente.

## evangelismo e cosmogelho

Não fazem parte do entende-pinheiro: os dois foram arquivados e o conteúdo foi integrado ao site único de Teologia, `tecnocivismo/westminsteriano` (`westminsteriano.pages.dev/evangelismo/` e `/cosmogelho/`), conforme a decisão do dono de um só site de Teologia.

## Pendências

1. **Página `/votacoes/`** — recriar sobre `/api/votacoes` (filtros por resultado e vereador, voto nominal). O endpoint já existe.
2. **JSON-LD** — avaliar um parcial `jsonld.html` no tema novo (Lei, Vereador, Site).
3. **Casos do mapa-cidadao** — decidir se o acervo de casos/fotos/ofícios é importado ou fica só no arquivo do repositório antigo.
4. **Repositórios antigos** — com este documento, os arquivados (`entende-leis`, `entende-contas`, `mapa-cidadao`, `evangelismo`, `cosmogelho`) e o `retrato-cidadao` podem ser apagados sem perda do que está publicado.
5. **`mapa_problemas` no D1** — queda da tabela programada para depois do teto diário de leitura do D1 zerar (21:00 de 01/01/2027).
