#!/usr/bin/env python3
"""Gera as páginas do Diário Oficial para o site (Hugo) a partir das edições e atos.

Entrada:
  --edicoes   JSON do PocketBase (diario_oficial) ou export do D1 no mesmo formato
  --atos      JSON do PocketBase (diario_atos)   ou export do D1 no mesmo formato
  --links     (opcional) JSON de vínculos ato↔norma gerado por vincular_atos_normas.py (--links-json)
  --out       pasta de saída (padrão content/diario)
  --data      (opcional) grava o resumo em data/diario.json (padrão data/diario.json)

Escreve:
  content/diario/ed-<categoria>-<numero>.md   uma página por edição, com os atos em HTML
  data/diario.json                            contagem e lista das edições para home/outras páginas

Não toca em content/diario/_index.md (o texto editorial da seção fica como está).
"""

from __future__ import annotations


_ICONE_PDF = (
    '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" '
    'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M10 12h5M10 15h5M10 18h3"/></svg>'
)


def link_pdf(href: str, rotulo: str) -> str:
    """Link de PDF como ícone de documento; o texto vai para aria-label/title."""
    return (
        f'<a class="doc-pdf" href="{href}" target="_blank" rel="noopener" '
        f'aria-label="{rotulo}" title="{rotulo}">{_ICONE_PDF}</a>'
    )

import argparse
import datetime as dt
import html
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import diario_comum as dc  # noqa: E402

RELACAO_TEXTO = {
    "publica": "Publicada também como",
    "regulamenta": "Regulamenta",
    "revoga": "Revoga",
    "altera": "Altera",
    "cita": "Cita",
}


def yaml_str(valor: str) -> str:
    return json.dumps(dc.s(valor), ensure_ascii=False)


def data_br(iso: str) -> str:
    try:
        return dt.date.fromisoformat(iso[:10]).strftime("%d/%m/%Y")
    except ValueError:
        return iso


def html_texto(texto: str) -> str:
    return html.escape(texto or "", quote=True).replace("\r\n", "\n").replace("\n", "<br>")


