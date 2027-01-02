# Fontes externas — situação em 02/01/2027

Fontes aprovadas pelo dono em 01/01/2027. Regra: confirmar sempre na fonte, ler antes de afirmar e não estourar o teto do D1 (leituras e escritas em bloco pequeno).

## O que o Retrato Cidadão já usava

O repositório arquivado `tecnocivismo/retrato-cidadao` consultava a **Plataforma Municipal** (`plataformamunicipal.com.br/api/v1/municipios/2108603`) por um proxy somente-GET fixo, com cache de 5 min. É a mesma origem que o `/api/indicadores` do Entende Pinheiro já usa — portanto **não foi duplicada**: indicadores sociais, saúde e finanças continuam vindo de lá. O único indicador simulado (`cobertura_esf`) segue omitido.

## Confirmado e gravado no D1 hoje

| Fonte | O que entrou | Onde |
| --- | --- | --- |
| TSE/TRE-MA (resultados 2024) | 205 candidatos (8 prefeito, 197 vereador) e 2 linhas de totais | `eleicao_candidato`, `eleicao_totais` |
| IBGE (API de agregados) | População residente Censo 2022: 84.621; PIB a preços correntes 2021: R$ 1.039.933 mil; 2022: R$ 1.185.383 mil | `municipio_indicador` |
| CNES/DataSUS (API de dados abertos da Saúde) | 20 estabelecimentos de saúde em Pinheiro (código CNES 210860), sendo 14 com atendimento SUS | `saude_cnes` |
| Transferegov — Transferências Especiais | 5 planos de ação para o município (id_beneficiario 6188): Fufuca 2021 (R$ 1,5 mi) e 2026 (R$ 1.4925 mi), Fábio Macedo 2025 (R$ 990 mil), Eliziane Gama 2026 (R$ 1.4925 mi custeio + R$ 1.4925 mi investimento); 4 ficaram em `emendas_parlamentares_ma` (o de investimento da Eliziane tem o mesmo número do de custeio e o UNIQUE o ignorou) | `emendas_parlamentares_ma` |

URLs conferidas: `servicodados.ibge.gov.br/api/v3/agregados/4714/...` e `/5938/...`; `apidadosabertos.saude.gov.br/cnes/estabelecimentos?codigo_municipio=210860`; `api-publica.transferegov.gestao.gov.br/especiais/...` (data de atualização 01/01/2027).

Coletor reproduzível do TSE: `scripts/coletar_eleicoes_tse.py` (lê os dois JSON oficiais de 2024 e gera SQL `ON CONFLICT DO UPDATE` para `eleicao_candidato` e `eleicao_totais`; aceita `--entrada` com JSONs baixados e `--sqlite` para testar local).

## Fontes conferidas na web em 02/01/2027 (usadas nas páginas novas)

- **Prefeitura de Pinheiro — Fale conosco**: https://pinheiro.ma.gov.br/fale-conosco (atendimento@pinheiro.ma.gov.br; (98) 92005-3320; Praça José Sarney – Av. Getúlio Vargas, Centro; seg–sex 8h–14h; Instagram @prefeituradepinheiro; e-SIC esic@pinheiro.ma.gov.br; Ouvidoria ouvidoria@pinheiro.ma.gov.br e (98) 98812-3937). Virou a página `/secretarias/`.
- **Secretaria Municipal da Fazenda**: https://fazenda.pinheiro.ma.gov.br/ e `/contato` (Av. Getúlio Vargas 770; atendimento seg–sex 8h–14h; WhatsApp/telefone (98) 98917-8536; tributos@pinheiro.ma.gov.br; serviços de 2ª via de IPTU, certidão negativa, NFS-e, consulta de débitos, agendamento e processo on-line; aviso de DTE até 28/02/2027).
- **Estrutura do Governo Municipal**: Diário Oficial de Pinheiro nº 0163, de 18/11/2026 — tabela `orgao_dirigente` (27 linhas: Prefeito, Vice, Gabinete, Procuradoria-Geral, Ouvidoria-Geral e 22 secretarias com titulares). Virou `/secretarias/` e `/estrutura-administrativa/`.
- **Portal da Transparência**: link "Lei de Estrutura Administrativa" (`index.php?class=embed&key=131`) — a página é um embed e não devolveu o texto do documento na leitura; o link fica citado como documento oficial sem reproduzir o conteúdo.
- **Canais da cidade (blogs, TV, rádios)**: lista conferida em busca pública (guia de mídia, Sistema Pericumã, Tudo Rádio, portal BSD, Wikipédia) e publicada em `/canais-da-cidade/` com aviso de que o site não tem vínculo com os veículos.

## Ainda não confirmado (bloqueios)

- **CNJ DataJud (TJMA)**: a API pública `api-publica.datajud.cnj.jus.br/api_publica_tjma/_search` exige `POST` com cabeçalho `Authorization: APIKey …` (chave pública na wiki do CNJ). Neste ambiente o leitor de páginas só faz `GET`, o catálogo de APIs não tem DataJud e o bash não tem internet: não há rota de `POST` aqui. Fica para um coletor com `POST` (script local/Worker); nada gravado.
- **Portal da Transparência federal**: exige chave de API própria (`api.portaldatransparencia.gov.br`) e não há rota de POST/API key aqui; o Transferegov aberto cobriu as transferências especiais. Faltam convênios (SICONV) — baixar do conjunto de dados aberto quando rodar o coletor.
- **INEP (Censo Escolar)**: sem endpoint REST simples; os microdados são arquivos grandes. Usar o portal de dados abertos no próximo passo; nada gravado.
- **Portal da Transparência do Maranhão**: página de repasses estaduais sem API pública documentada; precisa de leitura por navegador.
- **MPMA/TJMA (Diário da Justiça)**: consulta pública por data; sem endpoint estável. Fica para o coletor com navegador.

## Regras de escrita

- Toda coleta futura entra em bloco ≤ 500 linhas por chamada, com `INSERT OR IGNORE`/`ON CONFLICT` e a URL da fonte na linha.
- Nunca gravar CPF, e-mail ou telefone de pessoa física; CNES entrou sem os contatos do estabelecimento.
- Triagem (`triagem`) e pautas internas nunca vão para API, MCP ou página pública.
