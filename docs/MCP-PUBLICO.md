# MCP público — mcp.tecnocivismo.com.br (plano)

Objetivo: expor o acervo de Pinheiro (o mesmo do D1 `pinheiro-dados`) a qualquer pessoa ou agente de IA, em modo **somente leitura**, com ferramentas curadas (sem SQL cru), rate limit e sem dados pessoais. Implantação antecipada e **no ar em 02/01/2027** (ver "Status" no fim e o guia em [mcp/README.md](mcp/README.md)).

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
| `buscar_normas` | normas por texto, tipo, ano e situação | `q`, `tipo`, `ano`, `situacao`, `limite` | `normas` |
| `ler_norma` | norma pelo id/slug, com ementa, situação, PDF e link | `id` | `normas` |
| `listar_sessoes` | sessões por ano e tipo, com data e link | `ano`, `tipo`, `limite` | `sessao` |
| `ler_sessao` | pauta, presença e votações de uma sessão | `id` | `sessao`, `pauta_ocorrencia`, `presenca`, `votacao`, `voto` |
| `listar_proposicoes` | proposições por tipo, ano, tema, autor e situação | `tipo`, `ano`, `tema`, `autor`, `limite` | `proposicoes`, `proposicao_autor` |
| `ler_proposicao` | ementa, situação, autores, texto (quando houver) | `id` | `proposicoes`, `proposicao_textos` |
| `listar_votacoes` | votações nominais por sessão ou ano | `sessao_id`, `ano`, `limite` | `votacao`, `sessao`, `materia` |
| `votacao_nominal` | votos por vereador e partido em uma votação | `id` | `votacao`, `voto` |
| `vereadores` | lista e resumo (partido, presença, proposições) | `legislatura`, `partido` | `vereador`, `mandatos` (agregado) |
| `diario_edicoes` | edições do Diário Oficial por data e número | `data`, `numero`, `categoria`, `limite` | `diario_edicao`, `diario_camara_edicao` |
| `diario_ato` | atos de uma edição e normas citadas | `edicao_id` | `diario_ato`, `diario_ato_norma` |
| `eleicoes_2024` | resultados de prefeito e vereador, totais e eleitos | `cargo`, `limite` | `eleicao_candidato`, `eleicao_totais` |
| `indicadores_municipio` | população, PIB e saúde (CNES, agregado) | `indicador` | `municipio_indicador`, `saude_cnes` (agregado) |
| `contratos` | contratos por ano, fornecedor e valor | `ano`, `fornecedor`, `limite` | `transparencia_contratos` |
| `emendas` | emendas ao município (federais e especiais) | `ano`, `parlamentar`, `limite` | `emendas_parlamentares`, `emendas_parlamentares_ma` |
| `julgamentos_externos` | julgamentos do TCE-MA por pessoa, processo e resultado | `orgao`, `tipo`, `pessoa`, `resultado`, `limite` | `julgamento_externo` |
| `secretarias` | secretarias e órgãos do Executivo: competência, contato, endereço, horário, site e titulares | `q`, `tipo`, `limite` | `orgao`, `orgao_titular` |
| `citacoes_orgao` | proposições e normas que citam uma secretaria/órgão, com trecho da evidência | `orgao`, `alvo_tipo`, `limite` | `orgao_vinculo`, `orgao`, `proposicoes`, `normas` |

Fora da v1: busca livre em texto integral (`busca`), dados de pessoas físicas, relato de problemas (retirado do site) e canais da cidade (`data/canais.json`, fora do D1).

## Arquitetura

- **Cloudflare Worker** `mcp-tecnocivismo` em `mcp.tecnocivismo.com.br`, rota `POST /mcp` (JSON-RPC do Model Context Protocol) e `GET /.well-known/mcp.json` (descoberta).
- Binding D1 `DB` → `pinheiro-dados` com todas as consultas fixas e sem parâmetros livres.
- Validação de entrada com esquema rígido (tipos, limites de página ≤ 50, sem `offset` livre acima de 500).
- Logs sem IP nem conteúdo da consulta; métricas só de contagem.
- Deploy por `wrangler deploy` em passo separado; DNS `mcp.tecnocivismo.com.br` na conta tecnocivismo.

## Status em 02/01/2027 — no ar

- **Endpoint:** <https://mcp.tecnocivismo.com.br/mcp> (Streamable HTTP, POST JSON-RPC; `initialize`, `tools/list`, `tools/call`, `ping`; sem estado e sem autenticação).
- **Descoberta:** <https://mcp.tecnocivismo.com.br/.well-known/mcp.json>; contrato em <https://mcp.tecnocivismo.com.br/.well-known/mcp-tools.json> e [mcp/tools.json](mcp/tools.json).
- **Saúde:** <https://mcp.tecnocivismo.com.br/health?full=1> — em 02/01/2027: `ok: true`, `db: ok`, `normas: 201`, `tools: 18`, `selftest_ok: true` (18/18 ferramentas com consulta de amostra OK), servidor 1.1.0.
- **18 ferramentas** no ar (as 14 do plano + `listar_votacoes`, `julgamentos_externos`, `secretarias` e `citacoes_orgao`), servidor 1.1.0.
- **Domínio:** rota de Worker `mcp.tecnocivismo.com.br/*` + registro `AAAA mcp 100::` com proxy (a API de *custom domains* recusou o método com o token atual, código 10405; a rota + DNS resolveu). Workers.dev também está ligado (`mcp-tecnocivismo.tecnocivismo.workers.dev`).
- **Rate limit:** no Worker (60/min e 10.000/dia por IP, `429` com `Retry-After`) e regra de zona `http_ratelimit` (10 requisições a cada 10 s, bloqueio de 10 s — limites do plano gratuito).
- **Código:** `workers/mcp-tecnocivismo/worker.js` e `workers/mcp-tecnocivismo/wrangler.toml`; guia e exemplos em [mcp/README.md](mcp/README.md).
- **Testes feitos:** todas as 18 ferramentas consultadas contra o D1 pelo `/health?full=1`; JSON-RPC (`initialize`, `tools/list`, `tools/call`, notificação, descoberta) testado localmente contra o mesmo código; links das páginas do site conferidos (sessão, norma, Diário).
- **Ainda sem:** SSE/streaming (`GET /mcp` devolve 405), escrita, busca livre, canais da cidade (fora do D1) e métrica agregada de uso.
