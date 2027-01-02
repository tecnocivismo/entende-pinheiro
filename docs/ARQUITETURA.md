# Arquitetura do Entende Pinheiro

Site estático em **Hugo** publicado no **Cloudflare Pages** (projeto `entende-pinheiro`, domínio `pinheiro.tecnocivismo.com.br`), com funções em `functions/api/` lendo o banco **D1 `pinheiro-dados`** (conta Cloudflare do tecnocivismo, id `d1e35748-2524-447e-9c0d-090209d44f7d`). Build do Pages: `hugo --gc --minify`, saída `public/`, binding `DB` → `pinheiro-dados`, segredo `RESEND_API_KEY` (newsletter). Não há servidor persistente. O D1 é a fonte única dos dados do site: não há cópia nem dump deles no repositório.

## Pastas

| Caminho | Papel |
| --- | --- |
| `content/` | Páginas Markdown: normas, sessões, proposições, votações, vereadores, quem representa, Diário, Diário da Câmara, prefeitos, contas, contratos, obras, TCE, transparência, emendas, indicadores, estatísticas, busca, newsletter, sobre, ações da Prefeitura, secretarias, estrutura administrativa, canais da cidade e cards (`/cards/`) |
| `layouts/` | Templates Hugo (base, header, subnav, footer, parciais de cartão, páginas; `partials/jsonld.html` gera o JSON-LD schema.org de Site, Lei e Vereador) |
| `static/` | CSS (`css/estilo.css`, `css/polimento.css`, `css/secoes.css`, `css/newsletter.css`, `css/navegacao.css` — mapa do site, cartões de secretarias e canais, resumo do TCE; `css/cards.css` — página `/cards/`), JS (`js/cards.js` — gerador de cards no navegador), marca (`brand/`), fotos dos vereadores, `data/tributos/`, `data/quem-representa-*.json`, `_redirects` |
| `functions/api/` | Pages Functions (API JSON sobre o D1 e proxy da Plataforma Municipal) |
| `data/` | Dados editoriais/estáticos usados nos templates: `mapa_acoes.json` (31 ações da Prefeitura), `camara_estrutura.json` (mesa e comissões), `diario_camara.json`, `diario_norma.json`, `tce_precedentes.json`, `transparencia.json`, `secretarias.json` (27 titulares: contato, horário, endereço e o que a pasta faz), `canais.json` (rádios, TVs, blogs e canais oficiais), `vereadores.json`, `vereadores_resumo.json` e `vereadores_orgaos.json` (derivados dos vereadores: legislatura, situação de mandato, mesa, comissões e votos em projetos do Executivo, para `/vereadores/`), e `cards/*.json` (um JSON por card de compartilhamento, ver [CARDS.md](CARDS.md)) |
| `scripts/` | Geradores Python que produzem `content/` e `data/` a partir do D1 / PocketBase |
| `migrations/` | SQL das tabelas do D1 (`0001_diario.sql`, `0002_diario_camara.sql`, `0003_quem_representa_ma.sql`; `0002_relato_problemas.sql` é só histórico) |
| `tests/` | Teste da função da newsletter (`newsletter.test.cjs`) |
| `docs/` | Esta documentação |
| `wrangler.toml` | Nome do projeto Pages e binding D1 |

## Tabelas do D1 `pinheiro-dados`

