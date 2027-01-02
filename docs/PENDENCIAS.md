# Pendências e estado do Entende Pinheiro

> Retrato do site e do acervo em 02/01/2027, para o projeto não depender da memória da Pally: o que está publicado, o que foi fechado e o que falta, em ordem de utilidade.
> Site: <https://pinheiro.tecnocivismo.com.br> · Repositório: `tecnocivismo/entende-pinheiro`, branch `main` (o Cloudflare Pages publica a cada push). Arquitetura, tabelas, APIs, scripts e como atualizar: [ARQUITETURA.md](ARQUITETURA.md).

## O que o site tem hoje

| Seção | Caminho | O que mostra |
| --- | --- | --- |
| Início | `/` | banners das seis seções, seção "O que tem no site" com cartões por grupo, contadores e busca |
| Legislativo | `/camara/` | visão geral; subnavegação Sessões, Proposições, Vereadores, Votações, Estatísticas |
| Sessões | `/sessoes/` | 254 sessões (2023: 24, 2024: 61, 2025: 83, 2026: 86 — 82 ordinárias, 3 extraordinárias e 1 solene), com pauta, presença e votações |
| Proposições | `/proposicoes/` | 1.975 proposições em página única com filtros na hora, cartões de tipo e estatísticas; as antigas páginas por tipo/ano redirecionam para a lista filtrada |
| Votações | `/votacoes/` | 437 votações nominais por sessão e matéria, resultado e voto de cada vereador (lê `/api/votacoes`) |
| Vereadores | `/vereadores/` | 33 perfis com filtro por legislatura, partido, situação de mandato e busca; dados derivados em `data/vereadores.json`; ficha com Mesa Diretora e comissões (`data/vereadores_orgaos.json`) |
| Estatísticas | `/estatisticas/` | cruzamentos da Câmara (contados na hora sobre o acervo) |
| Quem representa | `/quem-representa/` | 63 parlamentares do Maranhão (3 senadores, 18 federais, 42 estaduais) em fichas com bens, votos em Pinheiro, emendas e leis de contexto; dados em `static/data/quem-representa-{sen,fed,est}.json` e nas 4 tabelas do D1 (carregadas em 01/01/2027) |
| Executivo | `/prefeitos/` | 3 prefeitos |
| Ações e anúncios da Prefeitura | `/prefeitos/acoes/` | 31 registros de `data/mapa_acoes.json` |
| Secretarias e contato | `/secretarias/` | 22 secretarias e 5 órgãos do Executivo (Prefeitura com prefeito e vice, Gabinete, Procuradoria, Ouvidoria e Controladoria-Geral, esta listada no site da Prefeitura) em cartões por pessoa (nome, pasta, o que a pasta faz, contato, horário e endereço; titulares do Diário nº 0163, 18/11/2026), mais os canais oficiais, Ouvidoria, e-SIC e Fazenda com o passo a passo de cada pedido. Fotos ainda não publicadas (regra: só depois do sim do Sivaldo) |
| Estrutura administrativa | `/estrutura-administrativa/` | organograma, hierarquia e a quem recorrer (secretaria → Ouvidoria → Gabinete → Procuradoria/CGM; fora: Câmara, TCE, MP, Justiça) |
| Canais da cidade | `/canais-da-cidade/` | cartões agrupados por rádio, TV, blogs e canais oficiais, com nome, tipo, frequência/canal, o que oferece e link (`data/canais.json`) |
| Leis | `/normas/` | 200 normas em cartões com filtros na hora, busca no texto em `/busca/` e páginas com texto integral e PDF oficial quando há |
| Diário Oficial | `/diario/` | 165 edições de 2026 (161 do Executivo e 4 do Legislativo), com 709 atos e o vínculo ato ↔ norma (214) |
| Diário da Câmara | `/diario/camara/` | 249 edições de 2026, lista por mês com o link do PDF oficial (`data/diario_camara.json`) |
| Contas | `/contas/` | cartões por assunto (Orçamento, Gastos e tributos, Contratos e obras, Repasses, Controle e transparência) |
| Orçamento 2027 | `/orcamento-2027/` | orçamento e LDO |
| Quanto eu pago | `/quanto-eu-pago/` | ISS e alvará (`static/data/tributos/*.json`) |
| Indicadores | `/indicadores/` | 214 indicadores sociais, saúde, educação, renda, ODS e finanças |
| Emendas | `/emendas/` | emendas de 2026 para Pinheiro: R$ 5.977.500,00 previstos e R$ 3.216.157,36 repassados |
| Contratos | `/contratos/` | 469 contratos (R$ 648.139.729,39) |
| Obras | `/obras/` | 5 obras e 3 declarações de obras paralisadas |
| TCE | `/tce/` | 123 precedentes do TCE (`data/tce_precedentes.json`) |
| Transparência | `/transparencia/` | índice do Portal da Transparência em cartões por link |
| Newsletter | `/newsletter/` | assinatura na lista General do Resend (formulário novo em 02/01/2027; inscrição lê `/api/newsletter`) |
| Cards para redes | `/cards/` | gerador de cards 9:16 (Story/Status) e 16:9 (X) no navegador: prévia, download do PNG e exemplos em `data/cards/`; script em `scripts/gerar_cards.py` (02/01/2027) |
| MCP público | `mcp.tecnocivismo.com.br` | servidor MCP somente leitura do acervo (18 ferramentas curadas: normas, Câmara, Diário, eleições, indicadores, contratos, emendas, julgamentos do TCE, secretarias/órgãos do Executivo e citações por órgão), sem SQL livre e sem dados pessoais |
| Sobre | `/sobre/` | propósito e aviso de site não oficial |

