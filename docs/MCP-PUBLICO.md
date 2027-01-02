# MCP público — mcp.tecnocivismo.com.br (plano)

Objetivo: expor o acervo de Pinheiro (o mesmo do D1 `pinheiro-dados`) a qualquer pessoa ou agente de IA, em modo **somente leitura**, com ferramentas curadas (sem SQL cru), rate limit e sem dados pessoais. Começo nesta rodada; implantação depois de 09/01/2027.

## Princípios

1. **Somente leitura** — nenhuma ferramenta escreve no D1, no R2 ou no PocketBase. O endpoint usa uma credencial D1 só de leitura (binding separado no Worker).
2. **Sem SQL cru** — cada ferramenta tem parâmetros nomeados e uma consulta fixa no servidor; nada do cliente vira SQL, tabela ou coluna.
3. **Sem dados pessoais** — fora do MCP: `pessoas`, `mandatos` (só agregados), `parlamentar_bem_ma` (bens declarados só por total, nunca lista), e-mails/telefones de `saude_cnes`, `triagem` (pauta interna, nunca pública), `documentos_pendentes` e qualquer CPF. Só dados públicos do município e de agentes públicos no exercício do cargo.
4. **Rate limit** — 60 requisições/minuto por IP e 10.000/dia por IP no Worker (Cloudflare Rate Limiting), com `429` e `Retry-After`. Cache de 5 min nas consultas mais usadas.
5. **Transparência** — cada resposta traz `fonte`, `fonte_url`, `atualizado_em` e aviso de que o site não é órgão oficial.
6. **Contrato estável** — JSON Schema das ferramentas versionado em `docs/mcp/tools.json`; mudanças incompatíveis só em `v2`.

## Ferramentas curadas (v1)

| Ferramenta | O que devolve | Parâmetros | Tabela(s) |
| --- | --- | --- | --- |
| `buscar_normas` | normas por texto, tipo, ano e situação | `q`, `tipo`, `ano`, `limite` | `normas` |
| `ler_norma` | norma pelo id/slug, com ementa, situação, PDF e link | `id` | `normas` |
| `listar_sessoes` | sessões por ano e tipo, com data e link | `ano`, `tipo`, `limite` | `sessao` |
| `ler_sessao` | pauta, presença e votações de uma sessão | `id` | `sessao`, `pauta_ocorrencia`, `presenca`, `votacao`, `voto` |
| `listar_proposicoes` | proposições por tipo, ano, tema, autor e situação | `tipo`, `ano`, `tema`, `autor`, `limite` | `proposicoes`, `proposicao_autor` |
| `ler_proposicao` | ementa, situação, autores, texto (quando houver) | `id` | `proposicoes`, `proposicao_textos` |
| `votacao_nominal` | votos por vereador e partido em uma votação | `id` | `votacao`, `voto` |
| `vereadores` | lista e resumo (partido, presença, proposições) | `legislatura`, `partido` | `vereador`, `mandatos` (agregado) |
| `diario_edicoes` | edições do Diário Oficial por data e número | `data`, `numero`, `limite` | `diario_edicao` |
| `diario_ato` | atos de uma edição e normas citadas | `edicao_id` | `diario_ato`, `diario_ato_norma` |
| `eleicoes_2024` | resultados de prefeito e vereador, totais e eleitos | `cargo` | `eleicao_candidato`, `eleicao_totais` |
| `indicadores_municipio` | população, PIB e saúde (CNES, agregado) | — | `municipio_indicador`, `saude_cnes` |
| `contratos` | contratos por ano, fornecedor e valor | `ano`, `fornecedor`, `limite` | `transparencia_contratos` |
| `emendas` | emendas ao município (federais e especiais) | `ano`, `parlamentar` | `emendas_parlamentares`, `emendas_parlamentares_ma` |

Fora da v1: busca livre em texto integral (`busca`), dados de pessoas físicas, relato de problemas (retirado do site).

## Arquitetura

- **Cloudflare Worker** `mcp-tecnocivismo` em `mcp.tecnocivismo.com.br`, rota `POST /mcp` (JSON-RPC do Model Context Protocol) e `GET /.well-known/mcp.json` (descoberta).
- Binding D1 `DB_RO` com um token/credencial de leitura (ou a mesma base com todas as consultas fixas e sem parâmetros livres).
- Validação de entrada com esquema rígido (tipos, limites de página ≤ 50, sem `offset` livre acima de 500).
- Logs sem IP nem conteúdo da consulta; métricas só de contagem.
- Deploy por `wrangler deploy` em passo separado; DNS `mcp.tecnocivismo.com.br` na conta tecnocivismo.

## Começado nesta rodada

- Plano, lista de ferramentas e política de privacidade/rate limit (este documento).
- Mapa de tabelas → ferramentas e exclusões.
- Próximo passo (depois de 09/01): criar o Worker com `buscar_normas`, `listar_sessoes`, `eleicoes_2024` e `indicadores_municipio` como piloto, medir uso e abrir o resto.
