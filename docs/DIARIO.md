# Diário Oficial no D1 — tabelas, scripts e vínculo ato ↔ norma

O Diário Oficial de Pinheiro (Executivo e Legislativo) está, desde 31/12/2026, em coleções temporárias do PocketBase (`diario_oficial`, `diario_atos`): 166 edições de 2026 e ~608 atos, só com o link do PDF (nenhum arquivo no banco). Estes scripts levam isso ao D1 `pinheiro-dados` e geram as páginas do site. **Nenhum deles foi executado contra o D1.**

## Tabelas (`migrations/0001_diario.sql`)

- `diario_edicao` — uma linha por edição: `numero`, `volume`, `data`, `categoria` (`EXECUTIVO` | `LEGISLATIVO`), `url_pdf`, `arquivo`. Chave única: `(categoria, numero, volume)` — o mesmo número pode sair nas duas categorias (0057, 0062, 0084, 0085).
- `diario_ato` — `edicao_id`, `ordem` (posição na edição), `tipo`, `numero_ato`, `ano`, `orgao`, `titulo`, `texto`, `pagina`. Chave única: `(edicao_id, ordem)`.
- `diario_ato_norma` — vínculo com `normas.id`: `relacao` (`publica` | `regulamenta` | `revoga` | `altera` | `cita`), `tipo_citado`, `numero_citado`, `trecho`. Chave: `(ato_id, norma_id)`.

Todos os INSERT são `INSERT OR IGNORE`: rodar de novo não duplica e só completa o que falta.

## Scripts

### 1. `scripts/diario_para_d1.py` — edições e atos para o D1

```bash
# gera SQL em lotes (ddl + edicoes_NN.sql + atos_NN.sql) para executar no D1
python3 scripts/diario_para_d1.py --edicoes tmp/pb_diario_oficial.json --atos tmp/pb_diario_atos.json --out tmp/diario-d1

# ou: aplica e confere numa cópia SQLite local (teste)
python3 scripts/diario_para_d1.py --edicoes ... --atos ... --sqlite tmp/pinheiro-teste.sqlite
```

- Entrada: os JSON do PocketBase (`{"items": [...]}` ou a lista) ou um export do D1 com as mesmas colunas (`numero, volume, data, categoria, url_pdf, arquivo` / `edicao_numero, ordem, tipo, numero_ato, ano, orgao, titulo, texto, pagina`).
- O ato do PocketBase só traz o número da edição; quando o número existe nas duas categorias, o script usa o órgão: ato com "Câmara" no órgão vai para a edição LEGISLATIVO; o resto, para a EXECUTIVO.
- Saída: JSON com contagens (edições/atos lidos, inseridos, sem edição, sem ordem, órfãos) e a amostra dos atos sem edição.

### 2. `scripts/vincular_atos_normas.py` — ato ↔ norma

```bash
python3 scripts/vincular_atos_normas.py --edicoes tmp/pb_diario_oficial.json --atos tmp/pb_diario_atos.json \
  --normas tmp/normas_d1.json --out tmp/diario-d1 --links-json tmp/diario-links.json

# ou numa cópia SQLite já com o Diário carregado:
python3 scripts/vincular_atos_normas.py --sqlite tmp/pinheiro-teste.sqlite --links-json tmp/diario-links.json
```

- Extrai citações do texto: `Lei nº 2.995/2026`, `Lei Municipal 2.995 de 2026`, `Decreto Legislativo 075/2026`, `Decreto nº 007/2026`, `Resolução 002/2026`, `Portaria 213/2026`, `Lei Orgânica`.
- Confere tipo + número + ano contra a tabela `normas` (pontos e zeros à esquerda não contam; número sem ano usa o ano da norma). Sem correspondência no acervo, não grava.
- Relação: `publica` quando o próprio ato é a lei/decreto do mesmo número; senão `regulamenta` / `revoga` / `altera` pelo verbo antes da citação; senão `cita`.
- Saída: SQL `vinculos_NN.sql` + relatório (citações por tipo, casadas e não casadas, vínculos por relação).
- **Atenção**: decretos da Prefeitura publicados no Diário não têm par na tabela `normas` (o acervo de normas é da Câmara). O relatório mostra `decreto: citacoes N, casadas 0` até existirem normas desse tipo.

### 3. `scripts/gerar_paginas_diario.py` — páginas do site

```bash
python3 scripts/gerar_paginas_diario.py --edicoes ... --atos ... --links tmp/diario-links.json --out content/diario --data data/diario.json
```

Gera `content/diario/ed-<categoria>-<numero>.md` (uma página por edição, atos em HTML `.ato-bloco`, link do PDF oficial, link para a norma quando há vínculo) e `data/diario.json` (lista e contagens). Não mexe em `content/diario/_index.md`.

## Teste feito aqui (31/12, offline)

Com 3 edições e 5 atos sintéticos (incluindo uma lei 2.995/2026, um decreto que a regulamenta e um ato da Câmara na edição 0057) e uma cópia do dump de 31/12 do D1:

- 3 edições e 5 atos inseridos; o ato da Câmara foi para a edição LEGISLATIVO 0057 e o decreto para a EXECUTIVO 0057; segunda execução inseriu 0 (idempotente).
- 2 vínculos: `publica` (ato LEI 2.995/2026 → SITE_LEI_2995_2026) e `regulamenta` (Decreto 007/2026 → mesma lei); a Lei Federal 14.133/2021 e a Lei 507/78 ficaram sem par, como esperado.
- 3 páginas de edição geradas em Markdown com o front matter e os blocos de ato.
- Os SQL gerados rodaram num SQLite em memória sem erro (mesmas contagens).