def bloco_ato(ato: dict, links: list[dict]) -> str:
    tag = html.escape(ato["tipo"] or "ATO")
    titulo = html.escape(ato["titulo"] or ato["numero_ato"] or "Ato")
    partes = [f'<div class="ato-bloco" id="ato-{ato["ordem"] or 0}">',
              f'<span class="tag">{tag}</span>',
              f"<h3>{titulo}</h3>"]
    meta = []
    if ato["orgao"]:
        meta.append(html.escape(ato["orgao"]))
    if ato["pagina"] is not None:
        meta.append(f"p. {ato['pagina']}")
    if meta:
        partes.append(f'<p class="org">{" · ".join(meta)}</p>')
    partes.append(f'<p class="txt">{html_texto(ato["texto"])}</p>')
    if links:
        itens = []
        for l in links:
            itens.append(f'{RELACAO_TEXTO.get(l["relacao"], "Cita")}: <a href="{html.escape(l["url"])}">{html.escape(l["rotulo"])}</a>')
        partes.append(f'<p class="fonte">{" · ".join(itens)}</p>')
    partes.append("</div>")
    return "\n".join(partes)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--edicoes", required=True)
    ap.add_argument("--atos", required=True)
    ap.add_argument("--links")
    ap.add_argument("--out", default="content/diario")
    ap.add_argument("--data", default="data/diario.json")
    ap.add_argument("--limpar", action="store_true", help="apaga as páginas ed-*.md antigas da pasta antes de gerar")
    args = ap.parse_args()

    edicoes = [dc.normaliza_edicao(r) for r in dc.ler_lista(args.edicoes)]
    atos = [dc.normaliza_ato(r) for r in dc.ler_lista(args.atos)]
    links_por_chave: dict = {}
    if args.links and os.path.exists(args.links):
        for l in dc.ler_lista(args.links):
            k = (l.get("categoria"), l.get("numero_edicao"), l.get("volume") or "", l.get("ordem"))
            links_por_chave.setdefault(k, []).append(l)

    vistos, edicoes_validas = set(), []
    for e in edicoes:
        if not e["numero"] or not e["data"]:
            continue
        k = dc.chave_edicao(e["categoria"], e["numero"], e["volume"])
        if k in vistos:
            continue
        vistos.add(k)
        edicoes_validas.append(e)

    por_edicao: dict = {}
    sem_edicao = 0
    for a in atos:
        e = dc.resolver_edicao(a, edicoes_validas)
        if e is None or a["ordem"] is None:
            sem_edicao += 1
            continue
        k = dc.chave_edicao(e["categoria"], e["numero"], e["volume"])
        por_edicao.setdefault(k, []).append(a)

    os.makedirs(args.out, exist_ok=True)
    if args.limpar:
        for nome in os.listdir(args.out):
            if nome.startswith("ed-") and nome.endswith(".md"):
                os.remove(os.path.join(args.out, nome))

    geradas, resumo = 0, []
    for e in sorted(edicoes_validas, key=lambda x: (x["data"], x["categoria"], x["numero"])):
        k = dc.chave_edicao(e["categoria"], e["numero"], e["volume"])
        atos_ed = sorted(por_edicao.get(k, []), key=lambda a: a["ordem"])
        slug = dc.slug_edicao(e["categoria"], e["numero"])
        titulo = f"Diário Oficial nº {e['numero']}"
        categoria_label = "Executivo" if e["categoria"] == "EXECUTIVO" else "Legislativo (Câmara)"
        descricao = f"Diário Oficial nº {e['numero']} de {data_br(e['data'])} — {categoria_label}: {len(atos_ed)} atos."
        fm = [
            "---",
            f"title: {yaml_str(titulo)}",
            f"date: {e['data']}T00:00:00-03:00",
            f"numero: {yaml_str(e['numero'])}",
            f"volume: {yaml_str(e['volume'])}",
            f"categoria: {yaml_str(e['categoria'])}",
            f"categoria_label: {yaml_str(categoria_label)}",
            f"data_fmt: {yaml_str(data_br(e['data']))}",
            f"url_pdf: {yaml_str(e['url_pdf'])}",
            f"arquivo: {yaml_str(e['arquivo'])}",
            f"n_atos: {len(atos_ed)}",
            f"description: {yaml_str(descricao)}",
            "---",
        ]
        corpo = []
        if atos_ed:
            blocos = []
            for a in atos_ed:
                links = links_por_chave.get((e["categoria"], e["numero"], e["volume"], a["ordem"]), [])
                blocos.append(bloco_ato(a, links))
            try:
                import agrupar_diario
                corpo.extend(agrupar_diario.agrupar_blocos(blocos))
            except Exception:  # noqa: BLE001
                corpo.extend(blocos)
        else:
            corpo.append('<p class="vazio">Esta edição não tem atos registrados no acervo.</p>')
        if e["url_pdf"]:
            corpo.append(f'<p class="ed-voltar">{link_pdf(html.escape(e["url_pdf"]), "PDF oficial da edição")}</p>')
        caminho = os.path.join(args.out, slug + ".md")
        open(caminho, "w", encoding="utf-8").write("\n".join(fm) + "\n\n" + "\n".join(corpo) + "\n")
        geradas += 1
        resumo.append({
            "slug": slug, "numero": e["numero"], "categoria": e["categoria"], "volume": e["volume"],
            "data": e["data"], "n_atos": len(atos_ed), "url_pdf": e["url_pdf"],
        })

    resumo.sort(key=lambda x: x["data"], reverse=True)
    if args.data:
        os.makedirs(os.path.dirname(args.data) or ".", exist_ok=True)
        open(args.data, "w", encoding="utf-8").write(json.dumps({
            "gerado_em": dt.datetime.now().isoformat(timespec="seconds"),
            "n_edicoes": len(resumo),
            "n_atos": sum(x["n_atos"] for x in resumo),
            "edicoes": resumo,
        }, ensure_ascii=False, indent=1))

    print(json.dumps({
        "paginas_geradas": geradas,
        "atos_sem_edicao": sem_edicao,
        "out": args.out,
        "data": args.data,
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
