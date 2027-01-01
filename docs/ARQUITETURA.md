# Arquitetura do Entende Pinheiro

Site estático em **Hugo** publicado no **Cloudflare Pages** (projeto `entende-pinheiro`, domínio `pinheiro.tecnocivismo.com.br`), com funções em `functions/api/` lendo o banco **D1 `pinheiro-dados`** (conta Cloudflare do tecnocivismo, id `d1e35748-2524-447e-9c0d-090209d44f7d`). Build do Pages: `hugo --gc --minify`, saída `public/`, binding `DB` → `pinheiro-dados`, segredo `RESEND_API_KEY` (newsletter). Não há servidor persistente.

## Pastas

| Caminho | Papel |
| --- | --- |
| `content/` | Páginas Markdown: normas, sessões, proposições, vereadores, Diário, Diário da Câmara, prefeitos, contas, contratos, obras, TCE, transparência, emendas, indicadores, estatísticas, busca, newsletter, sobre, ações da Prefeitura |
| `layouts/` | Templates Hugo (base, header, subnav, footer, parciais de cartão, páginas) |
| `static/` | CSS (`css/estilo.css`, `css/polimento.css`), JS, marca (`brand/`), fotos dos vereadores, `data/tributos/`, `_redirects` |
| `functions/api/` | Pages Functions (API JSON sobre o D1 e proxy da Plataforma Municipal) |
| `data/` | Dados editoriais/estáticos usados nos templates: `mapa_acoes.json` (31 ações da Prefeitura), `camara_estrutura.json` (mesa e comissões), `diario_camara.json`, `diario_norma.json`, `tce_precedentes.json`, `transparencia.json` |
| `scripts/` | Geradores Python que produzem `content/` a partir do D1 / PocketBase |
| `migrations/` | SQL das tabelas do D1 (`0001_diario.sql`, `0002_diario_camara.sql`; `0002_relato_problemas.sql` é só histórico, removido) |
| `docs/` | Esta documentação |
| `wrangler.toml` | Nome do projeto Pages e binding D1 |

## Tabelas do D1 `pinheiro-dados`

- **Leis e normas**: `normas`, `dispositivos`, `dispositivo_partes`, `relacoes`, `alteracoes`, `fontes`, `glossario` (a tabela pode existir; o glossário saiu do site).
- **Câmara**: `sessao`, `presenca`, `cargo_mesa`, `pauta_ocorrencia`, `votacao`, `voto`, `materia`, `materia_proposicao`, `materia_destinatario`, `destinatario`, `vereador`, `vereador_autor`, `vereador_partido`, `pessoas`, `mandatos`, `autor_mandato`, `autores`, `comissoes`, `comissao_membros`, `mesa_diretora`, `afastamentos`, `subtipos_ato`, `proposicao_autor`, `proposicoes`.
- **Diário Oficial (Executivo/Legislativo)**: `diario_edicao`, `diario_ato`, `diario_ato_norma`.
- **Diário da Câmara**: `diario_camara_edicao`.
- **Transparência**: `transparencia_contratos` (469 contratos do CSV oficial).
- **Emendas**: `emendas_parlamentares`.
- **Removida em 01/01/2027**: `mapa_problemas` (e índices) — o relato de problemas pelo site foi retirado. As ações da Prefeitura continuam em `data/mapa_acoes.json`.

## API (`functions/api/`)

| Rota | O que devolve |
| --- | --- |
| `/api/busca` | Busca em normas, dispositivos, sessões, proposições e Diário |
| `/api/resumo` | Contagens e listas recentes (home) |
| `/api/estatisticas` | Cruzamentos da Câmara (proposições, presença, votos, sessões) |
| `/api/indicadores` | Indicadores e finanças da Plataforma Municipal (IBGE 2108603), com `?parte=fiscal` e `?parte=emendas` |
| `/api/contratos` | Contratos de `transparencia_contratos`, filtros e totais |
| `/api/proposicoes`, `/api/proposicoes/filtros`, `/api/proposicoes/[id]` | Lista, filtros e ficha completa |
| `/api/votacoes`, `/api/votacoes/opcoes` | Votações e voto nominal |
| `/api/autores/[slug]` | Perfil de autor/vereador |
| `/api/newsletter` | Inscrição na lista "General" do Resend |

## Scripts

| Script | Função |
| --- | --- |
| `exportar_d1.py` | Exporta o D1 para `tmp/d1/*.json` (via API da Cloudflare com `CF_API_TOKEN`, ou baixa os JSON publicados em `pub-3eda2201bb394590866d3cf4542e982c.r2.dev/dados`) |
| `gerar_paginas_d1.py` | Gera `content/normas/*.md`, `content/sessoes/*.md`, `content/vereadores/*.md`, `content/diario/ed-*.md`, `content/normas-por-ano.md`, `content/normas-por-tipo.md` a partir de `tmp/d1` |
| `gerar_proposicoes.py` | Gera `content/proposicoes/**` (fichas e listas por tipo e ano) |
| `gerar_paginas_emendas.py` | Gera `content/emendas/_index.md` a partir de `tmp/d1/emendas.json` |
| `diario_para_d1.py`, `vincular_atos_normas.py` | Levam edições/atos do Diário (PocketBase) ao D1 e ligam atos a normas (`diario_ato_norma`) |
| `gerar_paginas_diario.py`, `agrupar_diario.py`, `diario_comum.py` | Páginas do Diário agrupadas por tipo de ato |
| `tests/newsletter.test.cjs` | Teste da função da newsletter (`node --test tests/newsletter.test.cjs`) |

Os PDFs continuam no Cloudflare R2 (`pub-3eda2201bb394590866d3cf4542e982c.r2.dev/documentos` e `/relatorios`); o D1 guarda só metadados e links.

## Rebuild e publicação

1. Atualizar os dados no D1 (coleta da Câmara, Diário, transparência, emendas).
2. Exportar e regerar as páginas:

```bash
export CF_API_TOKEN=...            # ou sem token: baixa a cópia publicada no R2
python3 scripts/exportar_d1.py --out tmp/d1
python3 scripts/gerar_paginas_d1.py --data tmp/d1 --repo .
python3 scripts/gerar_proposicoes.py --data tmp/d1 --repo .
python3 scripts/gerar_paginas_emendas.py --data tmp/d1 --repo .
```

3. Conferir o build local (Hugo) e o teste: `hugo --gc --minify` e `node --test tests/newsletter.test.cjs`.
4. Commit na branch `main`: o Cloudflare Pages builda e publica sozinho; as Functions vão junto.

## Redirecionamentos e rotas antigas

`static/_redirects` manda `/problemas/` e tudo em `/problemas/*` para `/prefeitos/acoes/` (301) desde 01/01/2027. A página `/prefeitos/acoes/` lê `data/mapa_acoes.json`; a página antiga `/problemas/relatar/` e o endpoint `/api/relato` não existem mais.

## Onde cada dado vive

- Normas, dispositivos, proposições, sessões, presenças, votações, vereadores, Diário, contratos, emendas e Diário da Câmara: **D1 `pinheiro-dados`** (fontes originais citadas em cada página).
- Ações e anúncios da Prefeitura: `data/mapa_acoes.json`.
- Estrutura da Câmara, precedentes do TCE e índice do Portal da Transparência: `data/*.json`.
- Tributos municipais (ISS e alvará): `static/data/tributos/*.json`.
- Regras do site (marca, aviso de não oficial): templates e `static/brand/`.
