#!/usr/bin/env python3
"""Troca os links de PDF escritos por extenso ("PDF oficial ↗", "PDF do documento
oficial ↗" etc.) por um ícone de documento.

O ícone passa a ser o próprio link: clica e abre o PDF. O texto vai para
aria-label e title, então o leitor de tela e o toque longo continuam dizendo o
que é. Roda em todo content/**/*.md e pode rodar de novo sem efeito (pula o que
já virou ícone).

Uso: python3 scripts/links_pdf_icone.py [pasta]   (padrão: content)
"""

from __future__ import annotations

import pathlib
import re
import sys

ICONE = (
    '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" '
    'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M10 12h5M10 15h5M10 18h3"/></svg>'
)

ROTULOS = [
    "PDF do documento oficial",
    "PDF oficial da edição",
    "PDF oficial da norma",
    "PDF oficial",
]


def link_pdf(href: str, rotulo: str) -> str:
    return (
        f'<a class="doc-pdf" href="{href}" target="_blank" rel="noopener" '
        f'aria-label="{rotulo}" title="{rotulo}">{ICONE}</a>'
    )


PADRAO = re.compile(
    r'<a href="([^"]+)" target="_blank" rel="noopener">('
    + "|".join(re.escape(r) for r in ROTULOS)
    + r') ↗</a>'
)


def transforma(texto: str) -> tuple[str, int]:
    return PADRAO.subn(lambda m: link_pdf(m.group(1), m.group(2)), texto)


def main() -> int:
    raiz = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "content")
    total = 0
    arquivos = 0
    for caminho in sorted(raiz.rglob("*.md")):
        texto = caminho.read_text(encoding="utf-8")
        novo, n = transforma(texto)
        if n:
            caminho.write_text(novo, encoding="utf-8")
            total += n
            arquivos += 1
    print(f"{total} links trocados por ícone em {arquivos} arquivos")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