- **Leis e normas**: `normas`, `dispositivos`, `dispositivo_partes`, `relacoes`, `alteracoes`, `fontes`, `glossario` (a tabela pode existir; o glossário saiu do site).
- **Câmara**: `sessao`, `presenca`, `cargo_mesa`, `pauta_ocorrencia`, `votacao`, `voto`, `materia`, `materia_proposicao`, `materia_destinatario`, `destinatario`, `vereador`, `vereador_autor`, `vereador_partido`, `pessoas`, `mandatos`, `autor_mandato`, `autores`, `comissoes`, `comissao_membros`, `mesa_diretora`, `afastamentos`, `subtipos_ato`, `proposicao_autor`, `proposicoes`, `proposicao_textos`.
- **Diário Oficial (Executivo/Legislativo)**: `diario_edicao`, `diario_ato`, `diario_ato_norma`.
- **Diário da Câmara**: `diario_camara_edicao`.
- **Transparência**: `transparencia_contratos` (469 contratos do CSV oficial), `transparencia_obras`, `transparencia_obras_paralisadas`, `tce_precedentes` (123), `orgao_dirigente` (27 — titulares do Executivo conforme o DO nº 0163, 18/11/2026).
- **Emendas**: `emendas_parlamentares`.
- **Eleições (criadas em 02/01/2027)**: `eleicao_candidato` (205 linhas: 8 prefeito + 197 vereador de 2024), `eleicao_totais` (2), `municipio_indicador` (IBGE), `saude_cnes` (20). Fonte em `docs/ELEICOES.md` e `docs/FONTES-EXTERNAS.md`.
- **Quem representa Pinheiro** (criadas e carregadas em 01/01/2027): `parlamentar_ma` (63), `parlamentar_eleicao_ma` (63), `parlamentar_bem_ma` (179), `emendas_parlamentares_ma` (2) — DDL em `migrations/0003_quem_representa_ma.sql`.
- **Removida em 01/01/2027**: `mapa_problemas` (e índices) — o relato de problemas pelo site foi retirado. As ações da Prefeitura continuam em `data/mapa_acoes.json`.
- **Interna**: `triagem` (10 linhas em 02/01/2027; pauta interna, nunca vai para API ou página).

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
| `/api/eleicoes` | Resultados de 2024 (TSE), partidos, Câmara atual x eleições (33 perfis, um por autor), 2026 em Pinheiro, emendas especiais, IBGE e CNES |

## Scripts

| Script | Função |
| --- | --- |
| `exportar_d1.py` | Exporta o D1 para `tmp/d1/*.json` (via API da Cloudflare com `CF_API_TOKEN`, ou baixa os JSON publicados em `pub-3eda2201bb394590866d3cf4542e982c.r2.dev/dados`) |
| `gerar_paginas_d1.py` | Gera `content/normas/*.md`, `content/sessoes/*.md`, `content/vereadores/*.md`, `content/diario/ed-*.md`, `content/normas-por-ano.md`, `content/normas-por-tipo.md` a partir de `tmp/d1` |
| `gerar_vereadores_extras.py` | Gera `data/vereadores.json`, `data/vereadores_resumo.json` e `data/vereadores_orgaos.json` (legislatura, situação de mandato, mesa, comissões e alinhamento com o Executivo) a partir de `tmp/d1/camara.json` |
| `coletar_eleicoes_tse.py` | Baixa os JSON oficiais do TSE (prefeito e vereador 2024) e gera SQL de upsert para `eleicao_candidato` e `eleicao_totais`; aceita `--entrada` e `--sqlite` |
| `gerar_proposicoes.py` | Gera `content/proposicoes/**` (fichas e listas por tipo e ano) |
| `gerar_paginas_emendas.py` | Gera `content/emendas/_index.md` a partir de `tmp/d1/emendas.json` |
| `quem_representa_para_d1.py` | Gera o SQL de carga das 4 tabelas de Quem representa a partir de `results/quem-representa-dados.json` (`results/quem-representa-d1-statements.json`) |
| `diario_para_d1.py`, `vincular_atos_normas.py` | Levam edições/atos do Diário (PocketBase) ao D1 e ligam atos a normas (`diario_ato_norma`) |
| `gerar_paginas_diario.py`, `agrupar_diario.py`, `diario_comum.py` | Páginas do Diário agrupadas por tipo de ato |
| `gerar_cards.py` | Gera os cards 9:16 e 16:9 de um JSON de `data/cards/` ou de uma pasta inteira; o mesmo desenho existe na página `/cards/` (regras em [CARDS.md](CARDS.md)) |
| `build.sh` | Exporta o D1, liga os atos às normas, gera as páginas e roda o Hugo num passo só |

Os PDFs continuam no Cloudflare R2 (`pub-3eda2201bb394590866d3cf4542e982c.r2.dev/documentos` e `/relatorios`); o D1 guarda só metadados e links.

## Como atualizar e publicar

