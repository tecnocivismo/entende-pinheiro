#!/usr/bin/env python3
"""Funções comuns aos scripts do Diário Oficial (leitura do PocketBase, normalização, citações).

Usado por:
  diario_para_d1.py        — leva edições e atos para o D1 (gera SQL) ou para um SQLite local
  vincular_atos_normas.py  — extrai as citações de norma de cada ato e liga ao acervo (normas)
  gerar_paginas_diario.py  — gera as páginas do site (Hugo) a partir das edições e atos

Nada aqui acessa a rede: os dados entram como JSON exportado (adições/atos do PocketBase) e,
para normas, como JSON ou bancos SQLite local de teste.
"""

from __future__ import annotations

import json
import re
import unicodedata

# --------------------------------------------------------------------------- JSON

def ler_lista(caminho: str) -> list[dict]:
    """Lê uma lista JSON ou o envelope do PocketBase ({'items': [...]})."""
    with open(caminho, encoding="utf-8") as fh:
        texto = fh.read().strip()
    dados = json.loads(texto)
    if isinstance(dados, dict):
        for chave in ("items", "records", "result", "rows", "data"):
            if isinstance(dados.get(chave), list):
                return dados[chave]
        raise SystemExit(f"{caminho}: objeto JSON sem lista ('items' etc.)")
    if not isinstance(dados, list):
        raise SystemExit(f"{caminho}: esperava uma lista de registros")
    return dados


def s(valor) -> str:
    if valor is None:
        return ""
    return str(valor).strip()


def inteiro(valor):
    try:
        return int(str(valor).strip())
    except (TypeError, ValueError):
        return None


def sql_texto(valor) -> str:
    """Literal de texto SQL (aspas simples dobradas)."""
    return "'" + s(valor).replace("'", "''") + "'"


def sql_ou_null(valor) -> str:
    """Texto ou NULL quando vazio (para números como pagina/ordem)."""
    if valor is None or s(valor) == "":
        return "NULL"
    return sql_texto(valor)


# --------------------------------------------------------------------------- normalização

_ACENTOS = {
    "á": "a", "à": "a", "â": "a", "ã": "a", "ä": "a",
    "é": "e", "è": "e", "ê": "e", "ë": "e",
    "í": "i", "ì": "i", "î": "i", "ï": "i",
    "ó": "o", "ò": "o", "ô": "o", "õ": "o", "ö": "o",
    "ú": "u", "ù": "u", "û": "u", "ü": "u",
    "ç": "c", "ñ": "n",
}
_ACENTOS.update({"º": "o", "°": "o", "ª": "a", "–": "-", "—": "-"})
_ACENTOS.update({k.upper(): v for k, v in list(_ACENTOS.items())})
_TABELA = str.maketrans(_ACENTOS)


def minusculas(sem_acento_texto: str) -> str:
    """Minúsculas sem acento, mantendo 1 caractere por caractere (índices alinhados ao original)."""
    return sem_acento_texto.translate(_TABELA).lower()


def colapsar(texto: str) -> str:
    return re.sub(r"\s+", " ", texto or "").strip()


# --------------------------------------------------------------------------- edições e atos

CATEGORIAS = ("EXECUTIVO", "LEGISLATIVO")


def normaliza_edicao(rec: dict) -> dict:
    return {
        "id": rec.get("id"),
        "numero": s(rec.get("numero")),
        "volume": s(rec.get("volume")),
        "data": s(rec.get("data"))[:10],
        "categoria": (s(rec.get("categoria")) or "EXECUTIVO").upper(),
        "url_pdf": s(rec.get("url_pdf")),
        "arquivo": s(rec.get("arquivo")),
    }


def normaliza_ato(rec: dict) -> dict:
    return {
        "id": rec.get("id"),
        "edicao_id": rec.get("edicao_id"),
        "edicao_numero": s(rec.get("edicao_numero")),
        "ordem": inteiro(rec.get("ordem")),
        "tipo": s(rec.get("tipo")).upper(),
        "numero_ato": s(rec.get("numero_ato")),
        "ano": s(rec.get("ano")),
        "orgao": s(rec.get("orgao")),
        "titulo": colapsar(s(rec.get("titulo"))),
        "texto": s(rec.get("texto")),
        "pagina": inteiro(rec.get("pagina")),
    }


def chave_edicao(categoria: str, numero: str, volume: str) -> tuple[str, str, str]:
    return (categoria, numero, volume)