O relato de problemas foi retirado em 01/01/2027: não há página, formulário nem endpoint. As 8 tabelas vazias que restavam (mapa_comentarios, mapa_correcoes, mapa_oficios, mapa_eventos, mapa_fotos, mapa_opinioes, mapa_problema_materia, mapa_planilha_publicacoes) foram confirmadas em 0 linhas e apagadas em 02/01/2027; fica só `mapa_acoes` (31).

## Estado da Câmara (02/01/2027)

- Recesso até 02/02/2027; a Coleta da Câmara (quinta, 11:00, Fortaleza) grava no D1 o que é novo. O resumo de sexta e o artigo quinzenal estão pausados (voltam em 02/02 e 04/01).
- PL 019/2026 (taxa REURB-E): aprovado em 22/12, aguardando sanção. PL 020/2026 (Código Tributário) e PL 023/2026 (abono da educação): aprovados em 29/12. Suspensão da Lei 2.960/2025: cautelar do TJMA na ADI 0805906-74.2026.8.10.0000.
- Sessões de dezembro carregadas em 02/01/2027 pelos relatórios oficiais do site da Câmara (lidos por navegador em `/atividade-legislativa/sessoes-plenarias/relatorio/<n>`): 77ª (01/12, relatório 296), 78ª (02/12, 297), 79ª (08/12, 298) e 80ª (09/12, 299), com presença, mesa, pauta e as votações nominais que os relatórios trazem (PLL 018/2026 em 2ª fase, Moção 066, Moção 067, Projeto de Resolução 002/2026 em 1ª fase). Também entraram as matérias de dezembro que faltavam: indicações 618–644 (não existe a 632 no relatório 298), PLL 020–025, PDL 019–025, moções 064–067 e 068–071 já no acervo.
- **Bloqueio de fonte:** no R2, `relatorios/relatorio_296.pdf` a `relatorio_300.pdf` são o mesmo modelo em branco (1 página) e `relatorio_301.pdf`, `302.pdf` e `303.pdf` **não existem no bucket**, embora `arquivo_origem` e as sessões 248–250 apontem para eles. As sessões de dezembro foram lidas da página do relatório no site (por navegador); os PDFs oficiais desses relatórios precisam ser baixados/guardados no R2 quando o site permitir de novo.
- A sessão de 01/10/2026 (2ª extraordinária) está registrada com o número 62 no campo `numero` por causa do número de série do relatório; conferir na fonte quando a Câmara voltar.

## Números do acervo (D1, conferidos em 02/01/2027)

