# MCP público do Entende Pinheiro

Servidor MCP (Model Context Protocol) remoto, somente leitura, do acervo público de Pinheiro (MA). É o mesmo banco do site (D1 `pinheiro-dados`), com ferramentas curadas, sem SQL livre e sem dados pessoais.

- **Endpoint MCP (Streamable HTTP, POST):** <https://mcp.tecnocivismo.com.br/mcp>
- **Descoberta:** <https://mcp.tecnocivismo.com.br/.well-known/mcp.json>
- **Contrato das ferramentas (JSON Schema):** [tools.json](tools.json) e <https://mcp.tecnocivismo.com.br/.well-known/mcp-tools.json>
- **Saúde:** <https://mcp.tecnocivismo.com.br/health> (`?full=1` roda uma consulta de amostra em cada ferramenta)
- **Site:** <https://pinheiro.tecnocivismo.com.br>

No ar desde 02/01/2027 (Worker `mcp-tecnocivismo`, Cloudflare). Versão do contrato: **v1**.

## Como conectar

O servidor é sem estado (não exige `Mcp-Session-Id`) e não pede autenticação. Basta configurar o cliente MCP com transporte **Streamable HTTP** apontando para `https://mcp.tecnocivismo.com.br/mcp`.

Exemplo de configuração em cliente que aceita servidor MCP remoto por URL:

```json
{
  "mcpServers": {
    "entende-pinheiro": {
      "type": "http",
      "url": "https://mcp.tecnocivismo.com.br/mcp"
    }
  }
}
```

Teste rápido com `curl`:

```bash
# 1) inicializar
curl -s https://mcp.tecnocivismo.com.br/mcp \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"teste","version":"1.0"}}}'

# 2) listar ferramentas
curl -s https://mcp.tecnocivismo.com.br/mcp \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'

# 3) chamar uma ferramenta
curl -s https://mcp.tecnocivismo.com.br/mcp \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"listar_sessoes","arguments":{"ano":2026,"limite":5}}}'
```

Métodos JSON-RPC aceitos: `initialize`, `notifications/initialized`, `ping`, `tools/list`, `tools/call`. `GET /mcp` responde `405` (não há fluxo SSE iniciado pelo servidor). Mensagens em lote (array JSON-RPC) também são aceitas.

## Ferramentas (v1)

Todas as respostas são JSON em `result.content[0].text` e trazem o envelope comum:
`fonte`, `fonte_url`, `atualizado_em` e `aviso` (o site é independente e não é órgão oficial). Erros de parâmetro voltam como `result.isError: true` com `{ "erro": "..." }`.

| Ferramenta | O que devolve | Parâmetros | Tabelas |
| --- | --- | --- | --- |
| `buscar_normas` | normas por texto, tipo, ano e situação; link e PDF | `q`, `tipo`, `ano`, `situacao`, `limite` | `normas` |
| `ler_norma` | norma pelo id: ementa, situação, relações, alterações e texto integral (até 50 mil caracteres) | `id` | `normas`, `relacoes`, `alteracoes` |
| `listar_sessoes` | sessões por ano e tipo, com data, horário e link público | `ano`, `tipo`, `limite` | `sessao` |
| `ler_sessao` | sessão pelo id: mesa, presentes, pauta, votações com voto nominal e vídeo | `id` | `sessao`, `cargo_mesa`, `presenca`, `pauta_ocorrencia`, `votacao`, `voto`, `sessao_video` |
| `listar_proposicoes` | proposições por tipo, ano, tema e autor | `tipo`, `ano`, `tema`, `autor`, `limite` | `proposicoes`, `proposicao_autor`, `autores` |
| `ler_proposicao` | proposição pelo id: ementa, autores, matérias, votações e texto | `id` | `proposicoes`, `proposicao_autor`, `proposicao_textos`, `materia_proposicao`, `votacao` |
| `listar_votacoes` | votações nominais por sessão ou ano | `sessao_id`, `ano`, `limite` | `votacao`, `sessao`, `materia` |
| `votacao_nominal` | votos por vereador e partido numa votação | `id` | `votacao`, `voto`, `vereador`, `vereador_partido` |
| `vereadores` | vereadores por legislatura/partido, com agregados (presenças, votos, proposições) | `legislatura`, `partido`, `limite` | `vereador`, `vereador_partido`, `vereador_autor`, `autor_mandato` (agregado) |
| `diario_edicoes` | edições do Diário Oficial (Executivo, Legislativo ou Câmara) | `data`, `numero`, `categoria`, `limite` | `diario_edicao`, `diario_camara_edicao` |
| `diario_ato` | atos de uma edição e normas citadas | `edicao_id` | `diario_ato`, `diario_ato_norma`, `normas` |
| `eleicoes_2024` | resultados de 2024: totais e candidatos a prefeito e vereador | `cargo`, `limite` | `eleicao_totais`, `eleicao_candidato` |
| `indicadores_municipio` | IBGE (população, PIB) e resumo agregado do CNES (sem nomes/contatos de unidades) | `indicador` | `municipio_indicador`, `saude_cnes` (agregado) |
| `contratos` | contratos por ano e fornecedor, com total e soma | `ano`, `fornecedor`, `limite` | `transparencia_contratos` |
| `emendas` | emendas federais/municipais e estaduais para Pinheiro | `ano`, `parlamentar`, `limite` | `emendas_parlamentares`, `emendas_parlamentares_ma` |
| `julgamentos_externos` | julgamentos do TCE-MA (contas, contratos, representações) | `orgao`, `tipo`, `pessoa`, `resultado`, `limite` | `julgamento_externo` |