def resolver_edicao(ato: dict, edicoes: list[dict]) -> dict | None:
    """Descobre de que edição o ato é.

    O ato no PocketBase guarda só o número da edição. Alguns números existem nas duas
    categorias (0057, 0062, 0084, 0085): nesses casos o órgão decide — ato da Câmara
    Municipal de Pinheiro vai para a edição LEGISLATIVO; o resto, para a EXECUTIVO.
    """
    if ato.get("edicao_id") is not None:
        for e in edicoes:
            if e.get("id") == ato["edicao_id"]:
                return e
    candidatas = [e for e in edicoes if e["numero"] == ato["edicao_numero"]]
    if not candidatas:
        return None
    if len(candidatas) == 1:
        return candidatas[0]
    orgao = minusculas(ato.get("orgao", ""))
    if "camara" in orgao:
        for e in candidatas:
            if e["categoria"] == "LEGISLATIVO":
                return e
    for e in candidatas:
        if e["categoria"] == "EXECUTIVO":
            return e
    return candidatas[0]


# --------------------------------------------------------------------------- citações de norma

# tipo citado -> família usada no índice das normas
FAMILIA_POR_TIPO_CITADO = {
    "lei": "lei",
    "lei ordinaria": "lei",
    "lei municipal": "lei",
    "lei complementar": "lei",
    "lei organica": "lei_organica",
    "decreto legislativo": "decreto_legislativo",
    "decreto": "decreto",
    "decreto municipal": "decreto",
    "resolucao": "resolucao",
    "portaria": "portaria",
}

FAMILIA_POR_TIPO_NORMA = {
    "lei_ordinaria": "lei",
    "lei_complementar": "lei",
    "lei_organica": "lei_organica",
    "decreto_legislativo": "decreto_legislativo",
    "decreto": "decreto",
    "resolucao": "resolucao",
    "portaria": "portaria",
    "codigo_posturas": "codigo",
    "regimento_interno": "regimento",
}

_TIPOS_ATO_PUBLICA = {"LEI", "LEI COMPLEMENTAR", "LEI ORDINARIA", "LEI MUNICIPAL",
                      "DECRETO", "DECRETO LEGISLATIVO", "RESOLUCAO", "PORTARIA"}

_ANO_OU_DATA = r"(?:\s*/\s*(\d{2,4})|\s*[,]?\s*de\s+(?:\d{1,2}\s+de\s+[a-z]+\s+de\s+)?(\d{2,4}))"

_PADROES = [
    ("decreto legislativo", re.compile(r"\bdecreto\s+legislativo\s+(?:n\s*[o.]?\s*)?(\d[\d.]*)" + _ANO_OU_DATA)),
    ("lei organica", re.compile(r"\blei\s+organica\b")),
    ("lei", re.compile(r"\blei\s+(?:(?:municipal|ordinaria|complementar)\s+)?(?:n\s*[o.]?\s*)?(\d[\d.]*)" + _ANO_OU_DATA)),
    ("decreto", re.compile(r"\bdecreto\s+(?!(?:legislativo)\b)(?:(?:municipal|executivo)\s+)?(?:n\s*[o.]?\s*)?(\d[\d.]*)" + _ANO_OU_DATA)),
    ("resolucao", re.compile(r"\bresolucao\s+(?:n\s*[o.]?\s*)?(\d[\d.]*)" + _ANO_OU_DATA)),
    ("portaria", re.compile(r"\bportaria\s+(?:n\s*[o.]?\s*)?(\d[\d.]*)" + _ANO_OU_DATA)),
]


def normaliza_ano(ano: str) -> str | None:
    """'78' -> '1978'; '2026' -> '2026'."""
    a = s(ano)
    if not a.isdigit():
        return None
    if len(a) == 2:
        return ("19" if int(a) > 50 else "20") + a
    return a


def parse_numero(numero: str, data: str = ""):
    """'2.995/2026' -> (2995, '2026'); '002/2026' -> (2, '2026'); '7' + data 2026 -> (7, '2026')."""
    n = s(numero)
    m = re.match(r"^\s*(\d[\d\.]*)\s*/\s*(\d{2,4})\s*$", n)
    if m:
        num = int(m.group(1).replace(".", ""))
        ano = m.group(2)
        if len(ano) == 2:
            ano = ("19" if int(ano) > 50 else "20") + ano
        return num, ano
    if re.match(r"^\s*\d+\s*$", n):
        ano = s(data)[:4]
        return int(n.strip()), ano or None
    return None, None