1. **Dados no D1.** A **Coleta da Câmara** roda na quinta às 11:00 (horário de Fortaleza) e grava o que é novo (sessão, vídeo, transcrição, matéria, votação, voto, presença, Mesa, proposições, normas, dispositivos, atas), sobe PDFs e atas ao R2 e anota a triagem. A Câmara está em recesso até 02/02/2027. O Diário Oficial do Executivo (165 edições) e o Diário da Câmara (249 edições) foram coletados por script em 31/12/2026 e não têm automação própria: para o Executivo, `scripts/diario_para_d1.py` e `scripts/vincular_atos_normas.py` (comandos em [DIARIO.md](DIARIO.md)); o Diário da Câmara sai de `data/diario_camara.json`.
2. **Exportar e regerar as páginas** (na raiz do repositório):

```bash
export CF_API_TOKEN=...            # ou sem token: baixa a cópia publicada no R2
python3 scripts/exportar_d1.py --out tmp/d1
python3 scripts/gerar_paginas_d1.py --data tmp/d1 --repo .
python3 scripts/gerar_vereadores_extras.py --data tmp/d1 --repo .
python3 scripts/gerar_proposicoes.py --data tmp/d1 --repo .
python3 scripts/gerar_paginas_emendas.py --data tmp/d1 --repo .
```

`sh scripts/build.sh` faz tudo num passo só.
3. **Conferir o build local e o teste:** `hugo --gc --minify` e `node --test tests/newsletter.test.cjs`. Não há binário do Hugo no ambiente da Pally (conferido em 01/01/2027): o primeiro build de verdade de cada mudança é o do Cloudflare Pages depois do push.
4. **Publicar:** commit na branch `main`; o Cloudflare Pages builda e publica sozinho, junto com as funções de `functions/api/`. O build do Pages roda só `hugo --gc --minify` (não roda `scripts/build.sh`): os JSONs gerados em `data/` e `static/data/` (`vereadores*.json`, `diario_camara.json`, `quem-representa-*.json`) precisam estar commitados antes do push.
5. **Teto do D1:** 5 milhões de linhas lidas e 100 mil escritas por dia (zera à meia-noite UTC, 21:00 em Fortaleza). Estourado o teto, as leituras diretas do banco falham até zerar; nesse intervalo, não rodar o export nem consultar o D1.

## Redirecionamentos e rotas antigas

`static/_redirects` manda `/problemas/` e tudo em `/problemas/*` para `/prefeitos/acoes/` (301) desde 01/01/2027. A página `/prefeitos/acoes/` lê `data/mapa_acoes.json`; a página antiga `/problemas/relatar/` e o endpoint `/api/relato` não existem mais.


## Navegação e achabilidade (02/01/2027)

- Menu principal: Legislativo, Executivo, Leis, Diário Oficial, Contas, Quem representa, Eleições.
- Subnavegação do Executivo: Prefeitos, Secretarias e contato, Estrutura administrativa, Canais da cidade, Ações e anúncios — aparece em `/prefeitos/`, `/secretarias/`, `/estrutura-administrativa/` e `/canais-da-cidade/`.
- Home: seção "O que tem no site" com cartões em linguagem simples, agrupados em Prefeitura e cidade, Câmara Municipal, Leis e documentos, Dinheiro público, Representação e acompanhe.
- Rodapé: quatro colunas com Legislativo, Executivo, Contas e documentos, Leis e mais.
- Regra: toda página nova precisa entrar no menu ou na subnavegação da sua seção, na seção "O que tem no site" da home e no rodapé. Página nova não fica só no rodapé.

## Tema e marca

Tema claro em papel e verde pinheiro: fundo `#F7F4EC`, superfícies `#FFFFFF`, bordas `#E3DDCF`, texto `#1C1F1D`, secundário `#5C6660`, verde `#1E4D33`, link `#1F6B45`, terracota `#B5533C` (só em aviso/alerta). CSS em `static/css/estilo.css` e `polimento.css`; marca em `static/brand/` (escudo do brasão recortado da foto oficial, favicon e og-card claro 1200×630 com `og:image` no `baseof.html`).

## Regras visuais

- Listagens em cartões no padrão do site, não lista crua de links (vale para Contas públicas, Leis e Proposições).
- Número grande em destaque tem que caber no celular sem quebrar.
- Diário Oficial sem ícone repetido em cada cartão: só o número da edição em destaque.
- Filtro e estatística na mesma página, sem obrigar a abrir página atrás de página (tipo → ano → estatística).
- Páginas de dados do TCE e de cruzamentos (TRE, IBGE, CNES etc.): resumo em cartões no topo com números e links para as seções, cada bloco com o que é, período e fonte, e tabela com rolagem no celular; nunca jogar a tabela crua sem explicação.


