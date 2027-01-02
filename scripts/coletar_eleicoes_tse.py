#!/usr/bin/env python3
"""Coleta os resultados oficiais do TSE em Pinheiro e gera SQL de carga no D1.

Fontes (arquivos de resultado unificado, 100% das urnas):
  prefeito  — https://resultados.tse.jus.br/oficial/ele2024/619/dados/ma/ma08699-c0011-e000619-u.json
  vereador  — https://resultados.tse.jus.br/oficial/ele2024/619/dados/ma/ma08699-c0013-e000619-u.json

Município TSE 08699 (IBGE 2108603), eleição 2024 (código 619), turno 1.
Gera INSERT ... ON CONFLICT DO UPDATE para as tabelas:
  eleicao_candidato  (ano, cargo, turno, sq_candidato únicos)
  eleicao_totais     (ano, cargo, turno, municipio_ibge únicos)

Uso:
  python3 scripts/coletar_eleicoes_tse.py --out tmp/eleicoes-2024.sql
  python3 scripts/coletar_eleicoes_tse.py --sqlite tmp/pinheiro.sqlite
  python3 scripts/coletar_eleicoes_tse.py --json tmp/eleicoes-2024.json

Para outro pleito, passe --url-prefeito e --url-vereador (ou --ano) com os
arquivos oficiais do TSE. Sem rede, use --entrada com JSONs já baixados.
"""

from __future__ import annotations

import argparse
import json
import sqlite3
import sys
import urllib.request
from pathlib import Path

MUNICIPIO_IBGE = "2108603"
FONTE = "TSE/TRE-MA"
URL_PREFEITO = "https://resultados.tse.jus.br/oficial/ele2024/619/dados/ma/ma08699-c0011-e000619-u.json"
URL_VEREADOR = "https://resultados.tse.jus.br/oficial/ele2024/619/dados/ma/ma08699-c0013-e000619-u.json"

CARGOS = {
    "prefeito": "prefeito",
    "vereador": "vereador",
}