def indice_normas(normas: list[dict]) -> dict:
    """Índice (familia, numero, ano) -> norma e familia -> norma sem número (Lei Orgânica)."""
    idx: dict = {}
    sem_numero: dict = {}
    for rec in normas:
        norma_id = s(rec.get("id"))
        tipo = s(rec.get("tipo")).lower()
        familia = FAMILIA_POR_TIPO_NORMA.get(tipo)
        if not norma_id or not familia:
            continue
        num, ano = parse_numero(rec.get("numero"), rec.get("data"))
        if num is None:
            sem_numero.setdefault(familia, rec)
            continue
        idx[(familia, num, ano)] = rec
    return {"por_numero": idx, "sem_numero": sem_numero}


def _relacao(antes: str, ato: dict, tipo_citado: str, numero_citado: str, ano_citado: str, norma: dict) -> str:
    # publica: o ato é a própria lei/decreto com o mesmo número
    if ato.get("tipo") in _TIPOS_ATO_PUBLICA:
        na, aa = parse_numero(ato.get("numero_ato"), ato.get("ano") or "")
        if na is not None and aa == ano_citado:
            nn, an = parse_numero(norma.get("numero"), norma.get("data"))
            if nn == na:
                return "publica"
    janela = antes[-140:]
    if re.search(r"\bregulamenta", janela):
        return "regulamenta"
    if re.search(r"\brevoga", janela):
        return "revoga"
    if re.search(r"\baltera", janela):
        return "altera"
    return "cita"


def citacoes_no_texto(texto: str, ato: dict, normas_idx: dict) -> list[dict]:
    """Devolve as normas do acervo citadas em `texto`: {norma, relacao, tipo_citado, numero_citado, trecho}.

    O pareamento compara tipo (família), número e ano — os dois lados passam pela mesma
    normalização (pontos e zeros à esquerda não contam; sem ano no número, vale o ano da norma).
    """
    norm = minusculas(texto or "")
    achados: dict[str, dict] = {}
    for tipo_citado, padrao in _PADROES:
        familia = FAMILIA_POR_TIPO_CITADO[tipo_citado]
        for m in padrao.finditer(norm):
            if tipo_citado == "lei organica":
                rec = normas_idx["sem_numero"].get("lei_organica")
                if not rec:
                    continue
                num_cit, ano_cit, numero_citado = None, None, "Lei Orgânica"
            else:
                ano = normaliza_ano(m.group(2) or m.group(3) or "")
                numero_citado = m.group(1) + ("/" + ano if ano else "")
                num_cit = int(m.group(1).replace(".", "")) if m.group(1) else None
                ano_cit = ano
                rec = normas_idx["por_numero"].get((familia, num_cit, ano_cit))
                if rec is None and familia == "lei_organica":
                    rec = normas_idx["sem_numero"].get("lei_organica")
                if rec is None:
                    continue
            norma_id = s(rec.get("id"))
            antes = norm[max(0, m.start() - 140):m.start()]
            rel = _relacao(antes, ato, tipo_citado, numero_citado or "", ano_cit or "", rec)
            inicio = max(0, m.start() - 70)
            fim = min(len(texto), m.end() + 90)
            trecho = colapsar(texto[inicio:fim])
            ordem_rel = {"publica": 5, "regulamenta": 4, "revoga": 3, "altera": 2, "cita": 1}
            atual = achados.get(norma_id)
            if atual is None or ordem_rel[rel] > ordem_rel[atual["relacao"]]:
                achados[norma_id] = {
                    "norma": rec,
                    "relacao": rel,
                    "tipo_citado": tipo_citado,
                    "numero_citado": numero_citado or "Lei Orgânica",
                    "trecho": trecho,
                }
    return list(achados.values())


def rotulo_norma(rec: dict) -> str:
    """'Lei Ordinária 2.995/2026' para o link no site."""
    tipo_label = s(rec.get("tipo_label"))
    if not tipo_label:
        mapa = {
            "lei_ordinaria": "Lei Ordinária", "lei_organica": "Lei Orgânica",
            "decreto_legislativo": "Decreto Legislativo", "resolucao": "Resolução",
            "portaria": "Portaria", "codigo_posturas": "Código de Posturas",
            "regimento_interno": "Regimento Interno", "decreto": "Decreto",
        }
        tipo_label = mapa.get(s(rec.get("tipo")).lower(), s(rec.get("tipo")))
    numero = s(rec.get("numero"))
    return f"{tipo_label} {numero}".strip()


def url_norma(norma_id: str) -> str:
    return "/normas/" + s(norma_id).lower() + "/"


def slug_edicao(categoria: str, numero: str) -> str:
    limpo = re.sub(r"[^a-z0-9]+", "-", minusculas(s(numero))).strip("-")
    return "ed-" + s(categoria).lower() + "-" + limpo
