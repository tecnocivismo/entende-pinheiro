# Pendências e estado do Entende Pinheiro

> Retrato do site e da base em 01/01/2027, para o projeto não depender da memória da Pally: o que está publicado, o que está em aberto e o que falta, em ordem de utilidade.
> Os números de dados vêm do export do D1 de 31/12/2026 usado no build; em 01/01 o teto diário de leitura do D1 estourou às 02:26, então o banco não foi relido para escrever este documento.
> Site: <https://pinheiro.tecnocivismo.com.br> · Repositório: `tecnocivismo/entende-pinheiro`, branch `main` (o Cloudflare Pages publica a cada push). Arquitetura, tabelas, APIs, scripts e como atualizar: [ARQUITETURA.md](ARQUITETURA.md).

## O que o site tem hoje

| Seção | Caminho | O que mostra |
| --- | --- | --- |
| Início | `/` | banners das seis seções, contadores e busca |
| Legislativo | `/camara/` | visão geral; subnavegação Sessões, Proposições, Vereadores, Votações, Estatísticas |
| Sessões | `/sessoes/` | 249 sessões (2023: 24, 2024: 61, 2025: 83, 2026: 81), com pauta, presença e votações |
| Proposições | `/proposicoes/` | 1.933 proposições em uma página com filtros na hora (busca por tema, ementa, número ou lugar; tipo, ano, situação e autor), contagem por filtro, chips ativos, querystring (`?q=&tipo=&ano=&situacao=&autor=`), "carregar mais" e cartões de tipo com contagem e estatísticas no topo (indicações 1.520, moções 141, projetos de lei legislativo 87, projetos de lei ordinária 64, projetos de decreto legislativo 55, requerimentos 52, projetos de resolução 9, emendas 4, prestação de contas 1); as antigas páginas por tipo/ano redirecionam para a lista filtrada |
| Votações | `/votacoes/` | votações nominais por sessão e matéria, resultado e voto de cada vereador, com filtros (lê `/api/votacoes`) |
| Vereadores | `/vereadores/` | 33 perfis com filtro por legislatura (39ª atual e 38ª anterior), partido, situação de mandato (em exercício, suplente, ex-vereador) e busca, agrupamento por legislatura/partido/situação e votos em projetos do Executivo (a favor, contra, abstenção e percentual); dados derivados em `data/vereadores.json` |
| Estatísticas | `/estatisticas/` | cruzamentos da Câmara |
| Quem representa | `/quem-representa/` | 63 parlamentares do Maranhão (3 senadores, 18 federais, 42 estaduais) em fichas com bens, votos em Pinheiro, emendas e leis de contexto; dados em `static/data/quem-representa-{sen,fed,est}.json`; a carga no D1 está na fila de hoje |
| Executivo | `/prefeitos/` | 3 prefeitos |
| Ações e anúncios da Prefeitura | `/prefeitos/acoes/` | 31 registros de `data/mapa_acoes.json`; `/problemas/*` redireciona para cá (301) |
| Leis | `/normas/` | 111 normas em cartões com a faixa da seção (#4B4636) e ícone por tipo (lei ordinária, lei orgânica, decreto legislativo, resolução, portaria, código de posturas, regimento interno), agrupados por ano; cartões de tipo com contagem no topo; filtros na hora (busca, tipo, ano, situação), contagem por filtro, chips ativos e querystring (`?q=&tipo=&ano=&situacao=`); `/normas/ano/` e `/normas/tipo/` são atalhos em cartões que abrem a lista filtrada; busca no texto em `/busca/` |
| Busca | `/busca/` | lê `/api/busca` |
| Diário Oficial | `/diario/` | 165 edições de 2026 (161 do Executivo e 4 do Legislativo), com 709 atos e o vínculo ato ↔ norma |
| Diário da Câmara | `/diario/camara/` | 249 edições de 02/01/2026 a 31/12/2026, lista por mês com o link do PDF oficial (`data/diario_camara.json`) |
| Contas | `/contas/` | cartões com faixa da seção (#5A6B3A), ícone e número em destaque, agrupados em Orçamento, Gastos e tributos, Contratos e obras, Repasses, Controle e transparência; o cartão inteiro é clicável |
| Orçamento 2027 | `/orcamento-2027/` | orçamento e LDO |
| Quanto eu pago | `/quanto-eu-pago/` | ISS e alvará (`static/data/tributos/*.json`) |
| Indicadores | `/indicadores/` | indicadores sociais, saúde, educação, renda, ODS e finanças (214 indicadores) |
| Emendas | `/emendas/` | 4 emendas de 2026 para Pinheiro (3 federais, 1 estadual): R$ 5.977.500,00 previstos e R$ 3.216.157,36 repassados |
| Contratos | `/contratos/` | 469 contratos de `transparencia_contratos` (R$ 648.139.729,39) |
| Obras | `/obras/` | 5 obras e 3 declarações de obras paralisadas |
| TCE | `/tce/` | 123 precedentes do TCE (`data/tce_precedentes.json`) |
| Transparência | `/transparencia/` | índice do Portal da Transparência (`data/transparencia.json`) em cartões por link, com busca e filtro de seção |
| Site da Fazenda | `/fazenda/` | guia do portal da Fazenda |
| Newsletter | `/newsletter/` | inscrição na lista General do Resend |
| Sobre | `/sobre/` | propósito e aviso de site não oficial |

O relato de problemas foi retirado em 01/01/2027: não há página, formulário nem endpoint. Tema, marca e rotas antigas estão em [ARQUITETURA.md](ARQUITETURA.md).

## Estado da Câmara (01/01/2027)

- Recesso até 02/02/2027; a Coleta da Câmara (quinta, 11:00, Fortaleza) grava no D1 o que é novo. O resumo de sexta e o artigo quinzenal estão pausados (voltam em 02/02 e 04/01).
- PL 019/2026 (taxa REURB-E): aprovado em 22/12, aguardando sanção. PL 020/2026 (Código Tributário) e PL 023/2026 (abono da educação): aprovados em 29/12. Suspensão da Lei 2.960/2025: cautelar do TJMA na ADI 0805906-74.2026.8.10.0000.

## Números do acervo (export de 31/12/2026)

- **Leis e normas**: `normas` (111), `dispositivos` (1.503), `dispositivo_partes` (4.956), `relacoes` (14), `alteracoes` (16), `fontes` (49), `glossario` (12; fora do site por decisão do dono).
- **Câmara**: `sessao` (249), `presenca` (3.247), `cargo_mesa` (995), `pauta_ocorrencia` (2.288), `votacao` (431), `voto` (5.648), `materia` (1.847), `materia_proposicao` (1.841), `materia_destinatario` (987), `destinatario` (52), `vereador` (33), `vereador_autor` (33), `vereador_partido` (17), `pessoas` (32), `mandatos` (46), `autor_mandato` (47), `autores` (34), `comissoes` (5), `comissao_membros` (15), `mesa_diretora` (12), `afastamentos` (7), `subtipos_ato` (12), `proposicao_autor` (2.348), `proposicoes` (1.933), `proposicao_textos` (1.423).
- **Diário Oficial**: `diario_edicao` (165), `diario_ato` (709), `diario_ato_norma` (121 vínculos). **Diário da Câmara**: `diario_camara_edicao` (249).
- **Transparência, emendas e documentos**: `transparencia_contratos` (469), `transparencia_obras` (5), `transparencia_obras_paralisadas` (3), `tce_precedentes` (123), `orgao_dirigente` (27), `emendas_parlamentares`, `documentos_origem`, `documentos_pendentes` (252), `arquivo_origem` (249), `sessao_video` (165), `sessao_transcricao` (3: as sessões 81ª, 82ª e 83ª), `triagem`.
- **Removida em 01/01/2027**: `mapa_problemas` (o DROP está na fila de hoje).

## Números de 2026 (produção da Câmara)

- Projetos de lei: 23 do Executivo e 30 do Legislativo.
- Dos 30 aprovados, 12 criam data comemorativa, semana, campanha ou evento; o resto é utilidade pública, denominação, política e afins.
- 1.520 indicações, que são pedido de obra/serviço, não legislam.
- Sessões de todo tipo (ver contagem em "Números do acervo").
- Ideia adiada (o dono não quis agora): comparar com câmaras de porte parecido (Santa Inês, Zé Doca, Viana, Santa Luzia) — "a Câmara que mais pede do que decide".

## Regras de cuidado com a fonte

- Confirmar sempre na transcrição e no texto oficial.
- Em tributos, cada número com o artigo da lei.
- Triagem só interna: nunca levar acusação ao site público.
- As pérolas da Câmara são pauta interna, fora do site (coleção `perolas` no PocketBase).

## Dados a levar para o banco

- **Pérolas da Câmara (uso interno)**: coleção `perolas` no PocketBase (data), fora do site público — pauta de conteúdo com estranhezas e achados conferidos da base. Campos: `titulo`, `descricao`, `categoria`, `fonte`, `link`, `data_achado` e `status` (novo, usado em conteúdo, descartado), com as mesmas regras de acesso das demais coleções (`social_users`). Criada em 01/01/2027 com 8 achados conferidos; se um dia for ao banco público, é só levar ao D1.
- **Classificação política dos vereadores**: o site ainda não guarda a posição política de cada vereador. Por enquanto, só Rodrigo Brasil está como oposição; criar um campo ou tabela editável pelo Sivaldo (por exemplo `vereador.posicao_politica` ou uma tabela `vereador_posicao`) para ele manter a classificação direto no banco, sem mexer em código.
- **Bastante coisa ainda vai para o banco**: hoje muitos dados estão em `data/*.json` e `static/data/*.json` e em páginas geradas no repositório (vereadores, Diário da Câmara, emendas, TCE, indicadores, contratos, quem representa). A ideia é levá-los para o D1 `pinheiro-dados` depois, quando o teto diário de leitura permitir, deixando o banco como fonte única e o repositório só com o gerador e o layout.

## Fila por prioridade

Legenda: **[D1]** precisa ler ou escrever no D1 `pinheiro-dados` — bloqueado até ~21:00 de 01/01/2027, quando zera o teto diário; **[sem D1]** pode ser feito a qualquer hora.

### Hoje, às 21:00 — nesta ordem

1. **[D1] DROP de `mapa_problemas`**: `DROP TABLE IF EXISTS mapa_problemas` (e os índices, se houver). O relato de problemas já saiu do site.
2. **[D1] Quem representa Pinheiro — criar e carregar as 4 tabelas**: rodar `migrations/0003_quem_representa_ma.sql` (DDL) e depois as 22 instruções de `results/quem-representa-d1-statements.json`, uma instrução por vez pela API do D1. Contagens conferidas no SQLite local: `parlamentar_ma` 63, `parlamentar_eleicao_ma` 63, `parlamentar_bem_ma` 278, `emendas_parlamentares_ma` 2 (R$ 2.992.500,00 em investimento). O gerador é `scripts/quem_representa_para_d1.py`, a partir de `results/quem-representa-dados.json`.
3. **[D1] Rodar a carga que faltou**: conferir no D1 o que ficou incompleto quando o teto estourou — `transparencia_contratos` (469), `transparencia_obras` (5), `transparencia_obras_paralisadas` (3), `tce_precedentes` (123), `orgao_dirigente` (27), `diario_camara_edicao` (249), os dados derivados dos vereadores — e carregar só o que faltar (`INSERT OR IGNORE`).
4. **[D1] Conferir `/votacoes/` ao vivo com dados**: abrir a lista e uma votação nominal; conferir resultado e votos (a página lê `/api/votacoes`, que lê o D1).
5. **[D1] Conferir as contagens do acervo**: normas e proposições sem texto (export de 31/12: 71 de 111 normas e 510 de 1.933 proposições; apontamento de 01/01: 89 e 673) e os vínculos ato ↔ norma (o D1 e os documentos dizem 121; um registro antigo dizia 124 — rodar `scripts/vincular_atos_normas.py` se for o caso e fixar o número).
6. **[D1] Conferir as tabelas parlamentares do item 2** (contagens acima) e seguir para os itens [D1] da seção abaixo. A coleção `perolas` (PocketBase, 8 achados) já foi conferida e não depende do D1.

### Precisa do D1 — depois de zerar, em ordem de utilidade

1. **Textos integrais que faltam.** No export de 31/12, 71 das 111 normas estão sem texto integral (46 portarias, 23 leis ordinárias, 1 resolução, 1 decreto legislativo; 70 estão sem texto e sem dispositivos) e 510 das 1.933 proposições estão sem texto e sem PDF. O apontamento de 01/01 trazia 89 normas e 673 proposições; o export de 31/12 usado no build dá 71 e 510, e a diferença precisa ser conferida no D1 depois das 21:00. Fontes: `normas` (`texto_integral`, `texto_disponivel`), `proposicoes`, `proposicao_textos`, `documentos_pendentes`. Três normas estão em `documentos_pendentes`: Lei 2.467/2008 (Plano Diretor, transcrição oculta pendente de revisão), PPA 2.981/2025 (só no PDF) e Lei 3.001/2026 (OCR pendente de revisão).
2. **Sessões que faltam no D1.** As ordinárias 77ª a 80ª de 2026, a 3ª sessão extraordinária de 2026 e a sessão de 29/12 que aprovou o Código Tributário (PL 020/2026) e o abono da educação (PL 023/2026), nenhuma delas no D1, com as pautas e as votações de dezembro. No export de 31/12, 2026 tem 81 sessões: 5 estão sem pauta (1ª Extraordinária de 24/04, 35ª Ordinária de 17/06, 62ª Extraordinária de 01/10, 1ª Solene de 07/10 e 70ª Ordinária de 04/11) e 26 estão sem votação registrada. Fontes: `sessao`, `pauta_ocorrencia`, `votacao`, `presenca`.
3. **Lacunas do Diário Oficial e do Diário da Câmara.** Edital 04/2026 (a leitura para na cláusula 24.4), ata 036/2026 (0101), corpo da Lei 2.995/2026 e PPA 2.981/2025. Faltam também as edições do Executivo de dezembro: o acervo para na edição 0163, de 18/11/2026. Os 249 relatórios de sessão estão em `documentos_pendentes` com o motivo `relatorio_sem_transcricao` (24 de 2023, 61 de 2024, 83 de 2025, 81 de 2026); transcrição automática só há para as sessões 81ª, 82ª e 83ª. Fontes: `diario_edicao`, `diario_ato`, `diario_camara_edicao`, `documentos_pendentes`, `sessao_transcricao`.
4. **Normas executivas (decretos e portarias da Prefeitura).** Os atos do Diário têm 18 decretos e 72 portarias do Executivo, mas o acervo de `normas` é da Câmara e nenhum deles tem par lá (ver [DIARIO.md](DIARIO.md)). Criar as normas executivas e ligá-las aos atos.
5. **Leis federais e estaduais de contexto para o acervo.** Trazer as normas federais e estaduais que as leis municipais citam ou que regulamentam o município (por exemplo, a Lei Federal 14.133/2021 e a Lei 507/78, já citadas nos atos do Diário) e ligá-las aos atos e normas que as citam.
6. **Fechar a passagem dos dados estáticos para o D1.** Levar para o banco o que hoje está em `data/*.json` e `static/data/*.json` (vereadores, Diário da Câmara, emendas, TCE, indicadores, contratos, quem representa), deixando o D1 como fonte única e o repositório só com gerador e layout. Inclui o campo/tabela da classificação política dos vereadores (ver "Dados a levar para o banco").

### Não precisa do D1 — pode fazer agora

1. **Conferir o build do Cloudflare Pages** depois de cada push: `node --test tests/newsletter.test.cjs` e abrir home, uma norma, uma sessão, uma votação, uma edição do Diário, `/quem-representa/` e `/vereadores/`.
2. **Corrigir o texto de `/quem-representa/`**: "abrir no site da Senado Federal" → "no site do Senado Federal" (helper `textoPerfil` em `static/js/quem-representa.js`).
3. **JSON-LD (schema.org)** para Lei, Vereador e Site (o parcial `jsonld.html` do entende-leis não foi trazido).
4. **TCE-MA** — pesquisa sobre contas e licitações de Pinheiro em andamento até 15/01/2027; `data/tce_precedentes.json` tem 123 precedentes.
5. **MCP público em mcp.tecnocivismo.com.br** — planejar depois de 09/01/2027.
6. **NotebookLM com o acervo de Pinheiro** (leis, sessões, Diário) — depois de 15/01/2027.
7. **Decisão do dono: apagar de fato os repositórios antigos** (o token do GitHub não tem `delete_repo`): entende-leis, entende-contas, mapa-cidadao, evangelismo e cosmogelho estão arquivados; `retrato-cidadao` segue público e ativo.

### Remover ou simplificar

- **D1**: `mapa_problemas` (item 1 de hoje).
- **GitHub**: repositórios antigos arquivados — a exclusão depende do dono.
- **Já removido em 01/01/2027**: página, formulário, API e endpoint de relato de problemas; glossário fora do site; coleções temporárias do Diário no PocketBase; Worker `pinheiro-respostas-api`; pacotes `_transfer` e bucket `mapa-cidadao` no R2; tabela `glossario` fora do D1; projetos Cloudflare Pages evangelismo e cosmogelho.
