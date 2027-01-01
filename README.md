<div align="center">

<img src="static/brand/escudo.svg" alt="Entende Pinheiro" width="96">

# Entende Pinheiro

**Leis, Câmara, Diário Oficial e Prefeitura de Pinheiro (MA), em linguagem simples.**

[**Ver o site**](https://pinheiro.tecnocivismo.com.br/) · [Câmara](https://pinheiro.tecnocivismo.com.br/camara/) · [Leis](https://pinheiro.tecnocivismo.com.br/normas/) · [Diário Oficial](https://pinheiro.tecnocivismo.com.br/diario/) · [Contas](https://pinheiro.tecnocivismo.com.br/contas/)

</div>

---

> **Site independente: não é órgão oficial** da Prefeitura, da Câmara Municipal nem do Diário Oficial de Pinheiro. Cada página aponta a fonte oficial.

## O que tem no site

- **Leis e normas** com ementa, situação, texto e link do PDF oficial (índice por ano e por tipo e busca no texto)
- **Câmara**: sessões, proposições (por tipo e ano), vereadores (mandato, presença, votos) e estatísticas
- **Diário Oficial** do Executivo e do Legislativo, edição por edição, com os atos e o PDF oficial; e o **Diário da Câmara**
- **Prefeitura**: prefeitos, ações e anúncios (31 registros com fonte), contratos, obras, TCE e Portal da Transparência
- **Contas públicas**: Orçamento 2027, Quanto eu pago (ISS e alvará), indicadores, emendas e o guia do site da Fazenda
- **Newsletter**: resumo semanal da Câmara e artigo quinzenal (Resend, lista General)

## Tema e marca

Tema claro em papel e verde pinheiro: fundo `#F7F4EC`, superfícies `#FFFFFF`, bordas `#E3DDCF`, texto `#1C1F1D`, secundário `#5C6660`, verde `#1E4D33`, link `#1F6B45`, terracota `#B5533C` (só em aviso/alerta). CSS em `static/css/estilo.css` e `polimento.css`; marca em `static/brand/` (escudo do brasão recortado da foto oficial, og-card claro).

## Como funciona

Hugo gera o site a partir de `content/`; o Cloudflare Pages publica `public/` e roda as funções em `functions/api/` (leitura do D1 `pinheiro-dados`, binding `DB`). As páginas de dados são escritas pelos scripts Python a partir do D1. Build do Pages: `hugo --gc --minify`.

```bash
# regerar páginas a partir do D1
python3 scripts/exportar_d1.py --out tmp/d1
python3 scripts/gerar_paginas_d1.py --data tmp/d1 --repo .
python3 scripts/gerar_proposicoes.py --data tmp/d1 --repo .
python3 scripts/gerar_paginas_emendas.py --data tmp/d1 --repo .

# build e teste
hugo --gc --minify
node --test tests/newsletter.test.cjs
```

## Documentação

[Arquitetura](docs/ARQUITETURA.md) · [Migração dos sites antigos e pendências](docs/MIGRACAO-SITES-ANTIGOS.md) · [Diário no D1](docs/DIARIO.md) · [Virada de 21:00 (histórico)](docs/VIRADA-21H.md) · [Pendências e estado](docs/PENDENCIAS.md)