- **Leis e normas**: `normas` (200), `dispositivos` (1.503), `dispositivo_partes` (4.956), `relacoes` (14), `alteracoes` (16), `fontes` (49). 70 normas sem `texto_integral` (46 portarias, 22 leis ordinárias, 1 resolução, 1 decreto legislativo).
- **Câmara**: `sessao` (254), `presenca` (3.313), `cargo_mesa` (999), `pauta_ocorrencia` (2.337), `votacao` (437), `voto` (5.723), `materia` (1.889), `materia_proposicao` (1.883), `materia_destinatario` (987), `destinatario` (52), `vereador` (33), `vereador_autor` (33), `vereador_partido` (17), `pessoas` (32), `mandatos` (46), `autor_mandato` (47), `autores` (34), `comissoes` (5), `comissao_membros` (15), `mesa_diretora` (22), `afastamentos` (7), `subtipos_ato` (12), `proposicao_autor` (2.352), `proposicoes` (1.975), `proposicao_textos` (1.424).
- **Executivo (02/01/2027)**: `orgao` (27: 22 secretarias e 5 órgãos), `orgao_titular` (28), `orgao_termo` (184), `orgao_vinculo` (615 vínculos: 372 proposições e 243 normas citam secretarias/órgãos, 388 alvos distintos), `orgao_divergencia` (24).
- **Diário Oficial**: `diario_edicao` (165), `diario_ato` (709), `diario_ato_norma` (214). **Diário da Câmara**: `diario_camara_edicao` (249).
- **Transparência, emendas e documentos**: `transparencia_contratos` (469), `transparencia_obras` (5), `transparencia_obras_paralisadas` (3), `tce_precedentes` (123), `orgao_dirigente` (27), `emendas_parlamentares` (4), `documentos_origem` (4), `documentos_pendentes` (251), `arquivo_origem` (250; 304–307 são os relatórios 296–299 lidos em 02/01/2027), `sessao_video` (165), `sessao_transcricao` (3), `triagem` (10).
- **Quem representa (carregado em 01/01/2027)**: `parlamentar_ma` (63), `parlamentar_eleicao_ma` (63), `parlamentar_bem_ma` (**179**), `emendas_parlamentares_ma` (2). Os JSON do repositório (`static/data/quem-representa-*.json`) somam 179 bens declarados; o 278 que aparecia como esperado em 01/01 era contagem de outra fonte (inclui candidaturas que não viraram ficha) — o que está no repositório e no banco são os mesmos 179.
- **LDO 2027 (texto e tabelas do OCR)**: `ldo_2027_*` (programas 49, ações 421, artigos 50, detalhes 49).
- **Texto do PLO-004/2026** (Código de Posturas novo, aprovado): 128.499 caracteres em `proposicao_textos` (proposicao_id 2250, origem `pdf_oficial`), extraído do PDF oficial do R2 em 02/01/2027, em 4 partes.

## O que foi fechado em 01–02/01/2027

