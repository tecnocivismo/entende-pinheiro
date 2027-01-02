# Eleições em Pinheiro (TSE/TRE-MA)

Página `/eleicoes/` e API `/api/eleicoes`, com os resultados oficiais de 2024 e cruzamentos com o acervo.

## Fonte

- TSE / TRE-MA, arquivos oficiais de resultado unificado (EA20) das Eleições Municipais de 2024, município TSE `08699` (IBGE `2108603`):
  - prefeito: `https://resultados.tse.jus.br/oficial/ele2024/619/dados/ma/ma08699-c0011-e000619-u.json`
  - vereador: `https://resultados.tse.jus.br/oficial/ele2024/619/dados/ma/ma08699-c0013-e000619-u.json`
- Consulta em 02/01/2027 (100% das urnas). Os arquivos trazem `vap` (votos), `pvap` (% dos válidos), `st` (situação), `e` (eleito), `sqcand` e, em prefeito, o vice (`vs`).
- 2020 e 2026: dados já no D1 (`autor_mandato`, `mandatos`, `parlamentar_ma`).

## Tabelas novas no D1

- `eleicao_candidato`: `ano`, `cargo`, `turno`, `sq_candidato`, `numero`, `nome`, `nome_urna`, `partido`, `coligacao`, `situacao`, `eleito`, `votos`, `pct_validos`, `vice_nome`, `vice_partido`, `fonte` (padrão `TSE/TRE-MA`), `fonte_url`; UNIQUE `(ano, cargo, turno, sq_candidato)`. Carga de 02/01/2027: 205 linhas (8 prefeito + 197 vereador).
- `eleicao_totais`: `ano`, `cargo`, `turno`, `eleitores_aptos`, `comparecimento`, `abstencoes`, `votos_validos`, `votos_brancos`, `votos_nulos`, `vagas`, `quociente_eleitoral`, `urnas_pct`. 2024: 62.994 aptos, 50.080 compareceram (79,50%), 12.914 abstenções; vereador: 49.138 válidos, 410 brancos, 532 nulos, 17 vagas, quociente 2.890; prefeito: 48.751 válidos, 466 brancos, 863 nulos.

## Cruzamentos da página

- prefeito 2024 x vereadores (quem teve mais votos);
- eleito por média com menos votos x suplente com mais votos (ex.: Rodrigo Brasil, 649, eleito por média; Evilson Santos, 880, suplente);
- senador mais votado em Pinheiro em 2026 (Fufuca, 20.040) x prefeito eleito em 2024 (18.392);
- os 33 perfis de `/vereadores/` com votos de 2020 e 2024;
- top 5 por cargo em Pinheiro em 2026 (`parlamentar_ma`);
- emendas especiais (Transferegov), IBGE (população 2022, PIB 2021/2022) e CNES (20 estabelecimentos, 14 SUS).

## Atualizar

O coletor é `scripts/coletar_eleicoes_tse.py`: lê os dois JSON oficiais do TSE (por padrão os de 2024), percorre `carg[].agr[].par[].cand[]` (vap, pvap, st, e, sqcand, vs) e os totais (`e`, `v`, `s`) e gera SQL `INSERT ... ON CONFLICT DO UPDATE` para `eleicao_candidato` e `eleicao_totais` (além de `--entrada` para JSONs baixados e `--sqlite` para testar numa cópia local). Para 2024 os dados já estão no D1. A API é somente leitura e cacheia 5 minutos; a tabela "Câmara atual x eleições" parte de `autores` (um perfil por autor), sem a duplicação antiga de Zé Filho.

Teste do coletor em 02/01/2027: compilou e gerou SQL a partir de JSON sintético com o mesmo formato do TSE; a execução contra o TSE depende de rede (o bash do ambiente não tem internet).
