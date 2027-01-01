#!/usr/bin/env python3
"""Gera a página /emendas/ (emendas parlamentares de 2026 de Pinheiro) a partir do D1.

Entrada: tmp/d1/emendas.json  {"emendas": [ {ano, autor, partido, tipo, forma_repasse,
numero, valor, valor_repassado, funcao, objeto, status, data, fonte, url_fonte}, ... ]}
Saída:   content/emendas/_index.md (HTML dentro do layout em layouts/emendas/list.html)

Os valores vêm da tabela emendas_parlamentares do D1 pinheiro-dados. A página é um
retrato estático: rode este script de novo quando a tabela mudar.
"""

from __future__ import annotations

import argparse
import html
import json
import os
from collections import defaultdict


def esc(v) -> str:
    return html.escape(str(v if v is not None else ""), quote=True)


def brl(v) -> str:
    if v is None or v == "":
        return ""
    n = float(v)
    s = f"{n:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return f"R$ {s}"


def data_br(iso) -> str:
    iso = str(iso or "")[:10]
    if len(iso) == 10 and iso[4] == "-":
        return f"{iso[8:10]}/{iso[5:7]}/{iso[0:4]}"
    return iso


def plural(n, um, varios):
    return um if int(n) == 1 else varios


def gerar(dados: dict, out_root: str) -> str:
    emendas = sorted(dados.get("emendas", []), key=lambda e: (str(e.get("tipo") or ""), str(e.get("autor") or ""), str(e.get("data") or "")))

    total_previsto = sum(float(e.get("valor") or 0) for e in emendas)
    total_repassado = sum(float(e.get("valor_repassado") or 0) for e in emendas)

    por_autor = defaultdict(lambda: {"emendas": 0, "valor": 0.0, "repassado": 0.0, "federal": 0, "estadual": 0, "partido": ""})
    for e in emendas:
        a = por_autor[e["autor"]]
        a["emendas"] += 1
        a["valor"] += float(e.get("valor") or 0)
        a["repassado"] += float(e.get("valor_repassado") or 0)
        if str(e.get("tipo")).lower() == "federal":
            a["federal"] += 1
        elif str(e.get("tipo")).lower() == "estadual":
            a["estadual"] += 1
        if e.get("partido"):
            a["partido"] = e["partido"]

    por_tipo = defaultdict(lambda: {"emendas": 0, "valor": 0.0, "repassado": 0.0})
    for e in emendas:
        t = por_tipo[e.get("tipo") or "Outra"]
        t["emendas"] += 1
        t["valor"] += float(e.get("valor") or 0)
        t["repassado"] += float(e.get("valor_repassado") or 0)

    fed = por_tipo.get("Federal", {"emendas": 0, "valor": 0.0, "repassado": 0.0})
    est = por_tipo.get("Estadual", {"emendas": 0, "valor": 0.0, "repassado": 0.0})

    fm = [
        "---",
        'title: "Emendas parlamentares 2026"',
        'lead: "As emendas parlamentares de 2026 destinadas a Pinheiro (MA): autor, valor, objeto, função, situação e a fonte de cada dado."',
        'description: "Emendas parlamentares de 2026 destinadas a Pinheiro (MA): autor, valor, objeto, função, situação de execução e fonte oficial."',
        "---",
        "",
    ]

    b = []
    b.append('<div class="toc" aria-label="Índice"><strong style="font-size:13px;">Nesta página</strong>')
    b.append("<ol>")
    b.append('<li><a href="#resumo">Em resumo</a></li>')
    b.append('<li><a href="#por-autor">Por autor</a></li>')
    b.append('<li><a href="#por-tipo">Por esfera</a></li>')
    b.append('<li><a href="#lista">Emenda por emenda</a></li>')
    b.append('<li><a href="#fontes">Fontes e o que falta</a></li>')
    b.append("</ol></div>")

    b.append('<section class="section" id="resumo"><div class="shell">')
    b.append('<p class="eyebrow">Os números</p>')
    b.append('<h2 class="section-title">Em resumo</h2>')
    b.append(f'<p class="section-sub">{len(emendas)} {plural(len(emendas), "emenda ou plano de ação", "emendas ou planos de ação")} de 2026 para Pinheiro (MA): {fed["emendas"]} {plural(fed["emendas"], "federal", "federais")} (emenda Pix) e {est["emendas"]} {plural(est["emendas"], "estadual", "estaduais")} (fundo a fundo).</p>')
    b.append('<div class="kpi-grid">')
    b.append(f'<div class="kpi"><div class="kpi-val">{brl(total_previsto)}</div><div class="kpi-label">Total previsto nas {len(emendas)} emendas</div></div>')
    b.append(f'<div class="kpi"><div class="kpi-val">{brl(total_repassado)}</div><div class="kpi-label">Repassado até o fechamento das fontes</div></div>')
    b.append(f'<div class="kpi"><div class="kpi-val">{brl(fed["valor"])}</div><div class="kpi-label">Federais previstas ({fed["emendas"]} {plural(fed["emendas"], "plano Pix", "planos Pix")})</div></div>')
    b.append(f'<div class="kpi"><div class="kpi-val">{brl(est["valor"])}</div><div class="kpi-label">Estadual prevista ({est["emendas"]} {plural(est["emendas"], "emenda", "emendas")})</div></div>')
    b.append("</div>")
    b.append('<p class="fonte">Fonte: Portal da Transparência da Prefeitura de Pinheiro e Transferegov (Transferências Especiais). Conferido em 01/01/2027.</p>')
    b.append("</div></section>")

    b.append('<section class="section" id="por-autor"><div class="shell">')
    b.append('<p class="eyebrow">Índice por autor</p>')
    b.append('<h2 class="section-title">Quem indicou e quanto</h2>')
    b.append('<div class="table-scroll" tabindex="0" role="region" aria-label="Emendas por autor">')
    b.append('<table class="data-table">')
    b.append('<thead><tr><th>Autor</th><th>Esfera</th><th style="text-align:right;">Emendas</th><th style="text-align:right;">Valor previsto</th><th style="text-align:right;">Repassado</th></tr></thead><tbody>')
    for autor, a in sorted(por_autor.items(), key=lambda kv: (-kv[1]["valor"], kv[0])):
        nome = autor + (f" ({a['partido']})" if a["partido"] else "")
        esferas = []
        if a["federal"]:
            esferas.append(f"{a['federal']} {plural(a['federal'], 'federal', 'federais')}")
        if a["estadual"]:
            esferas.append(f"{a['estadual']} {plural(a['estadual'], 'estadual', 'estaduais')}")
        b.append(f'<tr><td class="td-name">{esc(nome)}</td><td>{" e ".join(esferas)}</td><td class="td-val">{a["emendas"]}</td><td class="td-val">{brl(a["valor"])}</td><td class="td-val">{brl(a["repassado"])}</td></tr>')
    b.append(f'<tr><td class="td-name"><strong>Total</strong></td><td></td><td class="td-val"><strong>{len(emendas)}</strong></td><td class="td-val"><strong>{brl(total_previsto)}</strong></td><td class="td-val"><strong>{brl(total_repassado)}</strong></td></tr>')
    b.append("</tbody></table></div>")
    b.append("</div></section>")

    b.append('<section class="section" id="por-tipo"><div class="shell">')
    b.append('<p class="eyebrow">Por esfera</p>')
    b.append('<h2 class="section-title">Federais e estaduais</h2>')
    b.append('<div class="table-scroll" tabindex="0" role="region" aria-label="Emendas por esfera"><table class="data-table">')
    b.append('<thead><tr><th>Esfera</th><th style="text-align:right;">Emendas</th><th style="text-align:right;">Valor previsto</th><th style="text-align:right;">Repassado</th></tr></thead><tbody>')
    for nome in ("Federal", "Estadual"):
        if nome not in por_tipo:
            continue
        t = por_tipo[nome]
        b.append(f'<tr><td class="td-name">{esc(nome)}</td><td class="td-val">{t["emendas"]}</td><td class="td-val">{brl(t["valor"])}</td><td class="td-val">{brl(t["repassado"])}</td></tr>')
    b.append(f'<tr><td class="td-name"><strong>Total</strong></td><td class="td-val"><strong>{len(emendas)}</strong></td><td class="td-val"><strong>{brl(total_previsto)}</strong></td><td class="td-val"><strong>{brl(total_repassado)}</strong></td></tr>')
    b.append("</tbody></table></div>")
    b.append("</div></section>")

    b.append('<section class="section" id="lista"><div class="shell">')
    b.append('<p class="eyebrow">Emenda por emenda</p>')
    b.append('<h2 class="section-title">O que cada uma leva</h2>')
    for e in emendas:
        autor = e["autor"] + (f" ({e['partido']})" if e.get("partido") else "")
        b.append('<div class="ato-bloco">')
        b.append(f'<h3>{esc(e["numero"] or "")} — {esc(autor)}</h3>')
        b.append(f'<p class="org">{esc(e["tipo"])} · {esc(e.get("forma_repasse") or "")}</p>')
        s = f'<strong>Valor previsto:</strong> {brl(e.get("valor"))}'
        if e.get("valor_repassado") is not None:
            s += f' · <strong>Repassado:</strong> {brl(e.get("valor_repassado"))}'
        b.append(f"<p>{s}</p>")
        if e.get("funcao"):
            b.append(f'<p><strong>Função:</strong> {esc(e["funcao"])}</p>')
        if e.get("objeto"):
            b.append(f'<p><strong>Objeto:</strong> {esc(e["objeto"])}</p>')
        st = f'<strong>Situação:</strong> {esc(e.get("status") or "—")}'
        if e.get("data"):
            st += f' · <strong>Data de cadastro:</strong> {data_br(e.get("data"))}'
        b.append(f"<p>{st}</p>")
        fnt = f'<p class="fonte">Fonte: {esc(e.get("fonte") or "")}'
        if e.get("url_fonte"):
            fnt += f' · <a href="{esc(e["url_fonte"])}" target="_blank" rel="noopener">abrir a fonte oficial</a>'
        fnt += "</p>"
        b.append(fnt)
        b.append("</div>")
    b.append("</div></section>")

    b.append('<section class="section" id="fontes"><div class="shell">')
    b.append('<p class="eyebrow">Fontes e limites</p>')
    b.append('<h2 class="section-title">De onde vêm os dados</h2>')
    b.append('<p class="section-sub">Portal da Transparência da Prefeitura de Pinheiro (páginas de Emendas Federais e Estaduais) e Transferegov (Base de Transferências Especiais). A tabela fica no banco do acervo (pinheiro-dados, tabela emendas_parlamentares) e esta página é gerada a partir dela.</p>')
    b.append('<div class="notice">O portal da Prefeitura registra uma emenda federal de Eliziane Gama (R$ 1.492.500,00); o Transferegov mostra dois planos de ação dessa mesma emenda (nº 202641390001) para Pinheiro, de R$ 1.492.500,00 cada — a página lista os dois. Emendas municipais: o portal da Prefeitura não tem registros cadastrados ("Não há registros cadastrados"). Emendas federais "fundo a fundo" pagas em 2026 ao Fundo Municipal de Saúde e ao Fundo de Assistência Social não aparecem detalhadas nessas páginas do portal; para elas, consulte o <a href="https://portaldatransparencia.gov.br/emendas/consulta" target="_blank" rel="noopener">Portal da Transparência federal</a>.</div>')
    b.append('<p class="fonte">Links: <a href="https://transparencia.pinheiro.ma.gov.br/index.php?class=TransferenciasEmendaList" target="_blank" rel="noopener">Emendas Federais (portal da Prefeitura)</a> · <a href="https://transparencia.pinheiro.ma.gov.br/index.php?class=EmendaEstadualList" target="_blank" rel="noopener">Emendas Estaduais (portal da Prefeitura)</a> · <a href="https://api-publica.transferegov.gestao.gov.br/especiais" target="_blank" rel="noopener">Transferegov — Transferências Especiais (dados abertos)</a></p>')
    b.append("</div></section>")

    destino = os.path.join(out_root, "content", "emendas")
    os.makedirs(destino, exist_ok=True)
    with open(os.path.join(destino, "_index.md"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(fm) + "\n".join(b) + "\n")
    return os.path.join(destino, "_index.md")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", default="tmp/d1", help="pasta com emendas.json")
    ap.add_argument("--repo", default=".", help="raiz do repositório entende-pinheiro")
    args = ap.parse_args()
    caminho = os.path.join(args.data, "emendas.json")
    with open(caminho, encoding="utf-8") as fh:
        dados = json.load(fh)
    saida = gerar(dados, args.repo)
    print(f"emendas: {len(dados.get('emendas', []))} -> {saida}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
