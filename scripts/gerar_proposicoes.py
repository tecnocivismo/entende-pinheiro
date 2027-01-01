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
                "chave": (r.get("sesssao_id"), r.get("materia_id")),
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
        slugs_vereador = {f[0-3] for f in os.listdir(pasta_vereadores) if f.endswith(".md") and f != "_index.md"}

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
            f"ano: {yq(ano