- Secretarias e órgãos do Executivo no D1 (02/01/2027): tabelas `orgao`, `orgao_titular`, `orgao_termo`, `orgao_vinculo` e `orgao_divergencia`, carregadas de `data/secretarias.json` e conferidas com o Diário Oficial nº 0163 (titulares: 22 secretarias, prefeito/vice e 4 órgãos) e o site da Prefeitura. Cruzamento conservador com proposições e normas (nome da secretaria, sigla confirmada, cargo+área): 615 vínculos com trecho de evidência; 9 citações a secretarias estaduais excluídas; divergências registradas (titular da Pesca no site x DO, CGM fora do DO, variantes do campo órgão do Diário).
- DROP das 8 tabelas vazias do antigo relato de problemas.
- As 4 tabelas de Quem representa: carregadas e conferidas (63/63/179/2).
- 89 normas executivas (decretos e portarias do Diário) criadas em `normas` e ligadas aos atos.
- PPA 2.981/2025 e sessão de 29/12/2026 (3ª extraordinária) gravados.
- Acentos quebrados por dupla codificação em 7 atos do Diário Oficial (ids 391, 406, 408, 412, 413, 434, 435; edições 91, 94 e 100) corrigidos.
- Sessões 77ª–80ª de 2026 e matérias de dezembro (ver acima).
- Texto integral do PLO-004/2026 no D1.
- Newsletter: a função `/api/newsletter` devolvia 502 porque a chave do Resend configurada no Pages não conseguia criar contato na lista; em 02/01/2027 a chave `RESEND_API_KEY` do Pages foi trocada por uma chave com acesso total (chave "entende-pinheiro newsletter (site)" no Resend). A página `/newsletter/` ganhou layout novo no tema do site e o formulário foi reescrito. O envio de erros agora traz `code` no JSON para diagnóstico.
- JSON-LD (schema.org) no `<head>`: WebSite na home, Legislation nas páginas de norma, Person nas de vereador (`layouts/partials/jsonld.html`).
- `/eleicoes/`: a tabela "Câmara atual x eleições" passou a partir de `autores` (um perfil por autor), fechando a duplicação de Zé Filho ("José Maria Naziazeno" e "José Maria Naziazeno Filho") e recuperando o perfil que faltava (Edmilson Silva) — 33 perfis.
- Página do vereador: seção "Mesa diretora e comissões" com os anos de Mesa e as comissões (cargo e comissão), gerados por `gerar_vereadores_extras.py` a partir de `mesa_diretora`, `comissoes` e `comissao_membros` (elo por `nome_chave`) e gravados em `data/vereadores_orgaos.json`. Redes sociais de vereador não existem no D1 nem no PocketBase (conferido em 02/01/2027).
- Script `scripts/coletar_eleicoes_tse.py` criado (coletor reproduzível TSE 2024 → SQL de upsert).
- Páginas novas: `/secretarias/`, `/estrutura-administrativa/`, `/canais-da-cidade/` (a relação dos titulares do Executivo está na base de `/secretarias/`).
- Cards para redes (02/01/2027): página `/cards/` com gerador no navegador (prévia, download em 9:16 e 16:9, copiar JSON), `scripts/gerar_cards.py` no repositório, dois cards de exemplo em `data/cards/` e regras em `docs/CARDS.md`.
- Triagem interna (`triagem`): 6 linhas novas (ids 5–10) com normas antigas/caducas — Plano Diretor (Lei 2.467/2008, revisão decenal vencida; Sivaldo informou PL em andamento, não localizado no acervo), Código de Posturas (Lei 507/1978; PLO-004/2026 aprovado), Código Tributário (Lei 989/1993 alterada pela 1.286/2003; PLO-020/2026 aprovado), Código de Obras (1988, sem PL localizado), Estatuto do Servidor (Lei 2.580/2011, sem PL localizado) e Requerimento 009/2025. Nunca vão para página/API pública.
- Navegação e achabilidade (02/01/2027): menu Executivo ganhou subnavegação com Secretarias, Estrutura administrativa e Canais da cidade; home ganhou a seção "O que tem no site" com cartões por grupo; rodapé reorganizado em quatro colunas; `/secretarias/` e `/canais-da-cidade/` refeitas em cartões; regra visual para páginas de TCE e de cruzamentos (TRE, IBGE, CNES etc.) registrada em ARQUITETURA. Página nova segue a regra de entrar no menu/subnavegação, na home e no rodapé.
- Linguagem interna tirada do texto visível de Estatísticas, Votações, Emendas e páginas dos prefeitos (sem "D1", "pinheiro-dados", "Cloudflare"). Conferida de novo em 02/01/2027: nenhuma ocorrência visível; a página 404 está limpa (busca e links de volta).
- MCP público (02/01/2027): Worker `mcp-tecnocivismo` publicado e no ar em <https://mcp.tecnocivismo.com.br/mcp> (rota de Worker + DNS `AAAA mcp 100::` proxied; a API de custom domains recusou o método, código 10405). 18 ferramentas curadas somente leitura (16 + `secretarias` e `citacoes_orgao`), sem SQL livre e sem dados pessoais; rate limit no Worker (60/min e 10.000/dia por IP) e regra de zona (10 req/10 s, bloqueio de 10 s); `/health?full=1` com 18/18 ferramentas OK, servidor 1.1.0. Código em `workers/mcp-tecnocivismo/`, contrato em `docs/mcp/tools.json`, guia em `docs/mcp/README.md`.

## Lacunas da auditoria (cópia local do D1, 02/01/2027)

- `proposicoes` sem texto e sem PDF: **551 de 1.975** (eram 511 antes das 40 novas de dezembro; só o PLO-004 tinha PDF para extrair). Sem fonte no site/repositório.
- `normas` sem `texto_integral`: 70 de 200 (as 46 portarias e 22 leis ordinárias sem PDF legível).
- `sessao` sem pauta: 22; sem registro de presença: 5; `votacao` sem voto nominal (votação em bloco): 3.
- `proposicao_autor` vazio em 75 proposições; `vereador_partido` sem histórico em 20 dos 33 vereadores; 1 proposição sem ementa.
- `documentos_pendentes`: 249 relatórios de sessão sem transcrição (há transcrição para 3 sessões: 81ª, 82ª e 83ª), 1 transcrição oculta (Lei 2.467/2008) e 1 OCR pendente (Lei 3.001/2026).
- Diário Oficial do Executivo para na edição 0163 (18/11/2026): faltam as edições de dezembro e as lacunas já conhecidas (edital 04/2026 truncado em 24.4, ata 036/2026/0101, corpo da Lei 2.995/2026).