## Página pública da sessão (03/01/2027)

A página de cada sessão (`content/sessoes/*.md`, gerada por `gerar_sessoes` em `scripts/gerar_paginas_d1.py`, layout `layouts/sessoes/single.html`, CSS `static/css/sessoes.css`) traz tudo em linguagem de cidadão: resumo, mesa diretora, presentes e ausentes, cada matéria da Ordem do Dia com tipo, autoria, ementa, fase, votação nominal agrupada (a favor, contra, abstenção), resultado, situação, o que passou a valer e próximo passo, indicações e pedidos, o que foi falado e fontes (vídeo oficial, transcrição, relatório da sessão e acervo). Não existe página privada por sessão: o detalhamento fica todo na página pública.

- Ausentes: o banco de comparação é quem teve presença em sessões a até 45 dias da data da sessão; quando dá mais de 8 nomes (sessões antigas/isoladas), a lista de ausentes é omitida.
- `data/sessoes_falado.json`: resumos editoriais em linguagem simples do que foi falado nas sessões com transcrição (81ª, 82ª e 83ª de 2026), chaveados pelo slug da sessão; a transcrição inteira continua no D1.
- `data/sessoes_normas.json`: ligação manual proposição → norma (`PRE-002/2026` → `res-007-2026`), usada quando o D1 ainda não tem o vínculo por `dispositivos.proposicao_id`.
- Página sem votação registrada mostra o que houver de mesa, presença, pauta e indicações; sem transcrição, a seção "O que foi falado" diz que a sessão ainda não tem transcrição no acervo.

## Onde cada dado vive

- Normas, dispositivos, proposições, sessões, presenças, votações, vereadores, Diário, contratos, emendas e Diário da Câmara: **D1 `pinheiro-dados`** (fontes originais citadas em cada página).
- Quem representa Pinheiro (63 parlamentares do MA, TSE 2026): `static/data/quem-representa-{sen,fed,est}.json` e fichas em `content/quem-representa/`; as 4 tabelas do D1 (`parlamentar_ma`, `parlamentar_eleicao_ma`, `parlamentar_bem_ma`, `emendas_parlamentares_ma`) estão carregadas desde 01/01/2027.
- Secretarias, estrutura administrativa e canais da cidade: `content/secretarias.md` + `data/secretarias.json` + `layouts/secretarias/single.html` + `layouts/partials/secretaria-card.html` (cartões por pessoa; foto em `static/img/secretarias/<slug>.jpg` só entra depois da aprovação do Sivaldo), `content/estrutura-administrativa.md`, `content/canais-da-cidade.md` + `data/canais.json` + `layouts/canais-da-cidade/single.html` (titulares do DO nº 0163 e contatos oficiais conferidos em 02/01/2027).
- Ações e anúncios da Prefeitura: `data/mapa_acoes.json`.
- Estrutura da Câmara, precedentes do TCE e índice do Portal da Transparência: `data/*.json`.
- Tributos municipais (ISS e alvará): `static/data/tributos/*.json`.
- Cards para redes: `data/cards/*.json`, `scripts/gerar_cards.py`, `content/cards/_index.md` + `layouts/cards/list.html`, `static/js/cards.js` e `static/css/cards.css`; o desenho é feito no navegador na página `/cards/` e pelo script, com as regras em [CARDS.md](CARDS.md).
- Regras do site (marca, aviso de não oficial): templates e `static/brand/`.

## Normas de contexto e relacoes externas (02/01/2027)

- `norma_contexto` (63 linhas federais/estaduais, com `url_oficial`) entra no export (`scripts/exportar_d1.py`, dentro de `normas.json`).
- `gerar_paginas_d1.py` resolve cada `relacoes.destino` no formato `EXTERNA:...` contra `norma_contexto` (por tipo + numero/ano; Constituicao Federal e Constituicao Estadual pelo nome) e publica o link do texto oficial; sem correspondencia, mostra o texto como veio.
- `situacao` de norma: valores usados `vigente`, `revogada`, `prazo_expirado`, `a_verificar` (rotulos em `SITUACAO_LABEL`).
