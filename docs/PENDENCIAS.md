# Pendências e estado do Entende Pinheiro

> Retrato do site e da base em 01/01/2027, para o projeto não depender da memória da Pally: o que já está publicado, o que está em andamento e o que falta, em ordem de utilidade.
> Os números de dados vêm do export do D1 de 31/12/2026 usado no build (`tmp/d1`), exceto quando indicado; em 01/01 o teto diário de leitura do D1 estourou às 02:26, então o banco não foi relido para escrever este documento.

- Site: <https://pinheiro.tecnocivismo.com.br>
- Repositório: `tecnocivismo/entende-pinheiro`, branch `main` (o Cloudflare Pages publica a cada push)
- Documentos irmãos: [ARQUITETURA.md](ARQUITETURA.md), [DIARIO.md](DIARIO.md), [MIGRACAO-SITES-ANTIGOS.md](MIGRACAO-SITES-ANTIGOS.md), [VIRADA-21H.md](VIRADA-21H.md)

## O que o site tem hoje

### Páginas e seções

| Seção | Caminho | O que mostra |
| --- | --- | --- |
| Início | `/` | contadores (normas, sessões, proposições, edições), blocos da Câmara, das leis e do Diário, busca |
| Câmara | `/camara/` | visão geral; subnavegação Sessões, Proposições, Vereadores, Estatísticas |
| Sessões | `/sessoes/` | 249 sessões (2023: 24, 2024: 61, 2025: 83, 2026: 81), com pauta, presença e votações |
| Proposições | `/proposicoes/` | 1.933 proposições em fichas e listas por tipo e ano (indicações 1.520, moções 141, projetos de lei legislativo 87, projetos de lei ordinária 64, projetos de decreto legislativo 55, requerimentos 52, projetos de resolução 9, emendas 4, prestação de contas 1) |
| Vereadores | `/vereadores/` | 33 perfis (mandato, presença, votos) |
| Estatísticas | `/estatisticas/` | cruzamentos da Câmara |
| Prefeitura | `/prefeitos/` | 3 prefeitos |
| Ações e anúncios da Prefeitura | `/prefeitos/acoes/` | 31 registros de `data/mapa_acoes.json`; `/problemas/*` redireciona para cá (301) |
| Leis | `/normas/` | 111 normas; subnavegação Todas, Por ano (`/normas/ano/`), Por tipo (`/normas/tipo/`), Buscar (`/busca/`) |
| Busca | `/busca/` | lê `/api/busca` |
| Diário Oficial | `/diario/` | 165 edições de 2026 (161 do Executivo e 4 do Legislativo), com 709 atos e o vínculo ato ↔ norma |
| Diário da Câmara | `/diario/camara/` | 249 edições de 02/01/2026 a 31/12/2026, lista por mês com o link do PDF oficial (`data/diario_camara.json`) |
| Contas | `/contas/` | índice das ferramentas de dinheiro público |
| Orçamento 2027 | `/orcamento-2027/` | orçamento e LDO |
| Quanto eu pago | `/quanto-eu-pago/` | ISS e alvará (`static/data/tributos/*.json`) |
| Indicadores | `/indicadores/` | indicadores sociais, saúde, educação, renda, ODS e finanças |
| Emendas | `/emendas/` | 4 emendas de 2026 para Pinheiro (3 federais, 1 estadual): R$ 5.977.500,00 previstos e R$ 3.216.157,36 repassados |
| Contratos | `/contratos/` | 469 contratos de `transparencia_contratos` |
| Obras | `/obras/` | obras da Prefeitura |
| TCE | `/tce/` | 123 precedentes do TCE (`data/tce_precedentes.json`) |
| Transparência | `/transparencia/` | índice do Portal da Transparência (`data/transparencia.json`) |
| Site da Fazenda | `/fazenda/` | guia do portal da Fazenda |
| Newsletter | `/newsletter/` | inscrição na lista General do Resend |
| Sobre | `/sobre/` | propósito e aviso de site não oficial |