## Fila por prioridade

1. **Diário Oficial**: edições do Executivo depois da 0163 e as lacunas (edital 04/2026, ata 036/2026/0101, corpo da Lei 2.995/2026). Fonte: portal da Prefeitura e R2.
2. **Leis federais e estaduais de contexto** citadas pelas leis municipais (Lei 14.133/2021, Lei 507/78 etc.), ligadas em `relacoes`.
3. **Sessões sem pauta/presença** (22 e 5) e as 551 proposições sem texto: só quando houver fonte (PDF ou relatório).
4. **PDFs dos relatórios 296–303 no R2** (hoje em branco ou ausentes), quando o site da Câmara voltar a aceitar leitura direta.
5. **Template do e-mail** da newsletter no Resend (feito em 02/01/2027, ver abaixo) e retomar os envios pausados usando o template.
6. **TCE-MA** (pesquisa até 15/01/2027) e **NotebookLM** com o acervo (depois de 15/01/2027). O **MCP público** ficou pronto e no ar em 02/01/2027 (ver seção própria).
7. **Decisão do dono**: apagar de fato os repositórios antigos (o token do GitHub não tem `delete_repo`).

## Newsletter (estado em 02/01/2027)

- Lista: segmento "General" no Resend (id 747b5883-0023-471e-83c1-ddd20d4a4a3d); domínio `newsletter.tecnocivismo.com.br` verificado; remetente "Entende Pinheiro <newsletter@newsletter.tecnocivismo.com.br>".
- Página: `content/newsletter.md` + `layouts/_default/newsletter.html` + `static/css/newsletter.css` (seção em terracota #B5533C; tema claro do site).
- Função: `functions/api/newsletter.js` (POST JSON `{email, website}`; cria contato no Resend com `segments:[{id}]`; 409/422 de contato existente conta como ok; 429 pede espera).
- Template de e-mail: "Entende Pinheiro — newsletter" no Resend (id dc78e5e1-4d1f-4bb0-a3d1-6c154da70e47, alias `newsletter-entende-pinheiro`), com as variáveis `ASSUNTO`, `OLHO`, `TITULO`, `CORPO`, `TEXTO`, `RODAPE` e o link de saída `RESEND_UNSUBSCRIBE_URL`. Os envios pausados (Artigo de segunda e Câmara de Pinheiro — resumo de sexta) estão cobertos por uma instrução (rule_01mb9yh0ney3ekjvb1syvftke1) para montar o e-mail nesse template e mandar também o texto puro; a edição direta das duas automações foi recusada nesta sessão e fica para o chat do Sivaldo.

## Páginas das sessões refeitas (03/01/2027)

- `scripts/gerar_paginas_d1.py` agora gera a página pública completa da sessão (resumo, mesa, presentes e ausentes, matérias com autoria/fase/votação nominal/resultado/situação/o que passou a valer/próximo passo, indicações, o que foi falado e fontes) em cartões, com `layouts/sessoes/single.html` e `static/css/sessoes.css`.
- 254 sessões republicadas (antes 250 páginas; entraram as que faltavam). `data/sessoes_falado.json` guarda os resumos das transcrições de 81ª, 82ª e 83ª; `data/sessoes_normas.json` liga PRE-002/2026 à Resolução 007/2026.
- `scripts/exportar_d1.py` passou a exportar `sessao_video` e os metadados de `sessao_transcricao` (sem o texto integral).
- Lacunas que continuam: 249 relatórios de sessão sem transcrição (só 81ª, 82ª e 83ª têm), 22 sessões sem pauta e 5 sem presença; 81ª–83ª têm transcrição automática não revisada.

## MCP público (02/01/2027)

- **No ar:** <https://mcp.tecnocivismo.com.br/mcp> (POST JSON-RPC, Streamable HTTP, sem estado e sem autenticação); descoberta em <https://mcp.tecnocivismo.com.br/.well-known/mcp.json>; contrato em `docs/mcp/tools.json`; guia em `docs/mcp/README.md`.
- **Worker:** `mcp-tecnocivismo` (conta `c9037a1856b544308ee460aa7e9a7427`), binding D1 `DB` → `pinheiro-dados`; rota `mcp.tecnocivismo.com.br/*` + DNS `AAAA mcp 100::` proxied (workers.dev também ligado).
- **Ferramentas (18):** `buscar_normas`, `ler_norma`, `listar_sessoes`, `ler_sessao`, `listar_proposicoes`, `ler_proposicao`, `listar_votacoes`, `votacao_nominal`, `vereadores`, `diario_edicoes`, `diario_ato`, `eleicoes_2024`, `indicadores_municipio`, `contratos`, `emendas`, `julgamentos_externos`, `secretarias`, `citacoes_orgao` (servidor 1.1.0).
- **Proteções:** somente SELECT com parâmetros nomeados e SQL fixo; sem SQL livre; sem dados pessoais (fora `pessoas`, `mandatos` individuais, `parlamentar_bem_ma`, contatos de `saude_cnes`, `triagem`, `documentos_pendentes`, CPF; os titulares de secretarias/órgãos entram só com nome, cargo e fonte); limite de 60 req/min e 10.000/dia por IP no Worker + regra de rate limit na zona (10 req/10 s, bloqueio de 10 s — teto do plano gratuito); cache de 5 min.
- **Teste:** `GET /health?full=1` em 02/01/2027: `ok: true`, `db: ok`, `normas: 201`, `tools: 18`, `selftest_ok: true` (18/18), versão 1.1.0; links verificados (sessão `2026-12-29-extraordinaria-003`, norma `res-007-2026`, Diário `ed-executivo-0163`).
- **Fica para depois:** SSE/streaming (`GET /mcp` devolve 405), métricas de uso agregadas, canais da cidade (`data/canais.json`, fora do D1) e `tce_precedentes` como ferramenta separada.

## Regras de cuidado com a fonte

- Confirmar sempre na transcrição e no texto oficial.
- Em tributos, cada número com o artigo da lei.
- Triagem só interna: nunca levar acusação ao site público.
- As pérolas da Câmara são pauta interna, fora do site (coleção `perolas` no PocketBase).

## Diario Oficial completo e normas de contexto (02/01/2027, tarde)

- **Edital 04/2026 (Fomento a Multilinguagens, DO 0098) e Ata 036/2026 (DO 0101)** gravados por inteiro no D1 (`diario_ato` 435: 131.686 caracteres; `diario_ato` 454: 159.293 caracteres), continuando do ponto em que a extracao anterior parou (item 24.4 do edital; item 14.11 da ata). Observacoes de extracao do edital 04/2026: o PDF publicado nao traz o ANEXO IX (listado no item 28); o ANEXO X (Termo de Execucao Cultural) aparece sem o rotulo; a declaracao de PCD esta rotulada "ANEXO V", repetindo o ANEXO V etnico-racial (pelo item 28 e o ANEXO VI); o ANEXO IV termina no item "2.9." isolado; a assinatura diz 14/07/2026, embora a publicacao seja de 10/07/2026. Entre as paginas 26 e 44 o DO intercala anexos do Edital 03/2026; esses trechos ficaram fora do texto do edital 04/2026.
- **Lei 2.995/2026**: texto integral ja no D1 (132.004 caracteres); a Lei 507/1978 (Codigo de Posturas) passou a `situacao = 'revogada'` por ela.
- **Normas de contexto (`norma_contexto`, 63 linhas federais/estaduais)**: `exportar_d1.py` passou a exportar a tabela e `gerar_paginas_d1.py` casa cada relacao `EXTERNA:...` (tipo + numero/ano) com a norma de contexto e troca o texto por um link para o `url_oficial`; o que nao casa (ex.: leis municipais 2.555/2010 e 2.910/2023, PEC em tramitacao) continua como texto. As paginas de normas so mostram os links depois de regeneradas com `scripts/build.sh`.
- **Proposicoes sem texto (551)**: a listagem do site da Camara tem 119 paginas (1.778 entradas); o detalhe fica em `/atividade-legislativa/proposicoes/materia/<id>` e o PDF em `/docs/proposicoes/<TIPO>_<NNN>_<ANO>.pdf` ou `/materia-legislativa/docs/<id>`. Em 02/01/2027 o site nao respondeu a leitura direta (so o navegador abre as paginas); as 551 continuam sem texto no acervo ate uma coleta pelo navegador. Distribuicao: indicacoes 237, mocões 107, PLL 86, PDL 58, PLO 41, requerimentos 10, projetos de resolucao 7, emendas 4, prestacao de contas 1.
