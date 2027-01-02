#!/usr/bin/env python3
"""Gera as páginas de dados do entende-pinheiro (Hugo) a partir dos JSON do D1 pinheiro-dados.

Entrada: uma pasta (--data) com os exports JSON feitos por consulta ao D1:
  normas.json   {"normas": [...], "dispositivos": [...], "partes": [...],
                 "relacoes": [...], "alteracoes": [...], "fontes": [...]}
  camara.json   {"sessao", "presenca", "cargo_mesa", "pauta", "votacao", "voto",
                 "materia", "materia_proposicao", "vereador", "vereador_autor",
                 "vereador_partido", "autores", "autor_mandato", "proposicoes",
                 "proposicao_autor", ...}
  diario.json   {"edicoes": [...], "atos": [...]}  (colunas do D1, com edicao_id)
  links.json    (opcional) lista de vínculos ato↔norma com ato_id, norma_id, relacao, rotulo, url

Saída (no --repo, padrão '.'):
  content/normas/*.md            uma página por norma
  content/sessoes/*.md           uma página por sessão
  content/vereadores/*.md        um perfil por vereador/autor
  content/diario/ed-*.md         uma página por edição do Diário Oficial
  content/normas-por-ano.md      índice (layout normas-indice, agrupamento ano)
  content/normas-por-tipo.md     índice (layout normas-indice, agrupamento tipo)

Não toca nos _index.md nem nos arquivos editoriais. Os HTML usam as classes do
tema (estilo.css): texto-legal, dispositivo, ato-bloco, plist, chips, stats-strip.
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
import re
import unicodedata
from collections import Counter, defaultdict

TIPO_LABEL = {
    "lei_organica": "Lei Orgânica",
    "codigo_posturas": "Código de Posturas",
    "decreto_legislativo": "Decreto Legislativo",
    "resolucao": "Resolução",
    "portaria": "Portaria",
    "lei_ordinaria": "Lei Ordinária",
    "regimento_interno": "Regimento Interno",
    "decreto": "Decreto",
}

SITUACAO_LABEL = {
    "vigente": "Em vigor",
    "revogada": "Revogada",
    "projeto_em_tramitacao": "Projeto em tramitação",
    "prazo_expirado": "Prazo expirado",
    "apresentada": "Apresentada",
    "apresentado": "Apresentado",
    "a_verificar": "A verificar",
}

RELACAO_LABEL = {
    "altera": "Altera",
    "revoga": "Revoga",
    "fundamenta": "Fundamenta-se em",
    "alterada_por": "Alterada por",
    "suspende": "Suspende",
    "depende_de": "Depende de",
    "publica": "Publicada também como",
    "regulamenta": "Regulamenta",
    "cita": "Cita",
}

TSE_LABEL = {
    "ELEITO POR QP": "Eleito por quociente partidário",
    "ELEITO POR MÉDIA": "Eleito por média",
    "SUPLENTE": "Suplente",
    "#NULO": "",
}

TSE_AJUDA = {
    "ELEITO POR QP": "O partido conquistou a vaga pelo quociente partidário: divide-se o total de votos válidos pelo quociente eleitoral para saber quantas cadeiras cada partido ou federação preenche. A vaga fica com os mais votados da lista.",
    "ELEITO POR MÉDIA": "A vaga veio na distribuição das sobras, pela média: divide-se a votação do partido pelo número de cadeiras que ele já obteve mais um. Quem tiver a maior média fica com a vaga.",
    "SUPLENTE": "Não assumiu a cadeira na eleição, mas ficou na suplência da coligação ou do partido e pode ser convocado.",
}

ESPACOS_RE = re.compile(r"\s+")


def s(v) -> str:
    if v is None:
        return ""
    return str(v).strip()


def clean_ws(v) -> str:
    return ESPACOS_RE.sub(" ", s(v)).strip()


def yq(v) -> str:
    """String para front matter YAML (JSON é YAML válido)."""
    return json.dumps(s(v), ensure_ascii=False)


def slugify(v) -> str:
    v = unicodedata.normalize("NFKD", clean_ws(v).lower())
    v = "".join(ch for ch in v if not unicodedata.combining(ch))
    v = re.sub(r"[^a-z0-9]+", "-", v).strip("-")
    return v or "x"


def br(iso) -> str:
    iso = s(iso)[:10]
    try:
        return dt.date.fromisoformat(iso).strftime("%d/%m/%Y")
    except ValueError:
        return iso


def esc(v) -> str:
    return html.escape(s(v), quote=True)


def clamp(v, limite):
    v = clean_ws(v)
    if len(v) <= limite:
        return v
    corte = v[:limite]
    pos = corte.rfind(" ")
    if pos > limite * 0.6:
        corte = corte[:pos]
    return corte.rstrip(" ,;:.").rstrip("…") + "…"


LIMITE_EMENTA_D1 = 500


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


def data_normalizada(v) -> str:
    """Data para ordem: AAAA-MM-DD; quando só há o ano, AAAA-01-01."""
    d = s(v)[:10]
    if len(d) == 4 and d.isdigit():
        return d + "-01-01"
    return d


def html_texto(texto: str) -> str:
    return esc(texto).replace("\r\n", "\n").replace("\n", "<br>")


# ----------------------------------------------------------------------------- normas

def render_norma(n, disp_by_norma, partes_by_disp, rels_por_norma, alts_por_norma, pdf_base):
    nid = n["id"]
    slug = nid.lower()
    tipo = s(n.get("tipo"))
    tipo_lbl = TIPO_LABEL.get(tipo, tipo or "Norma")
    numero = s(n.get("numero"))
    ementa = clean_ws(n.get("ementa"))
    obs = clean_ws(n.get("observacao"))
    sit = s(n.get("situacao"))
    sit_lbl = SITUACAO_LABEL.get(sit, sit or "")
    data = s(n.get("data"))[:10]
    pdf_url = ""
    if n.get("arquivo_pdf"):
        pdf_url = f"{pdf_base.rstrip('/')}/{s(n['arquivo_pdf']).lstrip('/')}"

    titulo = ementa or f"{tipo_lbl} {numero}".strip()
    fm = [
        "---",
        f"title: {yq(titulo)}",
        f"norma_id: {yq(nid)}",
        f"slug: {yq(slug)}",
        f"tipo: {yq(tipo)}",
        f"tipo_label: {yq(tipo_lbl)}",
        f"numero: {yq(numero)}",
        f"data: {yq(data)}",
        f"data_iso: {yq(data_normalizada(n.get('data')))}",
        f"ano: {yq(data[:4] if len(data) >= 4 else '')}",
        f"situacao: {yq(sit)}",
        f"situacao_label: {yq(sit_lbl)}",
        f"ementa: {yq(ementa)}",
        f"pdf_url: {yq(pdf_url)}",
        f"description: {yq(clamp(ementa or titulo, 160))}",
        "---",
        "",
    ]

    body = ['<article class="texto-legal">']
    body.append('<header class="texto-cabecalho">')
    body.append(f'<p class="texto-ato">{esc(tipo_lbl)} nº {esc(numero)}</p>')
    body.append(f'<p class="texto-ementa">{esc(ementa or titulo)}</p>')
    meta = []
    if data:
        meta.append(f"Data: {br(data)}")
    if sit_lbl:
        meta.append(f"Situação: {sit_lbl}")
    if pdf_url:
        meta.append(link_pdf(esc(pdf_url), "PDF oficial"))
    body.append(f'<p class="texto-meta">{" · ".join(meta)}</p>')
    body.append("</header>")

    if obs:
        body.append(f"<blockquote>{esc(obs)}</blockquote>")

    rels = rels_por_norma.get(nid, [])
    if rels:
        itens = []
        for r in rels:
            alvo = r["destino_norma"]
            if alvo:
                alvo_txt = f'<a href="/normas/{esc(alvo["slug"])}/">{esc(alvo["rotulo"])}</a>'
            elif r.get("destino_url"):
                alvo_txt = f'<a href="{esc(r["destino_url"])}" target="_blank" rel="noopener">{esc(r.get("destino_titulo") or r["destino"])}</a>'
            else:
                alvo_txt = esc(r["destino"])
            txt = f'<li><strong>{esc(r["tipo_label"])}</strong> {alvo_txt}'
            if r["observacao"]:
                txt += f' — {esc(r["observacao"])}'
            itens.append(txt + "</li>")
        body.append('<h3>Relações com outras normas</h3><ul>' + "".join(itens) + "</ul>")

    alts = alts_por_norma.get(nid, [])
    if alts:
        itens = []
        for a in alts:
            partes = [p for p in (clean_ws(a.get("rotulo")), clean_ws(a.get("paragrafo")),
                                  ("Emenda " + s(a.get("emenda"))) if a.get("emenda") else "",
                                  clean_ws(a.get("data_texto"))) if p]
            if a.get("trecho"):
                partes.append(f"“{clean_ws(a['trecho'])}”")
            itens.append("<li>" + esc(" · ".join(partes)) + "</li>")
        body.append('<h3>Alterações registradas</h3><ul>' + "".join(itens) + "</ul>")

    dsps = disp_by_norma.get(nid, [])
    texto_integral = s(n.get("texto_integral"))
    if dsps:
        if len(dsps) >= 10:
            itens = "".join(
                f'<li><a href="#disp-{d["id"]}">{esc(clean_ws(d.get("rotulo")) or "Art. " + str(d.get("ordem") or ""))}</a></li>'
                for d in dsps
            )
            body.append('<nav class="sumario-legislativo" aria-label="Índice da norma">'
                        '<details><summary>Índice de artigos e dispositivos</summary><ol>'
                        + itens + "</ol></details></nav>")
        for d in dsps:
            rot = clean_ws(d.get("rotulo"))
            tit = clean_ws(d.get("titulo"))
            cap = clean_ws(d.get("capitulo"))
            partes = partes_by_disp.get(d["id"], [])
            body.append(f'<section class="dispositivo" id="disp-{d["id"]}">')
            if cap and cap not in (rot, tit):
                body.append(f'<p class="dispositivo-capitulo">{esc(cap)}</p>')
            if tit and tit != rot:
                body.append(f'<p class="dispositivo-titulo">{esc(tit)}</p>')
            if partes:
                first = True
                for p in partes:
                    txt = clean_ws(p.get("texto"))
                    tipo_p = s(p.get("tipo"))
                    ident = clean_ws(p.get("identificador"))
                    rotulo_html = ""
                    if first or tipo_p == "caput":
                        rotulo_html = f'<span class="dispositivo-rotulo">{esc(rot or "Art. " + str(d.get("ordem") or ""))}</span> '
                        first = False
                    elif ident:
                        rotulo_html = f'<span class="dispositivo-rotulo-sub">{esc(ident)}</span> '
                    body.append(f'<p class="texto-paragrafo">{rotulo_html}{esc(txt)}</p>')
            else:
                rotulo_html = f'<span class="dispositivo-rotulo">{esc(rot or "Art. " + str(d.get("ordem") or ""))}</span> '
                body.append(f'<p class="texto-paragrafo">{rotulo_html}{esc(clean_ws(d.get("texto")))}</p>')
            body.append("</section>")
    elif texto_integral:
        body.append('<div class="texto-integral">')
        for bloco in re.split(r"\n\s*\n", texto_integral):
            for linha in [l.strip() for l in bloco.split("\n") if l.strip()]:
                body.append(f"<p>{esc(linha)}</p>")
        body.append("</div>")
    else:
        body.append('<p class="texto-indisponivel">O texto integral ainda não está neste acervo. '
                    'Consulte a publicação oficial.</p>')
    if pdf_url:
        body.append(f'<p class="ed-voltar">{link_pdf(esc(pdf_url), "PDF oficial da norma")}</p>')
    body.append("</article>")

    return "\n".join(fm) + "\n" + "\n".join(body) + "\n"


def indice_contexto(itens):
    idx = {}
    for c in itens or []:
        num = clean_ws(c.get('numero'))
        if '/' in num:
            idx[(s(c.get('tipo')), num)] = c
    return idx


def contexto_de(destino, idx, contextos):
    d = s(destino)
    if d.upper().startswith('EXTERNA:'):
        d = d[len('EXTERNA:'):].strip()
    low = d.lower()
    for c in contextos:
        cid = s(c.get('id'))
        if cid == 'CF' and 'constitui' in low and '1988' in low:
            return c
        if cid == 'CE_MA' and 'constitui' in low and ('maranh' in low or 'estado' in low):
            return c
    m = re.search(r'(\d[\d\.]*\d|\d)\s*/\s*(\d{4})', d)
    if not m:
        return None
    num = m.group(1) + '/' + m.group(2)
    if 'emenda constitucional' in low:
        tipo = 'emenda_constitucional'
    elif 'lei complementar' in low:
        tipo = 'lei_complementar'
    elif 'decreto-lei' in low:
        tipo = 'decreto_lei'
    elif 'decreto' in low:
        tipo = 'decreto'
    elif 'lei' in low:
        tipo = 'lei'
    else:
        return None
    return idx.get((tipo, num))

def gerar_normas(normas_data, out_root, pdf_base):
    normas = normas_data.get("normas", [])
    disps = sorted(normas_data.get("dispositivos", []), key=lambda d: (d.get("ordem") or 0, d.get("id") or 0))
    partes = sorted(normas_data.get("partes", []), key=lambda p: (p.get("ordem") or 0, p.get("id") or 0))
    disp_by_norma = defaultdict(list)
    for d in disps:
        disp_by_norma[d["norma_id"]].append(d)
    partes_by_disp = defaultdict(list)
    for p in partes:
        partes_by_disp[p["dispositivo_id"]].append(p)

    normas_por_id = {}
    for n in normas:
        normas_por_id[n["id"]] = {
            "id": n["id"],
            "slug": n["id"].lower(),
            "rotulo": f'{TIPO_LABEL.get(s(n.get("tipo")), s(n.get("tipo")))} {s(n.get("numero"))}'.strip(),
        }
    contextos = normas_data.get('norma_contexto', []) or []
    idx_contexto = indice_contexto(contextos)
    rels_por_norma = defaultdict(list)
    for r in normas_data.get("relacoes", []):
        origem, destino = r.get("origem"), r.get("destino")
        if origem:
            alvo = normas_por_id.get(destino) if r.get("destino_no_banco") else None
            rels_por_norma[origem].append({
                "tipo_label": RELACAO_LABEL.get(r.get("tipo"), s(r.get("tipo"))),
                "destino": destino or "",
                "destino_norma": alvo,
                "observacao": clean_ws(r.get("observacao")),
            })
        if destino and r.get("destino_no_banco") and origem:
            alvo = normas_por_id.get(origem)
            rels_por_norma[destino].append({
                "tipo_label": RELACAO_LABEL.get(r.get("tipo"), s(r.get("tipo"))),
                "destino": origem or "",
                "destino_norma": alvo,
                "observacao": clean_ws(r.get("observacao")),
            })
    for _nid, _itens in rels_por_norma.items():
        for _it in _itens:
            if not _it.get('destino_norma'):
                _ctx = contexto_de(_it.get('destino'), idx_contexto, contextos)
                if _ctx:
                    _it['destino_url'] = s(_ctx.get('url_oficial'))
                    _it['destino_titulo'] = s(_ctx.get('titulo'))
    alts_por_norma = defaultdict(list)
    for a in normas_data.get("alteracoes", []):
        alts_por_norma[a.get("norma_id")].append(a)

    destino = os.path.join(out_root, "content", "normas")
    os.makedirs(destino, exist_ok=True)
    for f in os.listdir(destino):
        if f.endswith(".md") and f != "_index.md":
            os.remove(os.path.join(destino, f))

    geradas = 0
    for n in normas:
        md = render_norma(n, disp_by_norma, partes_by_disp, rels_por_norma, alts_por_norma, pdf_base)
        open(os.path.join(destino, n["id"].lower() + ".md"), "w", encoding="utf-8").write(md)
        geradas += 1

    open(os.path.join(out_root, "content", "normas-por-ano.md"), "w", encoding="utf-8").write(
        "---\n"
        'title: "Normas por ano"\n'
        'layout: "normas-indice"\n'
        'agrupamento: "ano"\n'
        'url: "/normas/ano/"\n'
        'description: "Todas as normas do acervo de Pinheiro agrupadas pelo ano."\n'
        "---\n")
    open(os.path.join(out_root, "content", "normas-por-tipo.md"), "w", encoding="utf-8").write(
        "---\n"
        'title: "Normas por tipo"\n'
        'layout: "normas-indice"\n'
        'agrupamento: "tipo"\n'
        'url: "/normas/tipo/"\n'
        'description: "Normas de Pinheiro agrupadas por espécie normativa."\n'
        "---\n")
    return geradas


# ----------------------------------------------------------------------------- câmara: sessões e vereadores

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


PROP_SITUACAO_LABEL = {
    "nao_informada": "Sem registro",
}

def rotulo_situacao_prop(v):
    v = clean_ws(v)
    if not v:
        return ""
    return PROP_SITUACAO_LABEL.get(v.lower().replace(" ", "_"), v)


def rotulo_tse(v):
    v = clean_ws(v)
    return TSE_LABEL.get(v.upper(), v.title()) if v else ""


PROP_SITUACAO_PT = {
    "proposição aprovada": "Aprovada pelo plenário",
    "proposição rejeitada pelo plenário": "Rejeitada pelo plenário",
    "proposição inclusa na ordem do dia": "Incluída na ordem do dia",
    "proposição retirada da ordem do dia": "Retirada da ordem do dia",
    "nao_informada": "",
}

TIPO_CIDADAO = {
    "projeto_lei_ordinaria": "Projeto de Lei",
    "projeto_decreto_legislativo": "Projeto de Decreto Legislativo",
    "projeto_resolucao": "Projeto de Resolução",
    "projeto_lei_legislativo": "Projeto de Lei do Legislativo",
    "emenda_lei_organica": "Emenda à Lei Orgânica",
    "emenda_projeto_lei_legislativo": "Emenda",
    "emenda_projeto_lei_ordinaria": "Emenda",
    "requerimento": "Requerimento",
    "indicacao": "Indicação",
    "mocao": "Moção",
    "prestacao_contas_executivo": "Prestação de Contas",
}


def situacao_cidada(v):
    k = clean_ws(v).lower()
    if not k:
        return ""
    return PROP_SITUACAO_PT.get(k, clean_ws(v))


def carrega_json(caminho, padrao):
    try:
        with open(caminho, encoding="utf-8") as fh:
            return json.load(fh)
    except Exception:
        return padrao


def gerar_sessoes(camara, out_root, normas_data=None, falado=None):
    sessoes = camara.get("sessao", [])
    vereadores = {v["id"]: v for v in camara.get("vereador", [])}
    autores = {a["id"]: a for a in camara.get("autores", [])}
    autor_por_vereador = {va["vereador_id"]: va["autor_id"] for va in camara.get("vereador_autor", [])}

    def vereador_info(vid):
        aid = autor_por_vereador.get(vid)
        if aid and aid in autores:
            nome = autores[aid]["nome"]
            return nome, slugify(nome)
        v = vereadores.get(vid, {})
        nome = v.get("nome") or "Vereador"
        return nome, slugify(nome)

    materias = {m["id"]: m for m in camara.get("materia", [])}
    props = {p["id"]: p for p in camara.get("proposicoes", [])}
    mp = {r["materia_id"]: r["proposicao_id"] for r in camara.get("materia_proposicao", [])}
    dests = {d["id"]: d["nome"] for d in camara.get("destinatario", [])}

    materia_autores = defaultdict(list)
    for r in camara.get("materia_autor", []):
        mid = r.get("materia_id")
        vid = r.get("vereador_id")
        if vid:
            nome, _ = vereador_info(vid)
        else:
            nome = clean_ws(r.get("autor_nome_original"))
        if nome and nome not in materia_autores[mid]:
            materia_autores[mid].append(nome)
    prop_autores = defaultdict(list)
    for r in camara.get("proposicao_autor", []):
        a = autores.get(r.get("autor_id"))
        if a and a["nome"] not in prop_autores[r.get("proposicao_id")]:
            prop_autores[r.get("proposicao_id")].append(a["nome"])

    def autoria(mid):
        pid = mp.get(mid)
        if pid and prop_autores.get(pid):
            return " · ".join(prop_autores[pid])
        if materia_autores.get(mid):
            return " · ".join(materia_autores[mid])
        m = materias.get(mid) or {}
        if s(m.get("origem")).lower() == "executivo":
            return "Executivo Municipal"
        return "Não registrada"

    def destinatarios(mid):
        nomes = []
        for r in camara.get("materia_destinatario", []):
            if r.get("materia_id") == mid:
                nome = dests.get(r.get("destinatario_id"))
                if nome and nome not in nomes:
                    nomes.append(nome)
        return nomes

    def ident_materia(mid):
        pid = mp.get(mid)
        p = props.get(pid) if pid else None
        m = materias.get(mid) or {}
        if p and s(p.get("identificacao")):
            return s(p.get("identificacao")), clean_ws(p.get("ementa") or m.get("ementa"))
        tipo = s(m.get("tipo")) or "Matéria"
        num = m.get("numero") or 0
        ano = m.get("ano") or ""
        return f"{tipo} {int(num):03d}/{ano}", clean_ws(m.get("ementa"))

    def prop_de(mid):
        pid = mp.get(mid)
        return props.get(pid) if pid else None

    def tipo_cidada(mid):
        p = prop_de(mid)
        m = materias.get(mid) or {}
        if p:
            t = s(p.get("tipo")) or ""
            if t in TIPO_CIDADAO:
                return TIPO_CIDADAO[t]
        return s(m.get("tipo")) or "Matéria"

    def resultado_card(v):
        r = s(v.get("resultado")) or "Sem resultado"
        if r == "Aprovado":
            return "Aprovado", "aprovado"
        if r == "Rejeitado":
            return "Rejeitado", "rejeitado"
        return r, "pendente"

    norma_por_prop = {}
    for r in camara.get("disp_prop", []) or []:
        if r.get("proposicao_id") and r.get("norma_id"):
            norma_por_prop[r["proposicao_id"]] = r["norma_id"]
    manual_normas = carrega_json(os.path.join(out_root, "data", "sessoes_normas.json"), {})
    normas_por_id = {}
    for n in (camara.get("normas") or (normas_data or {}).get("normas") or []):
        normas_por_id[n.get("id")] = n

    def norma_da_materia(mid):
        p = prop_de(mid)
        if p:
            if p.get("id") in norma_por_prop:
                return normas_por_id.get(norma_por_prop[p["id"]])
            ident = s(p.get("identificacao"))
            if ident in manual_normas:
                return normas_por_id.get(manual_normas[ident])
        ident, _ = ident_materia(mid)
        if ident in manual_normas:
            return normas_por_id.get(manual_normas[ident])
        return None

    def text_norma(n):
        tipo = TIPO_LABEL.get(s(n.get("tipo")), s(n.get("tipo")) or "Norma")
        num = s(n.get("numero"))
        data_n = br(n.get("data"))
        sit = SITUACAO_LABEL.get(s(n.get("situacao")), s(n.get("situacao")))
        rot = f"{tipo} nº {num}" if num else tipo
        extra = f", de {data_n}" if data_n else ""
        if sit:
            extra += f" — {sit.lower()}"
        return rot + extra

    def passou_a_valer(mid, v, norma):
        p = prop_de(mid)
        m = materias.get(mid) or {}
        res = s(v.get("resultado")) if v else ""
        fase = s(v.get("fase")) if v else ""
        tipo = s(p.get("tipo")) if p else ""
        if not v:
            if tipo in ("indicacao", "mocao") or s(m.get("tipo")) in ("Indicação", "Moção"):
                if tipo == "indicacao" or s(m.get("tipo")) == "Indicação":
                    return "Não altera lei. É um pedido de providência ao destinatário."
                return "Não altera lei. É uma manifestação oficial da Câmara (aplauso, pesar ou parabenização)."
            return "Não há registro de votação desta matéria nesta sessão."
        if res == "Rejeitado":
            return "Não passa a valer: a matéria foi rejeitada pelo plenário."
        if res != "Aprovado":
            return "Ainda não há decisão final: a matéria ficou sem resultado concluído nesta sessão."
        if tipo in ("projeto_lei_ordinaria", "projeto_lei_legislativo", "projeto_lei_complementar", "emenda_lei_organica"):
            if norma:
                return ('Já está publicada como ' + text_norma(norma) +
                        '. <a href="/normas/' + esc(s(norma.get("id")).lower()) + '/">Ver a norma</a>.')
            if fase and "1ª" in fase:
                return "Aprovada só em 1ª fase; ainda não passa a valer. Falta a 2ª votação e depois a sanção e a publicação."
            return ("Ainda não está em vigor. Depois de aprovado, o projeto segue para sanção do prefeito e "
                    "publicação no Diário Oficial; é quando passa a valer.")
        if tipo == "projeto_decreto_legislativo":
            if norma:
                return ('Publicada como ' + text_norma(norma) +
                        '. <a href="/normas/' + esc(s(norma.get("id")).lower()) + '/">Ver a norma</a>.')
            return "Aprovado. A Mesa promulga o decreto legislativo e o efeito passa a valer com a publicação."
        if tipo == "projeto_resolucao":
            if norma:
                nt = text_norma(norma).replace(" — em vigor", "")
                return ('Virou a ' + nt +
                        ', que altera o Regimento Interno e está em vigor. <a href="/normas/' +
                        esc(s(norma.get("id")).lower()) + '/">Ver a norma</a>.')
            return "Aprovada. A Mesa promulga a resolução e ela passa a valer com a publicação."
        if tipo == "requerimento":
            if "urg" in clean_ws((p or {}).get("ementa") or m.get("ementa")).lower():
                return "Não altera lei: só mudou a pauta. A urgência aprovada permitiu votar o projeto na mesma sessão."
            return "Não altera lei. O requerimento só encaminha um pedido ou uma providência."
        if tipo == "mocao" or s(m.get("tipo")) == "Moção":
            return "Não altera lei. É uma manifestação oficial da Câmara (aplauso, pesar ou parabenização)."
        if tipo == "indicacao" or s(m.get("tipo")) == "Indicação":
            return "Não altera lei. É um pedido de providência ao destinatário."
        return "Não altera lei."

    def proximo_passo(mid, v, norma):
        p = prop_de(mid)
        m = materias.get(mid) or {}
        res = s(v.get("resultado")) if v else ""
        fase = s(v.get("fase")) if v else ""
        tipo = s(p.get("tipo")) if p else ""
        if v is None:
            if tipo == "indicacao" or s(m.get("tipo")) == "Indicação":
                ds = destinatarios(mid)
                return "Encaminhada" + ((" a " + ", ".join(ds)) if ds else " ao destinatário") + " para providências."
            if tipo == "mocao" or s(m.get("tipo")) == "Moção":
                if clean_ws(m.get("subtipo")).lower().startswith("pesar"):
                    return "A Câmara comunica os votos de pesar à família."
                return "A Câmara encaminha a homenagem."
            return "Matéria na pauta, sem votação registrada nesta sessão."
        if res == "Rejeitado":
            return "Arquivada, salvo se houver recurso ao plenário."
        if res != "Aprovado":
            return "Sem conclusão nesta sessão; deve voltar para votação."
        if tipo in ("projeto_lei_ordinaria", "projeto_lei_legislativo", "projeto_lei_complementar", "emenda_lei_organica"):
            if norma:
                return "Já virou norma municipal; acompanhe a aplicação no site."
            if fase and "1ª" in fase:
                return "Volta para a 2ª votação em outra sessão."
            return "Segue para sanção do prefeito e publicação no Diário Oficial."
        if tipo in ("projeto_decreto_legislativo", "projeto_resolucao"):
            if norma:
                return "Norma já publicada; acompanhe os efeitos no site."
            return "A Mesa promulga e publica a norma."
        if tipo == "requerimento":
            if "urg" in clean_ws((p or {}).get("ementa") or m.get("ementa")).lower():
                return "A urgência foi aprovada e o projeto seguiu para votação na mesma sessão."
            ds = destinatarios(mid)
            return "A Câmara encaminha o pedido" + ((" a " + ", ".join(ds)) if ds else "") + "."
        if tipo == "indicacao" or s(m.get("tipo")) == "Indicação":
            ds = destinatarios(mid)
            return "Encaminhada" + ((" a " + ", ".join(ds)) if ds else " ao destinatário") + " para providências."
        if tipo == "mocao" or s(m.get("tipo")) == "Moção":
            if clean_ws(m.get("subtipo")).lower().startswith("pesar"):
                return "A Câmara comunica os votos de pesar à família."
            return "A Câmara encaminha a homenagem."
        return "Acompanhe os próximos passos no site."

    presencas = defaultdict(list)
    for r in camara.get("presenca", []):
        presencas[r["sessao_id"]].append(r["vereador_id"])
    mesas = defaultdict(dict)
    for r in camara.get("cargo_mesa", []):
        mesas[r["sessao_id"]][r["cargo"]] = r["vereador_id"]
    pautas = defaultdict(list)
    for r in camara.get("pauta", []):
        pautas[r["sessao_id"]].append(r)
    votacoes = defaultdict(list)
    for v in camara.get("votacao", []):
        votacoes[v["sessao_id"]].append(v)
    votos_por_votacao = defaultdict(list)
    for v in camara.get("voto", []):
        votos_por_votacao[v["votacao_id"]].append(v)
    videos_por_sessao = defaultdict(list)
    for v in camara.get("sessao_video", []) or []:
        if v.get("sessao_id"):
            videos_por_sessao[v["sessao_id"]].append(v)
    arquivos = {a["id"]: a.get("nome_arquivo") for a in camara.get("arquivo_origem", [])}

    datas = {}
    for se in sessoes:
        try:
            datas[se["id"]] = dt.date.fromisoformat(s(se.get("data"))[:10])
        except ValueError:
            datas[se["id"]] = None
    bancos = {}
    for se in sessoes:
        d = datas.get(se["id"])
        if not d:
            bancos[se["id"]] = set()
            continue
        b = set()
        for outro in sessoes:
            d2 = datas.get(outro["id"])
            if d2 and abs((d2 - d).days) <= 45:
                b |= set(presencas.get(outro["id"], []))
        bancos[se["id"]] = b

    falado = falado or {}
    destino = os.path.join(out_root, "content", "sessoes")
    os.makedirs(destino, exist_ok=True)
    for f in os.listdir(destino):
        if f.endswith(".md") and f != "_index.md":
            os.remove(os.path.join(destino, f))

    geradas = 0
    for sess in sorted(sessoes, key=lambda x: (data_normalizada(x.get("data")), x.get("id") or 0)):
        sid = sess["id"]
        data = s(sess.get("data"))[:10]
        tipo = s(sess.get("tipo")) or "Sessão"
        numero = sess.get("numero") or 0
        slug = f"{data}-{slugify(tipo)}-{int(numero):03d}"
        fala_sessao = falado.get(slug, {}) if isinstance(falado, dict) else {}

        presentes = []
        vistos = set()
        for vid in presencas.get(sid, []):
            nome, vslug = vereador_info(vid)
            if vslug in vistos:
                continue
            vistos.add(vslug)
            presentes.append({"nome": nome, "slug": vslug, "id": vid})
        presentes.sort(key=lambda x: x["nome"].lower())
        ids_presentes = {p["id"] for p in presentes}
        ausentes = []
        for vid in sorted(bancos.get(sid, set()) - ids_presentes):
            nome, vslug = vereador_info(vid)
            if all(a["slug"] != vslug for a in ausentes):
                ausentes.append({"nome": nome, "slug": vslug})
        ausentes.sort(key=lambda x: x["nome"].lower())
        if len(ausentes) > 8:
            ausentes = []

        rows = pautas.get(sid, [])
        od_mids = []
        ind_mids = []
        for r in rows:
            mid = r["materia_id"]
            if r.get("secao") == "Matérias da Ordem do Dia":
                if mid not in od_mids:
                    od_mids.append(mid)
            else:
                if mid not in ind_mids:
                    ind_mids.append(mid)
        ind_mids = [m for m in ind_mids if m not in od_mids]
        vts_all = sorted(votacoes.get(sid, []), key=lambda x: x.get("id") or 0)
        vts_por_mid = defaultdict(list)
        for v in vts_all:
            vts_por_mid[v["materia_id"]].append(v)
        mids_principais = list(od_mids)
        for v in vts_all:
            if v["materia_id"] not in mids_principais:
                mids_principais.append(v["materia_id"])

        def nominal_de(vot):
            nom = []
            vistos_v = set()
            for vv in votos_por_votacao.get(vot["id"], []):
                nome, vslug = vereador_info(vv["vereador_id"])
                if vslug in vistos_v:
                    continue
                vistos_v.add(vslug)
                nom.append({"nome": nome, "slug": vslug, "voto": s(vv.get("voto"))})
            return nom

        n_pauta_unica = len(set(mids_principais) | set(ind_mids))
        n_vot = len(vts_all)
        aprovadas = [v for v in vts_all if s(v.get("resultado")) == "Aprovado"]
        rejeitadas = [v for v in vts_all if s(v.get("resultado")) == "Rejeitado"]
        if n_vot:
            resumo = (f"Sessão {tipo} {numero}/{data[:4] if data else ''}, em {br(data)}: "
                      f"{len(presentes)} {plural(len(presentes), 'presente', 'presentes')}, "
                      f"{n_vot} {plural(n_vot, 'matéria votada', 'matérias votadas')} "
                      f"({len(aprovadas)} {plural(len(aprovadas), 'aprovada', 'aprovadas')}"
                      + (f", {len(rejeitadas)} rejeitada" + ("s" if len(rejeitadas) != 1 else "") if rejeitadas else "") +
                      f").")
        else:
            resumo = (f"Sessão {tipo} {numero}/{data[:4] if data else ''}, em {br(data)}: "
                      f"{len(presentes)} {plural(len(presentes), 'presente', 'presentes')} e "
                      f"{n_pauta_unica} {plural(n_pauta_unica, 'matéria na pauta', 'matérias na pauta')}, sem votação registrada.")
        titulo = f"Sessão {tipo} {numero}/{data[:4] if data else ''}".strip()
        resultados = sorted({s(v.get("resultado")) for v in vts_all if s(v.get("resultado"))})

        fm = [
            "---",
            f"title: {yq(titulo)}",
            f"data: {yq(data)}",
            f"data_fmt: {yq(br(data))}",
            f"tipo: {yq(tipo)}",
            f"numero: {numero}",
            f"hora: {yq(s(sess.get('hora_inicio'))[:5])}",
            f"local: {yq(s(sess.get('local')))}",
            f"resultados: {yq(' · '.join(resultados))}",
            f"n_presentes: {len(presentes)}",
            f"n_ausentes: {len(ausentes)}",
            f"n_pauta: {n_pauta_unica}",
            f"n_votacoes: {len(vts_all)}",
            f"resumo: {yq(resumo)}",
            f"description: {yq(resumo)}",
            "---",
            "",
        ]

        body = []
        body.append('<section class="sess-resumo">')
        body.append('<h2>Em resumo</h2>')
        body.append(f'<p class="sess-resumo-texto">{esc(resumo)}</p>')
        if vts_all:
            body.append('<ul class="sess-dec-bullets">')
            for v in vts_all:
                ident, _ = ident_materia(v["materia_id"])
                res = s(v.get("resultado")) or "Sem resultado"
                a_f = v.get("votos_favor") or 0
                c = v.get("votos_contra") or 0
                a = v.get("abstencoes") or 0
                body.append(
                    f'<li><a href="/proposicoes/{slugify(ident)}/">{esc(ident)}</a> — '
                    f'<strong>{esc(res)}</strong> ({a_f} a favor, {c} contra, {a} {plural(a, "abstenção", "abstenções")})</li>'
                )
            body.append("</ul>")
        elif ind_mids:
            body.append('<p class="small">Não houve votação registrada. As indicações e pedidos estão listados abaixo.</p>')
        body.append("</section>")

        mesa = mesas.get(sid, {})
        if mesa:
            ordem = ["Presidente", "Vice-Presidente", "1º Secretário", "2º Secretário"]
            body.append('<section class="sess-bloco sess-mesa-bloco">')
            body.append('<h2>Mesa diretora</h2>')
            body.append('<div class="sess-mesa">')
            for cargo in ordem:
                if cargo in mesa:
                    nome, vslug = vereador_info(mesa[cargo])
                    body.append(
                        f'<div class="mesa-item"><span class="mesa-cargo">{esc(cargo)}</span>'
                        f'<a class="mesa-nome" href="/vereadores/{vslug}/">{esc(nome)}</a></div>'
                    )
            for cargo, vid in mesa.items():
                if cargo not in ordem:
                    nome, vslug = vereador_info(vid)
                    body.append(
                        f'<div class="mesa-item"><span class="mesa-cargo">{esc(cargo)}</span>'
                        f'<a class="mesa-nome" href="/vereadores/{vslug}/">{esc(nome)}</a></div>'
                    )
            body.append("</div></section>")

        body.append('<section class="sess-bloco sess-presenca">')
        body.append(f'<h2>Presença <span class="sess-cnt">{len(presentes)}</span></h2>')
        if presentes:
            body.append('<p class="pessoa-legenda">Presentes</p><div class="pessoa-lista">' + "".join(
                f'<a class="pessoa-chip" href="/vereadores/{p["slug"]}/">{esc(p["nome"])}</a>' for p in presentes
            ) + "</div>")
        else:
            body.append('<p class="empty">Presença não registrada nesta sessão.</p>')
        if ausentes:
            body.append(f'<p class="pessoa-legenda">Ausentes <span class="sess-cnt">{len(ausentes)}</span></p>'
                        '<div class="pessoa-lista">' + "".join(
                f'<a class="pessoa-chip ausente" href="/vereadores/{a["slug"]}/">{esc(a["nome"])}</a>'
                for a in ausentes) + "</div>")
        body.append("</section>")

        if mids_principais:
            body.append('<section class="sess-bloco sess-materias">')
            body.append(f'<h2>Matérias da Ordem do Dia <span class="sess-cnt">{len(mids_principais)}</span></h2>')
            for mid in mids_principais:
                ident, ementa = ident_materia(mid)
                p = prop_de(mid)
                v = vts_por_mid.get(mid, [None])[0]
                norma = norma_da_materia(mid)
                tipo_lbl = tipo_cidada(mid)
                sit = situacao_cidada(p.get("situacao") if p else "") or "Sem registro"
                body.append('<article class="materia-card">')
                body.append('<header class="materia-head">')
                body.append(f'<span class="materia-tipo">{esc(tipo_lbl)}</span>')
                body.append(f'<h3><a class="materia-id" href="/proposicoes/{slugify(ident)}/">{esc(ident)}</a></h3>')
                if v:
                    rlbl, rcls = resultado_card(v)
                    body.append(f'<span class="badge-res {rcls}">{esc(rlbl)}</span>')
                body.append("</header>")
                if ementa:
                    body.append(f'<p class="materia-ementa">{esc(ementa_exibicao(ementa))}</p>')
                body.append('<dl class="materia-fatos">')
                body.append(f'<div><dt>Autoria</dt><dd>{esc(autoria(mid))}</dd></div>')
                if v and v.get("fase"):
                    body.append(f'<div><dt>Fase</dt><dd>{esc(s(v.get("fase")))}</dd></div>')
                if v:
                    rlbl = s(v.get("resultado")) or "Sem resultado"
                    a_f = v.get("votos_favor") or 0
                    c = v.get("votos_contra") or 0
                    a = v.get("abstencoes") or 0
                    body.append(f'<div><dt>Resultado</dt><dd><strong>{esc(rlbl)}</strong> — {a_f} a favor, '
                                f'{c} contra, {a} {plural(a, "abstenção", "abstenções")}</dd></div>')
                body.append(f'<div><dt>Situação</dt><dd>{esc(sit)}</dd></div>')
                body.append("</dl>")

                nominais = nominal_de(v) if v else []
                if v and nominais:
                    grupos = [("A Favor", "A favor"), ("Contra", "Contra"), ("Abstenção", "Abstenção")]
                    body.append('<div class="votos-nominais">')
                    for chave, rot in grupos:
                        pessoas = [x for x in nominais if s(x.get("voto")) == chave]
                        if not pessoas:
                            continue
                        body.append(f'<div class="votos-grupo"><span class="votos-rot">{rot} ({len(pessoas)})</span>'
                                    '<div class="pessoa-lista">' + "".join(
                            f'<a class="pessoa-chip voto" href="/vereadores/{x["slug"]}/">{esc(x["nome"])}</a>'
                            for x in pessoas) + "</div></div>")
                    body.append("</div>")
                elif v:
                    body.append('<p class="small votos-aviso">Não há registro de voto nominal desta votação '
                                '(votação em bloco ou por painel).</p>')

                fala_m = (fala_sessao.get("materias") or {}).get(ident) if isinstance(fala_sessao, dict) else None
                if fala_m:
                    body.append(f'<div class="fala"><h4>O que foi falado</h4><p>{esc(fala_m)}</p></div>')

                body.append(f'<div class="vale"><h4>O que passou a valer</h4><p>{passou_a_valer(mid, v, norma)}</p></div>')
                body.append(f'<p class="passo"><strong>Próximo passo:</strong> {esc(proximo_passo(mid, v, norma))}</p>')
                body.append("</article>")
            body.append("</section>")

        if ind_mids:
            body.append('<section class="sess-bloco sess-indicacoes">')
            body.append(f'<h2>Indicações e pedidos <span class="sess-cnt">{len(ind_mids)}</span></h2>')
            body.append('<div class="ind-lista">')
            for mid in ind_mids:
                ident, ementa = ident_materia(mid)
                p = prop_de(mid)
                ds = destinatarios(mid)
                sit = situacao_cidada((p or {}).get("situacao") or "")
                body.append('<article class="ind-card">')
                body.append(f'<p class="ind-head"><a class="plist-id" href="/proposicoes/{slugify(ident)}/">{esc(ident)}</a>'
                            f' <span class="ind-tipo">{esc(tipo_cidada(mid))}</span></p>')
                if ementa:
                    body.append(f'<p class="ind-ementa">{esc(ementa_exibicao(ementa))}</p>')
                meta = []
                au = autoria(mid)
                if au and au != "Não informada":
                    meta.append(f"Autoria: {au}")
                if ds:
                    meta.append("Para: " + ", ".join(ds))
                if sit:
                    meta.append(f"Situação: {sit}")
                if meta:
                    body.append(f'<p class="ind-meta">{esc(" · ".join(meta))}</p>')
                v_ind = vts_por_mid.get(mid, [None])[0]
                pp = proximo_passo(mid, v_ind, norma_da_materia(mid))
                body.append(f'<p class="passo"><strong>Próximo passo:</strong> {esc(pp)}</p>')
                body.append("</article>")
            body.append("</div></section>")

        if isinstance(fala_sessao, dict) and fala_sessao.get("resumo"):
            body.append('<section class="sess-bloco sess-falado">')
            body.append('<h2>O que foi falado</h2>')
            body.append(f'<p>{esc(fala_sessao["resumo"])}</p>')
            if fala_sessao.get("fonte"):
                body.append(f'<p class="small">Fonte: {esc(fala_sessao["fonte"])}.</p>')
            body.append("</section>")
        else:
            body.append('<section class="sess-bloco sess-falado">')
            body.append('<h2>O que foi falado</h2>')
            body.append('<p class="small">Esta sessão ainda não tem transcrição no acervo. '
                        'O resumo acima vem do relatório da sessão da Câmara e do registro de votações.</p>')
            body.append("</section>")

        body.append('<section class="sess-bloco sess-fontes">')
        body.append('<h2>Fontes</h2><ul class="fontes-lista">')
        for vd in videos_por_sessao.get(sid, []):
            url = s(vd.get("url")) or (f"https://www.youtube.com/watch?v={s(vd.get('youtube_id'))}" if vd.get("youtube_id") else "")
            if url:
                canal = s(vd.get("canal")) or "TV Câmara"
                rot = s(vd.get("titulo")) or "Vídeo oficial no YouTube"
                body.append(f'<li>Vídeo oficial: <a href="{esc(url)}" target="_blank" rel="noopener">{esc(rot)}</a>'
                            f' ({esc(canal)})</li>')
            if s(vd.get("status")) == "transcrito":
                body.append('<li>Transcrição automática do YouTube, não revisada; usada só para o resumo em linguagem simples.</li>')
        arq = arquivos.get(sess.get("arquivo_id"))
        if arq:
            body.append(f'<li>Relatório da sessão da Câmara Municipal (arquivo {esc(arq)} do acervo do Entende Pinheiro).</li>')
        else:
            body.append('<li>Relatório da sessão da Câmara Municipal, no acervo do Entende Pinheiro.</li>')
        body.append('<li>Pauta, presenças, votações e proposições do acervo do Entende Pinheiro, conferidos com o relatório oficial da sessão.</li>')
        body.append("</ul></section>")

        open(os.path.join(destino, slug + ".md"), "w", encoding="utf-8").write(
            "\n".join(fm) + "\n" + "\n".join(body) + "\n")
        geradas += 1
    return geradas


def gerar_vereadores(camara, out_root):
    autores = camara.get("autores", [])
    vereador_por_id = {v["id"]: v for v in camara.get("vereador", [])}
    autor_por_vereador = {va["vereador_id"]: va["autor_id"] for va in camara.get("vereador_autor", [])}
    vereadores_por_autor = defaultdict(list)
    for vid, aid in autor_por_vereador.items():
        vereadores_por_autor[aid].append(vid)

    mandatos_por_autor = defaultdict(list)
    for m in camara.get("autor_mandato", []):
        mandatos_por_autor[m["autor_id"]].append(m)

    sessoes = camara.get("sessao", [])
    sessao_info = {x["id"]: x for x in sessoes}
    presencas_por_vereador = defaultdict(set)
    for r in camara.get("presenca", []):
        presencas_por_vereador[r["vereador_id"]].add(r["sessao_id"])
    votos_por_vereador = defaultdict(list)
    for v in camara.get("voto", []):
        votos_por_vereador[v["vereador_id"]].append(v)

    partido_por_vereador = {r["vereador_id"]: r.get("partido_final") for r in camara.get("vereador_partido", []) if r.get("partido_final")}

    props = {p["id"]: p for p in camara.get("proposicoes", [])}
    props_por_autor = defaultdict(list)
    for pa in camara.get("proposicao_autor", []):
        props_por_autor[pa["autor_id"]].append(props.get(pa["proposicao_id"]))

    destino = os.path.join(out_root, "content", "vereadores")
    os.makedirs(destino, exist_ok=True)
    for f in os.listdir(destino):
        if f.endswith(".md") and f != "_index.md":
            os.remove(os.path.join(destino, f))

    geradas = 0
    for a in sorted(autores, key=lambda x: clean_ws(x["nome"]).lower()):
        if clean_ws(a["nome"]).lower() == "executivo municipal":
            continue
        aid = a["id"]
        vids = vereadores_por_autor.get(aid, [])
        ms = sorted(mandatos_por_autor.get(aid, []), key=lambda m: m.get("ano_eleicao") or 0, reverse=True)
        if not vids and not ms:
            continue
        nome = a["nome"]
        slug = slugify(nome)
        sessoes_presentes = set()
        for vid in vids:
            sessoes_presentes |= presencas_por_vereador.get(vid, set())
        presencas = len(sessoes_presentes)
        pct = round(100 * presencas / len(sessoes)) if sessoes else 0
        votos_set = set()
        for vid in vids:
            for x in votos_por_vereador.get(vid, []):
                votos_set.add((x["votacao_id"], x["voto"]))
        favor = sum(1 for _, vv in votos_set if vv == "A Favor")
        contra = sum(1 for _, vv in votos_set if vv == "Contra")
        abst = sum(1 for _, vv in votos_set if vv == "Abstenção")
        ps = [p for p in props_por_autor.get(aid, []) if p]
        latest = ms[0] if ms else {}
        partido = s(latest.get("partido")) or next((partido_por_vereador.get(vid, "") for vid in vids if partido_por_vereador.get(vid)), "")
        atual = any((m.get("ano_eleicao") == 2024 and m.get("eleito")) for m in ms)
        anterior = any((m.get("ano_eleicao") == 2020 and m.get("eleito")) for m in ms)
        tse_lbl = rotulo_tse(latest.get("situacao_tse")) if latest.get("situacao_tse") else ""

        fm = [
            "---",
            f"title: {yq(nome)}",
            f"slug: {yq(slug)}",
            'tipo_pagina: "vereador"',
            f"partido: {yq(partido)}",
            f"presencas: {presencas}",
            f"pct_presenca: {pct}",
            f"votos_favor: {favor}",
            f"votos_contra: {contra}",
            f"abstencoes: {abst}",
            f"n_proposicoes: {len(ps)}",
            f"atual: {'true' if atual else 'false'}",
            f"anterior: {'true' if anterior else 'false'}",
            f"votos_eleicao: {yq(str(int(latest['votos'])) if latest.get('votos') else '')}",
            f"ano_eleicao: {yq(str(latest.get('ano_eleicao') or ''))}",
            f"situacao_tse: {yq(tse_lbl)}",
            f"description: {yq(f'{nome} — vereador(a) da Câmara Municipal de Pinheiro: mandato, partido, presença, votações e proposições.')}",
            "---",
            "",
        ]
        body = []

        body.append('<h2 class="blk">Mandatos e candidaturas</h2>')
        if ms:
            body.append('<div class="plist" style="--cols:170px minmax(0,1fr) 200px">')
            body.append('<div class="plist-head"><span>Legislatura</span><span>Partido e votos</span><span>Situação no TSE</span></div>')
            for m in ms:
                leg = m.get("legislatura") or str(m.get("ano_eleicao") or "")
                if not m.get("eleito"):
                    leg = f"Candidatura {m.get('ano_eleicao') or ''}".strip()
                sit = rotulo_tse(m.get("situacao_tse")) or ("Eleito(a)" if m.get("eleito") else "")
                body.append(
                    f'<div class="plist-row"><div><strong>{esc(leg)}</strong></div>'
                    f'<div>{esc(m.get("partido") or "")} · {int(m.get("votos") or 0)} {plural(int(m.get("votos") or 0), "voto", "votos")}</div>'
                    f'<div class="small">{esc(sit)}</div></div>')
            body.append("</div>")
        else:
            body.append('<p class="empty">Sem mandato ou candidatura localizada no TSE.</p>')

        if ps:
            body.append(f'<h2 class="blk">Proposições <span class="cnt">{len(ps)}</span></h2>')
            by_year = Counter(str(p.get("ano") or "") for p in ps if re.fullmatch(r"\d{4}", str(p.get("ano") or "")))
            if by_year:
                body.append('<p class="small">' + " · ".join(f"{ano}: {n}" for ano, n in sorted(by_year.items(), reverse=True)) + "</p>")
            by_tipo = Counter(PROP_TIPO_LABEL.get(p.get("tipo"), p.get("tipo") or "Outro") for p in ps)
            body.append('<p class="small">' + " · ".join(f"{k}: {n}" for k, n in by_tipo.most_common(5)) + "</p>")
            body.append('<div class="plist" style="--cols:190px minmax(0,1fr) 130px">')
            body.append('<div class="plist-head"><span>Proposição</span><span>Ementa</span><span>Situação</span></div>')
            for p in sorted(ps, key=lambda x: (str(x.get("ano") or ""), x.get("id") or 0), reverse=True)[:15]:
                ident = s(p.get("identificacao")) or f'{PROP_TIPO_LABEL.get(p.get("tipo"), p.get("tipo") or "Proposição")} {p.get("numero") or ""}'
                body.append(
                    f'<div class="plist-row"><div><a class="plist-id" href="/proposicoes/{slugify(ident)}/">{esc(ident)}</a></div>'
                    f'<div><span class="clamp2">{esc(clamp(p.get("ementa"), 220))}</span></div>'
                    f'<div class="small">{esc(rotulo_situacao_prop(p.get("situacao")) or "—")}</div></div>')
            body.append("</div>")
            if len(ps) > 15:
                body.append(f'<p class="small">Mostrando as 15 mais recentes de {len(ps)} proposições. <a href="/proposicoes/">Ver todas</a>.</p>')

        if sessoes_presentes:
            body.append('<h2 class="blk">Últimas sessões com presença</h2>')
            body.append('<div class="plist" style="--cols:minmax(0,1fr) 120px">')
            body.append('<div class="plist-head"><span>Sessão</span><span>Data</span></div>')
            ult = sorted(sessoes_presentes, key=lambda sid: data_normalizada(sessao_info.get(sid, {}).get("data")), reverse=True)[:5]
            for sid in ult:
                se = sessao_info[sid]
                data = s(se.get("data"))[:10]
                slug_s = f"{data}-{slugify(s(se.get('tipo')))}-{int(se.get('numero') or 0):03d}"
                body.append(
                    f'<div class="plist-row"><div><a class="plist-id" href="/sessoes/{slug_s}/">'
                    f'Sessão {esc(se.get("tipo"))} {se.get("numero")}/{esc(data[:4])}</a></div>'
                    f'<div class="small">{esc(br(data))}</div></div>')
            body.append("</div>")

        open(os.path.join(destino, slug + ".md"), "w", encoding="utf-8").write(
            "\n".join(fm) + "\n" + "\n".join(body) + "\n")
        geradas += 1
    return geradas


# ----------------------------------------------------------------------------- diário oficial

def gerar_diario(diario, links, out_root):
    edicoes = sorted(diario.get("edicoes", []), key=lambda e: (s(e.get("data")), s(e.get("categoria")), s(e.get("numero"))))
    atos = sorted(diario.get("atos", []), key=lambda a: (a.get("edicao_id"), a.get("ordem") or 0))
    links_por_ato = defaultdict(list)
    for l in links:
        if l.get("ato_id"):
            links_por_ato[l["ato_id"]].append(l)

    por_edicao = defaultdict(list)
    for a in atos:
        por_edicao[a["edicao_id"]].append(a)

    destino = os.path.join(out_root, "content", "diario")
    os.makedirs(destino, exist_ok=True)
    for f in os.listdir(destino):
        if f.startswith("ed-") and f.endswith(".md"):
            os.remove(os.path.join(destino, f))

    geradas = 0
    for e in edicoes:
        numero = s(e["numero"])
        categoria = (s(e.get("categoria")) or "EXECUTIVO").upper()
        volume = s(e.get("volume"))
        data = s(e["data"])[:10]
        lista = sorted(por_edicao.get(e["id"], []), key=lambda a: a.get("ordem") or 0)
        slug = "ed-" + categoria.lower() + "-" + re.sub(r"[^a-z0-9]+", "-", numero.lower()).strip("-")
        cat_lbl = "Executivo" if categoria == "EXECUTIVO" else "Legislativo (Câmara)"
        titulo = f"Diário Oficial nº {numero}"
        desc = f"Diário Oficial nº {numero} de {br(data)} — {cat_lbl}: {len(lista)} {plural(len(lista), 'ato', 'atos')}."
        fm = [
            "---",
            f"title: {yq(titulo)}",
            f"date: {data}T00:00:00-03:00",
            f"numero: {yq(numero)}",
            f"volume: {yq(volume)}",
            f"categoria: {yq(categoria)}",
            f"categoria_label: {yq(cat_lbl)}",
            f"data_fmt: {yq(br(data))}",
            f"url_pdf: {yq(e.get('url_pdf'))}",
            f"arquivo: {yq(e.get('arquivo'))}",
            f"n_atos: {len(lista)}",
            f"description: {yq(desc)}",
            "---",
            "",
        ]
        corpo = []
        if lista:
            for a in lista:
                tag = esc(s(a.get("tipo")) or "ATO")
                titulo_a = esc(clean_ws(a.get("titulo")) or s(a.get("numero_ato")) or "Ato")
                partes = [f'<div class="ato-bloco" id="ato-{a.get("ordem") or 0}">',
                          f'<span class="tag">{tag}</span>',
                          f"<h3>{titulo_a}</h3>"]
                meta = []
                if a.get("orgao"):
                    meta.append(esc(a["orgao"]))
                if a.get("numero_ato"):
                    meta.append(esc(a["numero_ato"]))
                if a.get("pagina") is not None:
                    meta.append(f"p. {a['pagina']}")
                if meta:
                    partes.append(f'<p class="org">{" · ".join(meta)}</p>')
                partes.append(f'<p class="txt">{html_texto(a.get("texto") or "")}</p>')
                lks = links_por_ato.get(a["id"], [])
                if lks:
                    itens = []
                    for l in lks:
                        rot = RELACAO_LABEL.get(l.get("relacao"), "Cita")
                        itens.append(f'{esc(rot)}: <a href="{esc(l.get("url"))}">{esc(l.get("rotulo"))}</a>')
                    partes.append(f'<p class="fonte">{" · ".join(itens)}</p>')
                partes.append("</div>")
                corpo.append("\n".join(partes))
        else:
            corpo.append('<p class="vazio">Esta edição não tem atos registrados no acervo.</p>')
        if e.get("url_pdf"):
            corpo.append(f'<p class="ed-voltar">{link_pdf(esc(e["url_pdf"]), "PDF oficial da edição")}</p>')
        open(os.path.join(destino, slug + ".md"), "w", encoding="utf-8").write(
            "\n".join(fm) + "\n" + "\n".join(corpo) + "\n")
        geradas += 1
    return geradas


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", default="tmp/d1", help="pasta com normas.json, camara.json, diario.json (e links.json)")
    ap.add_argument("--repo", default=".", help="raiz do repositório entende-pinheiro")
    ap.add_argument("--pdf-base", default="https://pub-3eda2201bb394590866d3cf4542e982c.r2.dev/documentos")
    args = ap.parse_args()

    def carrega(nome, padrao):
        caminho = os.path.join(args.data, nome)
        if not os.path.exists(caminho):
            return padrao
        with open(caminho, encoding="utf-8") as fh:
            return json.load(fh)

    normas_data = carrega("normas.json", {})
    camara = carrega("camara.json", {})
    diario = carrega("diario.json", {})
    links = carrega("links.json", [])

    rel = {
        "normas": gerar_normas(normas_data, args.repo, args.pdf_base) if normas_data else 0,
        "sessoes": gerar_sessoes(camara, args.repo, normas_data=normas_data, falado=carrega_json(os.path.join(args.repo, "data", "sessoes_falado.json"), {})) if camara else 0,
        "vereadores": gerar_vereadores(camara, args.repo) if camara else 0,
        "diario": gerar_diario(diario, links, args.repo) if diario else 0,
    }
    print(json.dumps(rel, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
