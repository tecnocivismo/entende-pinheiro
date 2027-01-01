#!/usr/bin/env python3
"""Gera as páginas das proposições da Câmara a partir do camara.json (D1 pinheiro-dados).

Entrada: --data pasta com camara.json (o mesmo export do gerar_paginas_d1.py).
Saída (no --repo):
  content/proposicoes/<ident>.md             uma página por proposição
  content/proposicoes/por-tipo/<tipo>.md     índice por tipo (anos com contagem)
  content/proposicoes/por-tipo/<tipo>-<ano>.md  lista das proposições do tipo no ano
  content/proposicoes/por-tipo/_index.md     índice geral por tipo e ano

Cada página traz número, ano, tipo, ementa, autoria, situação, as sessões em que
foi pautada ou votada (com link) e o link do PDF oficial quando existe.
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
import html
import json
import os
import re
import unicodedata
from collections import Counter, defaultdict

PROP_TIPO_LABEL = {
    "indicacao": "Indicação",
    "mocao": "Moção",
    "requerimento": "Requerimento",
    "projeto_lei_ordinaria": "Projeto de Lei Ordinária",
    "projeto_lei_legislativo": "Projeto de Lei do Legislativo",
    "projeto_decreto_legislativo": "Projeto de Decreto Legislativo",
    "projeto_resolucao": "Projeto de Resolução",
    "emenda_lei_organica": "Emenda à Lei Orgânica",
    "emenda_projeto_lei_legislativo": "Emenda ao Projeto de Lei do Legislativo",
    "emenda_projeto_lei_ordinaria": "Emenda ao Projeto de Lei Ordinária",
    "prestacao_contas_executivo": "Prestação de Contas do Executivo",
}

TIPO_SLUG = {
    "indicacao": "indicacao",
    "mocao": "mocao",
    "requerimento": "requerimento",
    "projeto_lei_ordinaria": "projeto-lei-ordinaria",
    "projeto_lei_legislativo": "projeto-lei-legislativo",
    "projeto_decreto_legislativo": "projeto-decreto-legislativo",
    "projeto_resolucao": "projeto-resolucao",
    "emenda_lei_organica": "emenda-lei-organica",
    "emenda_projeto_lei_legislativo": "emenda-projeto-lei-legislativo",
    "emenda_projeto_lei_ordinaria": "emenda-projeto-lei-ordinaria",
    "prestacao_contas_executivo": "prestacao-contas-executivo",
}

ORDEM_TIPOS = [
    "indicacao", "mocao", "requerimento", "projeto_lei_ordinaria",
    "projeto_lei_legislativo", "projeto_decreto_legislativo", "projeto_resolucao",
    "emenda_lei_organica", "emenda_projeto_lei_legislativo",
    "emenda_projeto_lei_ordinaria", "prestacao_contas_executivo",
]

ESPACOS_RE = re.compile(r"\s+")


def s(v):
    return "" if v is None else str(v).strip()


def clean_ws(v):
    return ESPACOS_RE.sub(" ", s(v)).strip()


def yq(v):
    return json.dumps(s(v), ensure_ascii=False)


def slugify(v):
    v = unicodedata.normalize("NFKD", clean_ws(v).lower())
    v = "".join(ch for ch in v if not unicodedata.combining(ch))
    v = re.sub(r"[^a-z0-9]+", "-", v).strip("-")
    return v or "x"


def esc(v):
    return html.escape(s(v), quote=True)


LIMITE_EMENTA_D1 = 500
AUTOR_EXECUTIVO_ID = 142
AUTOR_EXECUTIVO_NOME = "Executivo Municipal"
AUTOR_EXECUTIVO_LABEL = "Poder Executivo"



def ementa_exibicao(v, limite=LIMITE_EMENTA_D1):
    """Ementa que o D1 guarda cortada no limite de 500 caracteres pode terminar no meio
    de uma palavra: corta na última palavra inteira e marca com …."""
    v = clean_ws(v)
    if not (limite - 20 <= len(v) <= limite):
        return v
    if re.search(r"[.!?…)][\"'”’]?$", v):
        return v
    pos = v.rfind(" ")
    if pos <= limite * 0.6:
        return v
    return v[:pos].rstrip(" ,;:.") + "…"


def plural(n, um, varios):
    return um if int(n or 0) == 1 else varios


def data_normalizada(v):
    """Data para ordem: AAAA-MM-DD; quando só há o ano, AAAA-01-01."""
    d = s(v)[:10]
    if len(d) == 4 and d.isdigit():
        return d + "-01-01"
    return d


def br(iso):
    iso = s(iso)[:10]
    if len(iso) == 10 and iso[4] == "-" and iso[7] == "-":
        return f"{iso[8:10]}/{iso[5:7]}/{iso[0:4]}"
    return iso


def situacao_classe(v):
    t = clean_ws(v).lower()
    if not t or t == "nao_informada":
        return "neutro"
    if "aprovad" in t:
        return "ok"
    if "ordem do dia" in t or "tramit" in t:
        return "ab"
    if "rejeitad" in t or "retirad" in t:
        return "rej"
    return "neutro"


def situacao_label(v):
    t = clean_ws(v)
    if not t or t.lower() == "nao_informada":
        return "Sem registro"
    return t


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", default="tmp/d1", help="pasta com camara.json")
    ap.add_argument("--repo", default=".", help="raiz do repositório entende-pinheiro")
    ap.add_argument("--pdf-base", default="https://pub-3eda2201bb394590866d3cf4542e982c.r2.dev/documentos")
    args = ap.parse_args()

    with open(os.path.join(args.data, "camara.json"), encoding="utf-8") as fh:
        camara = json.load(fh)

    props = camara.get("proposicoes", [])
    autores = {a["id"]: a["nome"] for a in camara.get("autores", [])}
    autores_por_prop = defaultdict(list)
    for pa in camara.get("proposicao_autor", []):
        aid = pa.get("autor_id")
        nome = autores.get(aid)
        if aid == AUTOR_EXECUTIVO_ID or (nome and clean_ws(nome).lower() == AUTOR_EXECUTIVO_NOME.lower()):
            nome = AUTOR_EXECUTIVO_LABEL
        if nome and nome not in autores_por_prop[pa.get("proposicao_id")]:
            autores_por_prop[pa.get("proposicao_id")].append(nome)

    sessoes = {x["id"]: x for x in camara.get("sessao", [])}
    materias = {m["id"]: m for m in camara.get("materia", [])}
    mp = defaultdict(set)
    for r in camara.get("materia_proposicao", []):
        if r.get("proposicao_id") and r.get("materia_id"):
            mp[r["materia_id"]].add(r["proposicao_id"])

    def sessao_slug(se):
        data = s(se.get("data"))[:10]
        return f"{data}-{slugify(s(se.get('tipo')))}-{int(se.get('numero') or 0):03d}"

    def sessao_titulo(se):
        data = s(se.get("data"))[:10]
        return f"Sessão {s(se.get('tipo'))} {se.get('numero')}/{data[:4]}".strip()

    pautas_por_prop = defaultdict(list)
    for r in camara.get("pauta", []):
        se = sessoes.get(r.get("sessao_id"))
        if not se:
            continue
        for pid in mp.get(r.get("materia_id"), ()):
            pautas_por_prop[pid].append({
                "sessao": se, "secao": s(r.get("secao")),
                "chave": (r.get("sessao_id"), r.get("materia_id")),
            })
    votos_por_prop = defaultdict(list)
    for v in camara.get("votacao", []):
        se = sessoes.get(v.get("sessao_id"))
        if not se:
            continue
        for pid in mp.get(v.get("materia_id"), ()):
            votos_por_prop[pid].append({"sessao": se, "votacao": v})

    pasta_vereadores = os.path.join(args.repo, "content", "vereadores")
    slugs_vereador = set()
    if os.path.isdir(pasta_vereadores):
        slugs_vereador = {f[:-3] for f in os.listdir(pasta_vereadores) if f.endswith(".md") and f != "_index.md"}

    destino = os.path.join(args.repo, "content", "proposicoes")
    os.makedirs(destino, exist_ok=True)
    for f in os.listdir(destino):
        if f.endswith(".md") and f != "_index.md":
            os.remove(os.path.join(destino, f))

    por_tipo_ano = defaultdict(list)
    geradas = 0
    for p in props:
        pid = p["id"]
        tipo = s(p.get("tipo")) or "outro"
        tipo_label = PROP_TIPO_LABEL.get(tipo, tipo.replace("_", " ").title())
        numero = s(p.get("numero"))
        ano = s(p.get("ano"))
        ident = s(p.get("identificacao")) or f"{tipo_label} {numero}/{ano}".strip()
        slug = slugify(ident)
        ementa_bruta = clean_ws(p.get("ementa"))
        ementa = ementa_exibicao(ementa_bruta) or "Sem ementa registrada."
        sit_lbl = situacao_label(p.get("situacao"))
        sit_cls = situacao_classe(p.get("situacao"))
        autores_p = autores_por_prop.get(pid, [])
        autores_html = []
        autores_txt = []
        for nome in autores_p:
            autores_txt.append(nome)
            vs = slugify(nome)
            if vs in slugs_vereador:
                autores_html.append(f'<a href="/vereadores/{vs}/">{esc(nome)}</a>')
            else:
                autores_html.append(esc(nome))
        autores_str = ", ".join(autores_txt) if autores_txt else "Sem autoria registrada"
        autores_html_str = ", ".join(autores_html) if autores_html else "Sem autoria registrada"

        pdf = s(p.get("arquivo_pdf"))
        pdf_url = f"{args.pdf_base.rstrip('/')}/{pdf.lstrip('/')}" if pdf else ""

        titulo = f"{tipo_label} {numero}/{ano}".strip() if numero else ident

        fm = [
            "---",
            f"title: {yq(titulo)}",
            f"identificacao: {yq(ident)}",
            f"ordem: {pid}",
            f"tipo_prop: {yq(TIPO_SLUG.get(tipo, slugify(tipo)))}",
            f"tipo_label: {yq(tipo_label)}",
            f"numero: {yq(numero)}",
            f"ano: {yq(ano)}",
            f"situacao_label: {yq(sit_lbl)}",
            f"situacao_classe: {yq(sit_cls)}",
            f"autores_txt: {yq(autores_str)}",
            f"pdf_url: {yq(pdf_url)}",
            f"ementa: {yq(ementa)}",
            f"description: {yq(f'{ident} — {ementa}')[:1500]}",
            "---",
            "",
        ]

        corpo = ['<div class="ficha"><dl>']
        corpo.append(f'<dt>Autoria</dt><dd>{autores_html_str}</dd>')
        corpo.append(f'<dt>Ano</dt><dd>{esc(ano or "—")}</dd>')
        corpo.append(f'<dt>Tipo</dt><dd>{esc(tipo_label)}</dd>')
        corpo.append(f'<dt>Situação</dt><dd>{esc(sit_lbl)}</dd>')

        # Sessões (pauta e votação)
        vistas = {}
        for item in pautas_por_prop.get(pid, []):
            se = item["sessao"]
            chave = se["id"]
            if chave not in vistas:
                vistas[chave] = {"sessao": se, "secoes": [], "votos": []}
            if item["secao"] and item["secao"] not in vistas[chave]["secoes"]:
                vistas[chave]["secoes"].append(item["secao"])
        for item in votos_por_prop.get(pid, []):
            se = item["sessao"]
            chave = se["id"]
            if chave not in vistas:
                vistas[chave] = {"sessao": se, "secoes": [], "votos": []}
            v = item["votacao"]
            res = s(v.get("resultado")) or "Sem resultado"
            abst = v.get('abstencoes') or 0
            det = f"{res} ({v.get('votos_favor') or 0} a favor, {v.get('votos_contra') or 0} contra, {abst} {plural(abst, 'abstenção', 'abstenções')})"
            vistas[chave]["votos"].append(det)

        if vistas:
            linhas = []
            for chave in sorted(vistas, key=lambda k: (data_normalizada(sessoes[k].get("data")), k)):
                it = vistas[chave]
                se = it["sessao"]
                url = f"/sessoes/{sessao_slug(se)}/"
                extra = []
                if it["secoes"]:
                    extra.append("pauta: " + ", ".join(it["secoes"]))
                if it["votos"]:
                    extra.append("votação: " + "; ".join(it["votos"]))
                det = (" · " + " · ".join(extra)) if extra else ""
                linhas.append(f'<a href="{url}">{esc(sessao_titulo(se))}</a> ({esc(br(se.get("data")))}){esc(det)}')
            corpo.append("<dt>Sessões</dt><dd>" + "<br>".join(linhas) + "</dd>")
        else:
            corpo.append('<dt>Sessões</dt><dd>Não há registro desta proposição em pauta ou votação no acervo.</dd>')

        if pdf_url:
            corpo.append(f'<dt>Documento</dt><dd>{link_pdf(esc(pdf_url), "PDF do documento oficial")}</dd>')
        else:
            corpo.append('<dt>Documento</dt><dd>Sem PDF no acervo.</dd>')

        obs = clean_ws(p.get("observacao")) if p.get("observacao") else ""
        if obs:
            corpo.append(f'<dt>Observação</dt><dd>{esc(obs)}</dd>')

        corpo.append("</dl></div>")
        corpo.append('<p class="ed-voltar"><a href="/proposicoes/">← Todas as proposições</a> · <a href="/camara/">Câmara Municipal</a> · <a href="/sessoes/">Sessões</a></p>')

        open(os.path.join(destino, slug + ".md"), "w", encoding="utf-8").write(
            "\n".join(fm) + "\n" + "\n".join(corpo) + "\n")
        geradas += 1
        por_tipo_ano[(tipo, ano)].append((titulo, slug, ementa, autores_str, sit_lbl, sit_cls))

    # índices por tipo e ano
    pasta_indice = os.path.join(destino, "por-tipo")
    os.makedirs(pasta_indice, exist_ok=True)
    for f in os.listdir(pasta_indice):
        if f.endswith(".md") and f != "_index.md":
            os.remove(os.path.join(pasta_indice, f))

    por_tipo = defaultdict(dict)
    for (tipo, ano), itens in por_tipo_ano.items():
        por_tipo[tipo][ano] = itens

    def rotulo_tipo(t):
        return PROP_TIPO_LABEL.get(t, t.replace("_", " ").title())

    contagem_tipo = Counter()
    for (tipo, ano), itens in por_tipo_ano.items():
        contagem_tipo[tipo] += len(itens)

    # página _index do por-tipo
    linhas = []
    for tipo in ORDEM_TIPOS + sorted(set(por_tipo) - set(ORDEM_TIPOS)):
        if tipo not in por_tipo:
            continue
        slug_t = TIPO_SLUG.get(tipo, slugify(tipo))
        anos = sorted(por_tipo[tipo].keys(), reverse=True)
        links_ano = " · ".join(
            f'<a href="/proposicoes/por-tipo/{slug_t}-{a}/">{a}</a> ({len(por_tipo[tipo][a])})' for a in anos)
        linhas.append(f'<li><a href="/proposicoes/por-tipo/{slug_t}/"><strong>{esc(rotulo_tipo(tipo))}</strong></a> — {contagem_tipo[tipo]} · {links_ano}</li>')
    aberto = ("---\n"
              'title: "Proposições por tipo e ano"\n'
              'layout: "proposicao-indice"\n'
              'type: "proposicoes"\n'
              'description: "Proposições da Câmara de Pinheiro agrupadas por tipo e ano, com contagem."\n'
              "---\n\n"
              '<ul class="plain-list">\n' + "\n".join(linhas) + "\n</ul>\n")
    open(os.path.join(pasta_indice, "_index.md"), "w", encoding="utf-8").write(aberto)

    for tipo, anos in por_tipo.items():
        slug_t = TIPO_SLUG.get(tipo, slugify(tipo))
        total = contagem_tipo[tipo]
        fm = ("---\n"
              f'title: {yq(rotulo_tipo(tipo))}\n'
              'layout: "proposicao-tipo"\n'
              'type: "proposicoes"\n'
              f'tipo_slug: {yq(slug_t)}\n'
              f'tipo_label: {yq(rotulo_tipo(tipo))}\n'
              f'total: {total}\n'
              f'description: {yq(f"Proposições do tipo {rotulo_tipo(tipo)} na Câmara de Pinheiro, por ano.")}\n'
              "---\n")
        open(os.path.join(pasta_indice, slug_t + ".md"), "w", encoding="utf-8").write(fm)
        for ano in sorted(anos.keys(), reverse=True):
            itens = sorted(anos[ano], key=lambda x: x[0])
            fm = ("---\n"
                  f'title: {yq(f"{rotulo_tipo(tipo)} — {ano}")}\n'
                  'layout: "proposicao-lista"\n'
                  'type: "proposicoes"\n'
                  f'tipo_slug: {yq(slug_t)}\n'
                  f'tipo_label: {yq(rotulo_tipo(tipo))}\n'
                  f'ano: {yq(ano)}\n'
                  f'total: {len(itens)}\n'
                  f'description: {yq(f"{rotulo_tipo(tipo)} de {ano} na Câmara de Pinheiro: {len(itens)} {plural(len(itens), "proposição", "proposições")}.")}\n'
                  "---\n")
            open(os.path.join(pasta_indice, f"{slug_t}-{ano}.md"), "w", encoding="utf-8").write(fm)

    print(json.dumps({"proposicoes": geradas, "tipos": len(por_tipo),
                      "listas_tipo_ano": sum(len(v) for v in por_tipo.values())}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
