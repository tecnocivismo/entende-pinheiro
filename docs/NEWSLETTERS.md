# Newsletter e arquivo de edições

> Em 02/01/2027. Complementa [ARQUITETURA.md](ARQUITETURA.md) e [PENDENCIAS.md](PENDENCIAS.md).

## O que é

A newsletter do Entende Pinheiro é o **resumo semanal da Câmara Municipal de Pinheiro**, em linguagem simples, enviado por e-mail toda sexta às 19:00 (America/Fortaleza) pela lista General do Resend, remetente `Entende Pinheiro <newsletter@newsletter.tecnocivismo.com.br>`. É o único e-mail fixo do público: a página `/newsletter/` fala só do resumo da Câmara (a Segunda de leitura é privada do Sivaldo e não aparece no site).

## Arquivo em pinheiro.tecnocivismo.com.br/newsletters/

O Resend não tem arquivo público: o "share email link" dele vale 48 h. O arquivo vive no próprio site, num arquivo do repositório, e o Cloudflare Pages publica a cada push.

| Caminho | Papel |
| --- | --- |
| `content/newsletters/_index.md` | Página da lista: `/newsletters/` |
| `content/newsletters/<AAAA-MM-DD>-<slug>.md` | Uma edição = uma página `/newsletters/<slug>/` |
| `layouts/newsletters/list.html` | Lista as edições, mais nova primeiro |
| `layouts/newsletters/single.html` | A edição: cabeçalho verde, olho em terracota, corpo e rodapé (links, aviso de site independente, chamada para assinar) |
| `static/css/newsletters.css` | Estilo do arquivo e da edição (carregado pelas duas layouts) |

Front matter de cada edição:

- `title` — assunto do e-mail (usado no título da aba e no rodapé);
- `titulo` — a manchete (h1 da página e chamada na lista);
- `kicker` — olho (ex.: "Câmara de Pinheiro — resumo da semana");
- `description` — o resumo curto que aparece na lista e na meta description;
- `date` — data da sessão (ordena a lista);
- `relatorio`, `relatorio_rotulo`, `nota` — links e a linha de fonte no rodapé;
- o corpo é HTML, igual ao CORPO do e-mail, com os links internos relativos (`/sessoes/`, `/quanto-eu-pago/`).

**Publicar uma edição:** criar o `.md` com o mesmo HTML do corpo do e-mail, commit na `main`, o Pages builda. O link para mandar no canal é `https://pinheiro.tecnocivismo.com.br/newsletters/<slug>/`.

Edições publicadas (em 02/01/2027):

1. `2026-12-29-3a-extraordinaria` — 3ª sessão extraordinária (29/12/2026): PL 020/2026 (Código Tributário, 2ª fase) e PL 023/2026 (abono da educação, 1ª fase). Texto da newsletter enviada em 01/01/2027 (teste).