Tema claro em papel e verde pinheiro; marca em `static/brand/` (escudo, favicon, og-card 1200×630 com `og:image` já no `baseof.html`). O relato de problemas foi retirado em 01/01/2027: não há página, formulário nem endpoint.

### APIs (`functions/api/`)

| Rota | O que devolve |
| --- | --- |
| `/api/busca` | busca em normas, dispositivos, sessões, proposições e Diário |
| `/api/resumo` | contagens e listas recentes (home) |
| `/api/estatisticas` | cruzamentos da Câmara (proposições, presença, votos, sessões) |
| `/api/indicadores` | indicadores e finanças da Plataforma Municipal (IBGE 2108603), com `?parte=fiscal` e `?parte=emendas` |
| `/api/contratos` | contratos de `transparencia_contratos`, filtros e totais |
| `/api/proposicoes`, `/api/proposicoes/filtros`, `/api/proposicoes/[id]` | lista, filtros e ficha completa |
| `/api/votacoes`, `/api/votacoes/opcoes` | votações e voto nominal |
| `/api/autores/[slug]` | perfil de autor ou vereador |
| `/api/newsletter` | inscrição na lista General do Resend |

### Tabelas do D1 `pinheiro-dados`

Contagens do export de 31/12/2026.

- Leis e normas: `normas` (111), `dispositivos` (1.503), `dispositivo_partes` (4.956), `relacoes` (14), `alteracoes` (16), `fontes` (49), `glossario` (12; fora do site por decisão do dono).
- Câmara: `sessao` (249), `presenca` (3.247), `cargo_mesa` (995), `pauta_ocorrencia` (2.288), `votacao` (431), `voto` (5.648), `materia` (1.847), `materia_proposicao` (1.841), `materia_destinatario` (987), `destinatario` (52), `vereador` (33), `vereador_autor` (33), `vereador_partido` (17), `pessoas` (32), `mandatos` (46), `autor_mandato` (47), `autores` (34), `comissoes` (5), `comissao_membros` (15), `mesa_diretora` (12), `afastamentos` (7), `subtipos_ato` (12), `proposicao_autor` (2.348), `proposicoes` (1.933), `proposicao_textos` (1.423).
- Diário Oficial: `diario_edicao` (165), `diario_ato` (709), `diario_ato_norma` (121 vínculos).
- Diário da Câmara: `diario_camara_edicao` (249).
- Transparência, emendas e documentos: `transparencia_contratos` (469), `emendas_parlamentares`, `obras`, `documentos_origem`, `documentos_pendentes` (252), `arquivo_origem` (249), `sessao_video` (165), `sessao_transcricao` (3: as sessões 81ª, 82ª e 83ª), `triagem`.
- Removida em 01/01/2027: `mapa_problemas` (o DROP está marcado para depois das 21:00 de 01/01; ver "Em aberto").

Os PDFs ficam no Cloudflare R2; o D1 guarda metadados e links. As migrations estão em [`migrations/`](../migrations): `0001_diario.sql`, `0002_diario_camara.sql`; `0002_relato_problemas.sql` é só histórico.

### Automação de coleta

- **Coleta da Câmara** (quinta, 11:00, horário de Fortaleza): lê as páginas oficiais da Câmara e os vídeos do canal, grava no D1 o que é novo (sessão, vídeo, transcrição, matéria, votação, voto, presença, Mesa, proposições, normas, dispositivos, atas), sobe PDFs e atas para o R2 e anota a triagem de conteúdo. A Câmara está em recesso até 02/02/2027.
- O Diário Oficial do Executivo (165 edições) e o Diário da Câmara (249 edições) foram coletados por script em 31/12/2026 e não têm automação própria.

### Scripts geradores (`scripts/`)

