---
title: "Estatísticas da Câmara"
layout: "estatisticas"
lead: "Os números da Câmara Municipal de Pinheiro: o que os vereadores propõem, por tema, lugar, ano e autor; quem comparece às sessões; como os partidos votam."
description: "Estatísticas da Câmara Municipal de Pinheiro (MA): proposições por tema, ano, local e autor, presença dos vereadores, votações por partido, sessões e normas."
---

Esta página é desenhada a partir do banco de dados que alimenta o site (`pinheiro-dados`, no Cloudflare D1), o mesmo que gera as listas de sessões, proposições, vereadores e normas. Nada é digitado à mão aqui: cada número sai de uma contagem feita na hora em `/api/estatisticas`, e quem quiser conferir pode abrir o endereço.

**O que os dados cobrem.** Sessões de 2023 a 2026 (a Câmara está em recesso até 02/02/2027), proposições de 2002 a 2026, presenças registradas em cada sessão, votações nominais e as normas reunidas no acervo. Os totais mudam quando a coleta semanal da Câmara entra no banco.

**Ressalvas que importam.**

- Tema, objeto e local de cada proposição são classificados automaticamente a partir da ementa. Pode haver erro, e grafias parecidas do mesmo lugar (com e sem acento, por exemplo) foram juntadas no cruzamento por local.
- A situação "não informada" domina as indicações: o sistema da Câmara não registra o andamento de todas. "Aprovada" é o que consta como aprovado no sistema.
- A presença de cada vereador é contada sobre todas as sessões registradas, inclusive as de antes do mandato dele. O percentual é um retrato geral, não uma medida de falta.
- Nos votos por partido, cada vereador entra com o partido mais recente do registro, não com a filiação na data do voto.
- Gastos, contratos e empenhos por secretaria ou fornecedor **não** aparecem aqui: o banco da Câmara não guarda essas tabelas. Os dados financeiros do município estão em [Indicadores](/indicadores/) e no [Portal da Transparência](https://pinheiro.ma.gov.br/transparencia).
