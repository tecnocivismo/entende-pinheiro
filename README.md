<div align="center">

<img src="static/brand/escudo.svg" alt="Entende Pinheiro" width="96">

# Entende Pinheiro

**Leis, Câmara, Diário Oficial e Prefeitura de Pinheiro (MA), em linguagem simples.**

[**Ver o site**](https://pinheiro.tecnocivismo.com.br/) · [Câmara](https://pinheiro.tecnocivismo.com.br/camara/) · [Leis](https://pinheiro.tecnocivismo.com.br/normas/) · [Diário Oficial](https://pinheiro.tecnocivismo.com.br/diario/) · [Contas](https://pinheiro.tecnocivismo.com.br/contas/)

</div>

---

> **Site independente: não é órgão oficial** da Prefeitura, da Câmara Municipal nem do Diário Oficial de Pinheiro. Cada página aponta a fonte oficial.

Site estático em **Hugo** no **Cloudflare Pages**, lendo o banco D1 `pinheiro-dados`; os PDFs oficiais ficam no Cloudflare R2. Tem normas (por ano, por tipo e busca), Câmara (sessões, proposições, vereadores, votações, estatísticas), Diário Oficial do Executivo e da Câmara, Prefeitura (ações, contratos, obras, TCE, transparência), contas (orçamento 2027, Quanto eu pago, indicadores, emendas) e newsletter.

## Documentação

- [ARQUITETURA.md](docs/ARQUITETURA.md) — como o site é feito: pastas, tabelas do D1, APIs, scripts, tema e marca, como atualizar e publicar
- [PENDENCIAS.md](docs/PENDENCIAS.md) — o que o site tem hoje, o que está em aberto e o que adicionar depois, em ordem de utilidade
- [CARDS.md](docs/CARDS.md) — cards para redes (Story/Status 9:16 e X 16:9): JSON, gerador em `scripts/gerar_cards.py` e página `/cards/`
- [DIARIO.md](docs/DIARIO.md) — Diário Oficial no D1: tabelas, scripts e vínculo ato ↔ norma
- [MIGRACAO-SITES-ANTIGOS.md](docs/MIGRACAO-SITES-ANTIGOS.md) — o que cada repositório antigo tinha, para onde foi e o que ficou de fora