| Script | Função |
| --- | --- |
| `exportar_d1.py` | exporta o D1 para `tmp/d1/*.json` (token da Cloudflare ou cópia publicada no R2) |
| `gerar_paginas_d1.py` | gera `content/normas/*.md`, `content/sessoes/*.md`, `content/vereadores/*.md`, `content/diario/ed-*.md`, `content/normas-por-ano.md`, `content/normas-por-tipo.md` |
| `gerar_proposicoes.py` | gera `content/proposicoes/**` (fichas e listas por tipo e ano) |
| `gerar_paginas_emendas.py` | gera `content/emendas/_index.md` a partir de `tmp/d1/emendas.json` |
| `diario_para_d1.py` | leva edições e atos do Diário (PocketBase) ao D1, em SQL por lotes |
| `vincular_atos_normas.py` | liga atos do Diário às normas de mesmo tipo, número e ano (`diario_ato_norma`) |
| `gerar_paginas_diario.py`, `agrupar_diario.py`, `diario_comum.py` | páginas do Diário agrupadas por tipo de ato |
| `build.sh` | exporta o D1, liga os atos às normas, gera as páginas e roda o Hugo num passo só |

O Diário da Câmara não tem gerador: `data/diario_camara.json` (as 249 edições) é carregado à mão. O teste da newsletter é `tests/newsletter.test.cjs`.

## Em aberto agora (01/01/2027, manhã)

- **Página `/votacoes/`** em criação: lista de votações por sessão e matéria, com resultado e o voto de cada vereador. As APIs `/api/votacoes` e `/api/votacoes/opcoes` já existem e as votações já aparecem dentro das sessões; falta a página própria (ver [MIGRACAO-SITES-ANTIGOS.md](MIGRACAO-SITES-ANTIGOS.md), pendência 1).
- **DROP da tabela `mapa_problemas`** no D1: marcado para depois das 21:00 de 01/01, quando zera o teto diário de leitura do D1 (estourou às 02:26). Até lá, as leituras diretas do banco falham.
- **Conferência do build**: depois do push, ver no Cloudflare Pages se o build passou, rodar `node --test tests/newsletter.test.cjs` e abrir a home, uma norma, uma sessão e uma edição do Diário.
- **Revisão de layout e UX** pedida em 01/01 (mais dinâmico, cartões, minimalista sem perder a seriedade) e conferência da documentação contra os repositórios antigos: em andamento.

## O que adicionar depois, em ordem de utilidade

