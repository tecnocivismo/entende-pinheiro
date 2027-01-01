<div align="center">

<img src="static/brand/escudo.svg" alt="entende-pinheiro" width="96">

# entende-pinheiro

**Leis, Câmara, Diário Oficial e problemas do povo de Pinheiro (MA), em linguagem simples.**

</div>

---

> **Site independente: não é órgão oficial** da Prefeitura, da Câmara Municipal nem do Diário Oficial de Pinheiro. Cada página aponta a fonte oficial.

Este repositório é a parte estática do site novo (Hugo + Cloudflare Pages): marca, tema, menu, páginas editoriais e os blocos vazios das seções que vão receber dados. **Nada aqui foi publicado no domínio ainda** e nenhum dado foi copiado do D1 ou do PocketBase.

## O que tem agora

- **Marca**: o escudo do brasão de Pinheiro (recortado da foto oficial, palmeira à direita) como logo e favicon — `static/brand/escudo.svg`, `favicon.ico`, `apple-touch-icon.png`.
- **Tema escuro** com a paleta do brasão (verde, amarelo, vermelho), tipografia Inter + Merriweather e cards — `static/css/estilo.css`.
- **Aviso de site independente** no topo e no rodapé de todas as páginas.
- **Menu**: Leis (`/normas/`) · Câmara (`/camara/`) · Prefeitura (`/prefeitos/`) · Diário Oficial (`/diario/`) · Problemas do povo (`/problemas/`) · Como ler (`/como-ler/`) · Newsletter (`/newsletter/`).
- **Prefeitos** (`/prefeitos/`): páginas de André Leão Costa Silva, João Luciano Silva Soares e Filadelfo Mendes Neto, com eleição, contas julgadas, leis e decretos do acervo, secretários e anúncios da Prefeitura.
- **Páginas estáticas**: Sobre (`/sobre/`, propósito e princípios com as referências), Como ler (`/como-ler/`, guia + glossário), Newsletter (`/newsletter/`, formulário ligado a `/api/newsletter`).
- **Blocos vazios** (sem dados) para Leis, Câmara (sessões, proposições, vereadores), Diário Oficial e Problemas do povo: cada um explica o que vai mostrar e diz "ainda sem dados carregados".
- **Functions**: `/api/newsletter` (lista General do Resend) e 7 testes em `tests/newsletter.test.cjs`.
- **Scripts do Diário** (para rodar depois, sem executar nada no D1 agora): `scripts/diario_para_d1.py`, `scripts/vincular_atos_normas.py`, `scripts/gerar_paginas_diario.py` e `migrations/0001_diario.sql`.

## Como funciona

Hugo lê `content/`, `layouts/` e `static/` e gera `public/`. As páginas de dados (normas, sessões, proposições, vereadores, Diário) serão escritas por scripts a partir do D1 `pinheiro-dados` (`wrangler.toml`, binding `DB`), repetindo a arquitetura do entende-leis. A busca e os endpoints `/api/...` também lerão do D1.

```bash
hugo --minify          # gera public/
node --test tests/newsletter.test.cjs
```

## Documentação

[Virada de 21:00 — o que este repo espera](docs/VIRADA-21H.md) · [Diário no D1 e os scripts](docs/DIARIO.md)
