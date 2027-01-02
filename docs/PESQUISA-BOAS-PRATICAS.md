# Boas práticas para sites de dados públicos — pesquisa e aplicação

Pesquisa feita em 02/01/2027 (documentos oficiais e guias públicos). Cada item diz o que foi lido e o que entrou no site nesta rodada.

## Fontes lidas

- datos.gob.es — *Guidance for the deployment of open data portals* (2025) e *How to present open data accessibly* (2024).
- OECD — *Effective Government Information Websites* (2023).
- White House/OMB — *Delivering a Digital-First Public Experience* (2023): mobile-first e experiência pública.
- AccessAbility Officer — *Making Open Data Portals Accessible* (2026): WCAG princípios POUR, busca/filtros acessíveis, tabelas com `caption` e cabeçalhos.
- Link Digital — *Why user experience is an essential component of open data portals* (2025): busca e descoberta, celular, metadados de atualização.
- Guia prático (ACM, 2024) de usabilidade de portais de dados abertos: performance < 4 s, responsivo, acessibilidade, dados compreensíveis.

## O que foi aplicado agora

1. **Tabelas acessíveis no celular** — `static/css/melhorias.css` e o script `eleicoes.js`: toda tabela tem `caption` visual, cabeçalho `th[scope=col]`, região com `tabindex=0` e `aria-label` para rolar no teclado; no celular as tabelas da página do vereador empilham em cartões em vez de cortar colunas.
2. **Foco visível e teclado** — foco de 3 px em links, botões, abas e regiões com rolagem; link “Pular para o conteúdo” com contraste no cabeçalho verde.
3. **Hierarquia e linguagem** — a página Eleições e a do vereador seguem a mesma estrutura (eyebrow, H1, lead, cartões, H2/H3, fontes e limites no fim), com linguagem de conversa e ressalvas onde o número pode enganar (voto de legenda, eleito por média x suplente).
4. **Metadados e descoberta** — `og:title/description`, `twitter:title/description`, `link rel=sitemap`, `robots.txt` já apontando o `sitemap.xml`; JSON-LD de WebSite, Legislation e Person nas páginas que já existiam.
5. **Fontes à vista** — cada bloco novo (eleições, IBGE, CNES, Transferegov) mostra a fonte e o ano; a página tem uma seção “Fontes e limites”.
6. **Desempenho** — a página Eleições carrega um único JSON cacheado por 5 minutos e monta o DOM com `textContent` (sem injeção de HTML); CSS extra tem ~4 KB.
7. **Impressão** — folha de estilo de impressão esconde cabeçalho/rodapé e abre tabelas.

## O que ainda vale fazer (fora desta rodada)

- Lazy-load de fontes do Google ou auto-hospedar Inter/Merriweather (hoje são o maior custo de rede).
- Busca com contagem anunciada em `aria-live` (o campo existe; falta o anúncio).
- Página 404 com sugestões de busca por assunto mais usadas.
- Dados abertos em CSV/JSON por página (o MCP público cobre parte disso).