Limites de página: 50 itens por padrão (50 máximo; `vereadores` até 100; `eleicoes_2024` até 200).

## Privacidade e segurança

- **Somente leitura**: nenhuma ferramenta escreve no D1, no R2 ou no PocketBase.
- **Sem SQL livre**: cada ferramenta tem parâmetros nomeados validados e SQL fixo com `bind`; nada do cliente vira tabela, coluna ou trecho de SQL.
- **Sem dados pessoais**: ficam fora `pessoas`, `mandatos` (só agregados), `parlamentar_bem_ma` (não exposto), e-mails/telefones de `saude_cnes`, `triagem` (pauta interna), `documentos_pendentes` e qualquer CPF. Só dados públicos do município e de agentes públicos no exercício do cargo.
- **Limite de taxa**: 60 requisições/minuto e 10.000/dia por IP no Worker (resposta `429` com `Retry-After`), reforçado por regra de rate limit na zona (`mcp.tecnocivismo.com.br`, 10 requisições a cada 10 s, bloqueio de 10 s — o plano gratuito da Cloudflare limita período e mitigação a 10 s).
- **Cache**: respostas de ferramentas ficam 5 minutos em cache na memória do Worker (chave = ferramenta + argumentos).
- **Logs**: erros internos registram só o nome da ferramenta e a mensagem, sem IP nem conteúdo da consulta.

## Arquitetura e implantação

- **Worker:** `mcp-tecnocivismo` (conta Cloudflare `acct_01mawa7xzq5ttzgedgsy43682n`, id da conta `c9037a1856b544308ee460aa7e9a7427`), binding D1 `DB` → `pinheiro-dados` (`d1e35748-2524-447e-9c0d-090209d44f7d`).
- **Domínio:** rota de Worker `mcp.tecnocivismo.com.br/*` na zona `tecnocivismo.com.br` + registro DNS `AAAA mcp 100::` com proxy laranja. (A API de *custom domains* recusou o método com o token atual — código 10405 —; a rota + DNS fez o mesmo papel.)
- **Código-fonte:** `workers/mcp-tecnocivismo/worker.js` e `workers/mcp-tecnocivismo/wrangler.toml`. O deploy feito pela API sobe o mesmo `worker.js` como módulo ES (`main_module`).
- **Rate limit da zona:** ruleset `http_ratelimit` da zona, regra `MCP publico do Entende Pinheiro: 60 req/min por IP (10 a cada 10s)`.
- **Teste de saúde:** `GET /health?full=1` executa uma consulta de amostra em cada ferramenta. Resultado em 02/01/2027: `ok: true`, `db: ok`, `normas: 200`, `tools: 16`, `selftest_ok: true` (16/16 ferramentas OK).

### Deploy

```bash
# com wrangler (a partir de workers/mcp-tecnocivismo)
wrangler deploy

# ou pela API da Cloudflare: PUT /accounts/{account_id}/workers/scripts/mcp-tecnocivismo
# com multipart: metadata (main_module, compatibility_date, binding d1 DB) + worker.js
```

Depois do deploy, conferir:

```bash
curl -s 'https://mcp.tecnocivismo.com.br/health?full=1'
```

## O que ainda não existe (v1)

- Sem ferramenta de escrita, de relato de problemas ou de busca livre em texto integral.
- Sem SSE/streaming (só POST JSON-RPC; `GET /mcp` devolve 405).
- Secretarias e canais da cidade estão em `data/*.json` do repositório, não no D1, e por isso ainda não são ferramenta do MCP.
- Sem métrica de uso agregada (só contagem de saúde e logs de erro).