def baixar(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": "entende-pinheiro/1.0 (+pinheiro.tecnocivismo.com.br)"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.loads(resp.read().decode("utf-8"))


def num(v) -> float | None:
    if v is None:
        return None
    s = str(v).strip().replace(".", "").replace(",", ".")
    if not s:
        return None
    try:
        return float(s)
    except ValueError:
        return None


def inteiro(v) -> int:
    try:
        return int(float(str(v).strip().replace(".", "").replace(",", ".")))
    except (TypeError, ValueError):
        return 0


def candidatos(dados: dict, cargo: str, ano: int = 2024) -> list[dict]:
    """Percorre carg[].agr[].par[].cand[] e devolve as linhas de candidato."""
    out = []
    for c in dados.get("carg", []):
        for agr in c.get("agr", []):
            coligacao = agr.get("nm") if agr.get("tp") in ("c", "f") else None
            for par in agr.get("par", []):
                partido = par.get("sg") or par.get("nm")
                for cand in par.get("cand", []):
                    sq = str(cand.get("sqcand") or "").strip()
                    if not sq:
                        continue
                    vs = (cand.get("vs") or [{}])[0] if cargo == "prefeito" else {}
                    out.append({
                        "ano": ano,
                        "cargo": cargo,
                        "turno": 1,
                        "sq_candidato": sq,
                        "numero": str(cand.get("n") or "").strip() or None,
                        "nome": str(cand.get("nm") or "").strip(),
                        "nome_urna": str(cand.get("nmu") or "").strip() or None,
                        "partido": partido,
                        "coligacao": coligacao,
                        "situacao": str(cand.get("st") or "").strip() or None,
                        "eleito": 1 if cand.get("e") == "s" else 0,
                        "votos": inteiro(cand.get("vap")),
                        "pct_validos": num(cand.get("pvap")),
                        "vice_nome": str(vs.get("nm") or "").strip() or None,
                        "vice_partido": str(vs.get("sgp") or "").strip() or None,
                        "fonte": FONTE,
                        "fonte_url": None,
                    })
    return out


def totais(dados: dict, cargo: str, ano: int = 2024) -> dict:
    e = dados.get("e", {})
    v = dados.get("v", {})
    s = dados.get("s", {})
    carg = (dados.get("carg") or [{}])[0]
    vagas = inteiro(carg.get("vag")) or None
    validos = inteiro(v.get("vv"))
    quociente = validos // vagas if vagas else None
    return {
        "ano": ano,
        "cargo": cargo,
        "turno": 1,
        "municipio_ibge": MUNICIPIO_IBGE,
        "eleitores_aptos": inteiro(e.get("te")) or None,
        "comparecimento": inteiro(e.get("c")) or None,
        "abstencoes": inteiro(e.get("a")) or None,
        "votos_validos": validos or None,
        "votos_brancos": inteiro(v.get("vb")) or None,
        "votos_nulos": inteiro(v.get("tvn")) or None,
        "vagas": vagas,
        "quociente_eleitoral": quociente,
        "urnas_pct": num(s.get("pst")),
        "fonte": FONTE,
        "fonte_url": None,
    }


def sql_valor(v) -> str:
    if v is None:
        return "NULL"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def gerar_sql(cand: list[dict], tots: list[dict]) -> list[str]:
    stmts = []
    for r in tots:
        cols = list(r.keys())
        updates = ", ".join(f"{c}=excluded.{c}" for c in cols if c not in ("ano", "cargo", "turno", "municipio_ibge"))
        stmts.append(
            "INSERT INTO eleicao_totais (" + ", ".join(cols) + ") VALUES ("
            + ", ".join(sql_valor(r[c]) for c in cols) + ") ON CONFLICT DO UPDATE SET " + updates + ";"
        )
    for r in cand:
        cols = list(r.keys())
        updates = ", ".join(f"{c}=excluded.{c}" for c in cols if c not in ("ano", "cargo", "turno", "sq_candidato"))
        stmts.append(
            "INSERT INTO eleicao_candidato (" + ", ".join(cols) + ") VALUES ("
            + ", ".join(sql_valor(r[c]) for c in cols) + ") ON CONFLICT DO UPDATE SET " + updates + ";"
        )
    return stmts


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--url-prefeito", default=URL_PREFEITO)
    ap.add_argument("--url-vereador", default=URL_VEREADOR)
    ap.add_argument("--entrada", default="", help="pasta com prefeito.json e vereador.json (em vez de baixar)")
    ap.add_argument("--ano", type=int, default=2024)
    ap.add_argument("--out", default="", help="arquivo .sql de saída")
    ap.add_argument("--json", dest="json_out", default="", help="arquivo .json de saída")
    ap.add_argument("--sqlite", default="", help="aplica numa cópia local do D1 (SQLite)")
    args = ap.parse_args()

    if args.entrada:
        base = Path(args.entrada)
        dados = {
            "prefeito": json.loads((base / "prefeito.json").read_text(encoding="utf-8")),
            "vereador": json.loads((base / "vereador.json").read_text(encoding="utf-8")),
        }
        urls = {"prefeito": args.url_prefeito, "vereador": args.url_vereador}
    else:
        urls = {"prefeito": args.url_prefeito, "vereador": args.url_vereador}
        dados = {k: baixar(u) for k, u in urls.items()}

    todos_cand, todos_tot = [], []
    for cargo in ("prefeito", "vereador"):
        cs = candidatos(dados[cargo], cargo, args.ano)
        for c in cs:
            c["fonte_url"] = urls[cargo]
        t = totais(dados[cargo], cargo, args.ano)
        t["fonte_url"] = urls[cargo]
        todos_cand.extend(cs)
        todos_tot.append(t)
        print(f"{cargo}: {len(cs)} candidatos, {t['votos_validos']} válidos", file=sys.stderr)

    stmts = gerar_sql(todos_cand, todos_tot)
    sql = "-- Resultados oficiais do TSE em Pinheiro/MA (2024) — gerado por scripts/coletar_eleicoes_tse.py\n"
    sql += "-- Fontes: " + urls["prefeito"] + " ; " + urls["vereador"] + "\n"
    sql += "\n".join(stmts) + "\n"

    if args.out:
        Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        Path(args.out).write_text(sql, encoding="utf-8")
        print(f"SQL gravado em {args.out} ({len(stmts)} comandos)", file=sys.stderr)
    elif not (args.sqlite or args.json_out):
        print(sql)

    if args.json_out:
        Path(args.json_out).parent.mkdir(parents=True, exist_ok=True)
        Path(args.json_out).write_text(json.dumps({"candidatos": todos_cand, "totais": todos_tot}, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"JSON gravado em {args.json_out}", file=sys.stderr)

    if args.sqlite:
        con = sqlite3.connect(args.sqlite)
        con.executescript(sql)
        con.commit()
        con.close()
        print(f"Aplicado em {args.sqlite}", file=sys.stderr)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
