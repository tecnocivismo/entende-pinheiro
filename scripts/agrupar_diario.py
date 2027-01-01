#!/usr/bin/env python3
"""Agrupa os atos de cada edição do Diário Oficial por tipo (leis, decretos, portarias,
contratos e extratos, avisos e editais, atos oficiais e outros), com contagem e índice.

Dois modos:
  python3 scripts/agrupar_diario.py content/diario      reescreve as páginas ed-*.md já geradas
  (importado)  agrupar_blocos(blocos)                    usado por gerar_paginas_diario.py
"""

from __future__ import annotations

import html
import os
import re
import sys

GRUPOS = [
    ("leis", "Leis e decretos legislativos"),
    ("decretos", "Decretos"),
    ("portarias", "Portarias"),
    ("contratos", "Contratos, extratos e termos"),
    ("avisos", "Avisos e editais"),
    ("atos", "Atos oficiais e outros"),
]

GRUPO_NOME = dict(GRUPOS)


def grupo_do_tipo(tipo: str) -> str:
    t = (tipo or "").strip().upper()
    if t in ("LEI", "LEI ORGÂNICA", "LEI ORGANICA", "LEI COMPLEMENTAR", "DECRETO LEGISLATIVO",
             "TERMO DE SANÇÃO", "TERMO DE SANCÃO", "REGULAMENTO", "INSTRUÇÃO NORMATIVA"):
        return "leis"
    if t.startswith("LEI ") or t.startswith("LEI-"):
        return "leis"
    if t == "DECRETO" or t.startswith("DECRETO ") and "LEGISLATIVO" not in t:
        return "decretos"
    if t.startswith("PORTARIA"):
        return "portarias"
    if t in ("EXTRATO", "CONTRATO", "ATA") or t.startswith("EXTRATO") or t.startswith("CONTRATO") \
            or (t.startswith("TERMO") and t not in ("TERMO DE POSSE", "TERMO DE SANÇÃO", "TERMO DE SANCÃO")):
        return "contratos"
    if t in ("AVISO", "EDITAL", "CONVOCAÇÃO", "CONVOCACAO", "ERRATA", "RETIFICAÇÃO", "RETIFICACAO") \
            or t.startswith("AVISO ") or t.startswith("EDITAL "):
        return "avisos"
    return "atos"


TAG_RE = re.compile(r'<span class="tag">(.*?)</span>', re.S)


def agrupar_blocos(blocos: list[str]) -> list[str]:
    """Recebe blocos HTML de ato (na ordem da edição) e devolve o índice + os grupos."""
    if not blocos:
        return []
    por_grupo: dict[str, list[str]] = {g: [] for g, _ in GRUPOS}
    for b in blocos:
        m = TAG_RE.search(b)
        tipo = html.unescape(m.group(1)) if m else ""
        por_grupo[grupo_do_tipo(tipo)].append(b)
    toc = ['<nav class="diario-toc" aria-label="Nesta edição">']
    for g, nome in GRUPOS:
        if por_grupo[g]:
            n = len(por_grupo[g])
            toc.append(f'<a href="#g-{g}">{html.escape(nome)} <b>{n}</b></a>')
    toc.append("</nav>")
    partes = ["\n".join(toc)]
    for g, nome in GRUPOS:
        if not por_grupo[g]:
            continue
        n = len(por_grupo[g])
        rotulo = "ato" if n == 1 else "atos"
        partes.append(f'<section class="ato-grupo" id="g-{g}">')
        partes.append(f'<div class="grupo-head"><h2>{html.escape(nome)}</h2><span class="gnum">{n} {rotulo}</span></div>')
        partes.extend(por_grupo[g])
        partes.append("</section>")
    return partes


BLOCO_RE = re.compile(r'<div class="ato-bloco" id="ato-\d+">.*?</div>', re.S)


def agrupar_arquivo(caminho: str) -> bool:
    txt = open(caminho, encoding="utf-8").read()
    if "ato-grupo" in txt:
        return False
    blocos = BLOCO_RE.findall(txt)
    if not blocos:
        return False
    inicio = txt.index(blocos[0])
    fim = txt.rindex(blocos[-1]) + len(blocos[-1])
    novos = agrupar_blocos(blocos)
    txt = txt[:inicio] + "\n".join(novos) + txt[fim:]
    open(caminho, "w", encoding="utf-8").write(txt)
    return True


def main() -> int:
    pasta = sys.argv[1] if len(sys.argv) > 1 else "content/diario"
    n = 0
    for f in sorted(os.listdir(pasta)):
        if f.startswith("ed-") and f.endswith(".md"):
            if agrupar_arquivo(os.path.join(pasta, f)):
                n += 1
    print(f"edições agrupadas: {n}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