1. **Textos integrais que faltam.** No export de 31/12, 71 das 111 normas estão sem texto integral (46 portarias, 23 leis ordinárias, 1 resolução, 1 decreto legislativo; 70 estão sem texto e sem dispositivos) e 510 das 1.933 proposições estão sem texto e sem PDF. O apontamento de 01/01 trazia 89 normas e 673 proposições; o export de 31/12 usado no build dá 71 e 510, e a diferença precisa ser conferida no D1 depois das 21:00. Fontes: `normas` (`texto_integral`, `texto_disponivel`), `proposicoes`, `proposicao_textos`, `documentos_pendentes`. Três normas estão em `documentos_pendentes`: Lei 2.467/2008 (Plano Diretor, transcrição oculta pendente de revisão), PPA 2.981/2025 (só no PDF) e Lei 3.001/2026 (OCR pendente de revisão).
2. **Sessões que faltam no D1.** As ordinárias 77ª a 80ª de 2026, a 3ª sessão extraordinária de 2026 e a sessão de 29/12 que aprovou o Código Tributário (PL 020/2026) e o abono da educação (PL 023/2026), nenhuma delas no D1, com as pautas e as votações de dezembro. No export de 31/12, 2026 tem 81 sessões: 5 estão sem pauta (1ª Extraordinária de 24/04, 35ª Ordinária de 17/06, 62ª Extraordinária de 01/10, 1ª Solene de 07/10 e 70ª Ordinária de 04/11) e 26 estão sem votação registrada. Fontes: `sessao`, `pauta_ocorrencia`, `votacao`, `presenca`.
3. **Lacunas do Diário Oficial e do Diário da Câmara.** Edital 04/2026 (a leitura para na cláusula 24.4), ata 036/2026 (0101), corpo da Lei 2.995/2026 e PPA 2.981/2025. Faltam também as edições do Executivo de dezembro: o acervo para na edição 0163, de 18/11/2026. Os 249 relatórios de sessão estão em `documentos_pendentes` com o motivo `relatorio_sem_transcricao` (24 de 2023, 61 de 2024, 83 de 2025, 81 de 2026); transcrição automática só há para as sessões 81ª, 82ª e 83ª. Fontes: `diario_edicao`, `diario_ato`, `diario_camara_edicao`, `documentos_pendentes`, `sessao_transcricao`.
4. **Página "Quem representa Pinheiro".** Deputados federais e senadores do Maranhão e deputados estaduais, cruzados com as emendas destinadas a Pinheiro (tabela `emendas_parlamentares`, hoje 4 emendas de 2026) e com dados do TSE (candidaturas, votos em Pinheiro, bens). Fontes: API de Dados Abertos da Câmara, API do Senado, AL-MA e TSE. A pesquisa de fontes está em `results/legislativo-ma-fontes.md`.
5. **Normas executivas (decretos e portarias da Prefeitura).** Os atos do Diário têm 18 decretos e 72 portarias do Executivo, mas o acervo de `normas` é da Câmara e nenhum deles tem par lá (ver [DIARIO.md](DIARIO.md)). Criar as normas executivas e ligá-las aos atos.
6. **Leis federais e estaduais de contexto para o acervo.** Trazer as normas federais e estaduais que as leis municipais citam ou que regulamentam o município (por exemplo, a Lei Federal 14.133/2021 e a Lei 507/78, já citadas nos atos do Diário) e ligá-las aos atos e normas que as citam.
7. **JSON-LD (schema.org).** O parcial `jsonld.html` do entende-leis não foi trazido; avaliar um parcial no tema novo para Lei, Vereador e Site.
8. **TCE-MA.** Pesquisa sobre contas e licitações de Pinheiro em andamento até 15/01/2027; `data/tce_precedentes.json` tem 123 precedentes.
9. **MCP público em mcp.tecnocivismo.com.br.** Planejar depois de 09/01/2027.
10. **NotebookLM com o acervo de Pinheiro** (leis, sessões, Diário): depois de 15/01/2027.
11. **Decisão do dono: casos do mapa-cidadao.** Casos, ofícios, fotos e opiniões ficaram no repositório antigo; hoje só as 31 ações estão em `data/mapa_acoes.json`. Decidir se o acervo antigo é importado para uma estrutura nova.

## Como atualizar

1. **Dados:** a coleta da Câmara roda na quinta às 11:00 e grava no D1. Para o Diário Oficial, `scripts/diario_para_d1.py` e `scripts/vincular_atos_normas.py` (comandos em [DIARIO.md](DIARIO.md)); para o Diário da Câmara, montar o `data/diario_camara.json` e a página continua lendo dele.
2. **Regerar as páginas** (na raiz do repositório):

```bash
python3 scripts/exportar_d1.py --out tmp/d1
python3 scripts/gerar_paginas_d1.py --data tmp/d1 --repo .
python3 scripts/gerar_proposicoes.py --data tmp/d1 --repo .
python3 scripts/gerar_paginas_emendas.py --data tmp/d1 --repo .
```

`sh scripts/build.sh` faz o export, o vínculo de atos às normas, a geração das páginas e o Hugo num passo só. Para o export com token: `CF_API_TOKEN`; sem token, o script baixa a cópia publicada no R2.
3. **Testar:** `hugo --gc --minify` e `node --test tests/newsletter.test.cjs`.
4. **Publicar:** commit na branch `main`; o Cloudflare Pages (projeto `entende-pinheiro`, domínio `pinheiro.tecnocivismo.com.br`, binding `DB` para o D1 `pinheiro-dados`) builda e publica sozinho, junto com as funções de `functions/api/`.
5. **Teto do D1:** quando o teto diário de leitura estourar, as leituras diretas do banco falham até zerar, por volta das 21:00 (horário de Fortaleza). Nesse intervalo, não rodar o export nem consultas ao D1; esperar zerar.
6. **Hugo:** não há binário do Hugo no ambiente onde a Pally trabalha (conferido em 01/01/2027); o primeiro build de verdade de cada mudança é o do Cloudflare Pages depois do push.
