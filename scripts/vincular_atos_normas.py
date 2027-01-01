#!/usr/bin/env python3
"""Liga os atos do Diário Oficial às normas do acervo (tabela normas do D1).

Para cada ato, procura citações de norma no texto ("Lei nº 2.995/2026", "Decreto 007/2026",
"Resolução 002/2026", "Lei Orgânica"), confere tipo + número + ano contra as normas existentes
e grava o vínculo em diario_ato_norma (relacao: publica | regulamenta | revoga | altera | cita).

Duas formas de rodar:

  # 1) gerar SQL para o D1, a partir dos JSON exportados
  python3 scripts/vincular_atos_normas.py \
      --edicoes tmp/pb_diario_oficial.json --atos tmp/pb_diario_atos.json \
      --normas tmp/normas_d1.json --out tmp/diario-d1 --links-json tmp/diario-links.json

  # 2) aplicar e conferir num SQLite local (cópia do dump com o Diário já carregado)
  python3 scripts/vincular_atos_normas.py --sqlite tmp/pinheiro-teste.sqlite

O JSON de normas precisa de: id, tipo, numero, data (e, se quiser, tipo_label).
Nada é executado no D1 por este script.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sqlite3
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import diario_comum as dc  # noqa: E402

LIMITE_BLOCO = 70000


def contar_citacoes(texto: str) -> dict:
    norm = dc.minusculas(texto or "")
    total = {}
    for tipo_citado, padrao in dc._PADROES:
        n = len(padrao.findall(norm))
        if n:
            total[tipo_citado] = total.get(tipo_citado, 0) + n
    return total


def stmt_link(categoria, numero, volume, ordem, norma_id, relacao, tipo_citado, numero_citado, trecho) -> str:
    return (
        "INSERT OR IGNORE INTO diario_ato_norma (ato_id, norma_id, relacao, tipo_citado, numero_citado, trecho) "
        f"SELECT a.id, {dc.sql_texto(norma_id)}, {dc.sql_texto(relacao)}, {dc.sql_texto(tipo_citado)}, "
        f"{dc.sql_texto(numero_citado)}, {dc.sql_texto(trecho)} "
        "FROM diario_ato a JOIN diario_edicao e ON e.id = a.edicao_id "
        f"WHERE e.categoria = {dc.sql_texto(categoria)} AND e.numero = {dc.sql_texto(numero)} "
        f"AND e.volume = {dc.sql_texto(volume)} AND a.ordem = {ordem} LIMIT 1;"
    )


def quebra(statements, prefixo, outdir, limite=LIMITE_BLOCO):
    arquivos, atual, tamanho, n = [], [], 0, 1
    for st in statements:
        if atual and tamanho + len(st) > limite:
            caminho = os.path.join(outdir, f"{prefixo}_{n:02d}.sql")
            open(caminho, "w", encoding="utf-8").write("\n".join(atual) + "\n")
            arquivos.append(caminho)
            atual, tamanho, n = [], 0, n + 1
        atual.append(st)
        tamanho += len(st) + 1
    if atual:
        caminho = os.path.join(outdir, f"{prefixo}_{n:02d}.sql")
        open(caminho, "w", encoding="utf-8").write("\n".join(atual) + "\n")
        arquivos.append(caminho)
    return arquivos


def rodar_json(args):
    edicoes = [dc.normaliza_edicao(r) for r in dc.ler_lista(args.edicoes)]
    atos = [dc.normaliza_ato(r) for r in dc.ler_lista(args.atos)]
    normas = dc.ler_lista(args.normas)
    idx = dc.indice_normas(normas)

    por_tipo = {}
    pares, links_json, sem_vinculo = [], [], 0
    for a in atos:
        e = dc.resolver_edicao(a, edicoes)
        if e is None or a["ordem"] is None:
            continue
        achados = dc.citacoes_no_texto(a["texto"], a, idx)
        for tipo, n in contar_citacoes(a["texto"]).items():
            reg = por_tipo.setdefault(tipo, {"citacoes": 0, "casadas": 0})
            reg["citacoes"] += n
        if not achados:
            sem_vinculo += 1
            continue
        achados.sort(key=lambda x: dc.s(x["norma"].get("id")))
        for x in achados:
            por_tipo.setdefault(x["tipo_citado"], {"citacoes": 0, "casadas": 0})["casadas"] += 1
            pares.append((e["categoria"], e["numero"], e["volume"], a["ordem"], x))
            links_json.append({
                "ato_id": a.get("id"),
                "categoria": e["categoria"], "numero_edicao": e["numero"], "volume": e["volume"],
                "ordem": a["ordem"], "norma_id": dc.s(x["norma"].get("id")),
                "rotulo": dc.rotulo_norma(x["norma"]), "url": dc.url_norma(x["norma"].get("id")),
                "relacao": x["relacao"],
            })

    os.makedirs(args.out, exist_ok=True)
    for nome in os.listdir(args.out):
        if nome.startswith("vinculos_") and nome.endswith(".sql"):
            os.remove(os.path.join(args.out, nome))
    stmts = [stmt_link(cat, num, vol, ordm, dc.s(x["norma"].get("id")), x["relacao"], x["tipo_citado"],
                       x["numero_citado"], x["trecho"]) for cat, num, vol, ordm, x in pares]
    arquivos = quebra(stmts, "vinculos", args.out)

    if args.links_json:
        open(args.links_json, "w", encoding="utf-8").write(json.dumps(links_json, ensure_ascii=False, indent=1))

    rel = {
        "atos_lidos": len(atos),
        "atos_sem_vinculo": sem_vinculo,
        "vinculos": len(pares),
        "por_tipo_citado": por_tipo,
        "sql": arquivos,
        "links_json": args.links_json,
        "normas_no_indice": len(idx["por_numero"]) + len(idx["sem_numero"]),
    }
    return rel


def rodar_sqlite(args):
    con = sqlite3.connect(args.sqlite)
    con.row_factory = sqlite3.Row
    normas = [dict(r) for r in con.execute("SELECT id, tipo, numero, data FROM normas")]
    idx = dc.indice_normas(normas)
    atos = con.execute(
        "SELECT a.id, a.ordem, a.tipo, a.numero_ato, a.ano, a.orgao, a.titulo, a.texto, a.pagina, "
        "e.categoria, e.numero AS edicao_numero, e.volume "
        "FROM diario_ato a JOIN diario_edicao e ON e.id = a.edicao_id ORDER BY e.data DESC, e.categoria, e.numero, a.ordem"
    ).fetchall()
    por_tipo, inseridos, sem_vinculo, atos_com_vinculo = {}, 0, 0, 0
    links_json = []
    for r in atos:
        ato = dict(r)
        achados = dc.citacoes_no_texto(r["texto"], ato, idx)
        for tipo, n in contar_citacoes(r["texto"]).items():
            por_tipo.setdefault(tipo, {"citacoes": 0, "casadas": 0})["citacoes"] += n
        if not achados:
            sem_vinculo += 1
            continue
        atos_com_vinculo += 1
        for x in achados:
            por_tipo.setdefault(x["tipo_citado"], {"citacoes": 0, "casadas": 0})["casadas"] += 1
            cur = con.execute(
                "INSERT OR IGNORE INTO diario_ato_norma (ato_id, norma_id, relacao, tipo_citado, numero_citado, trecho) "
                "VALUES (?,?,?,?,?,?)",
                (r["id"], dc.s(x["norma"].get("id")), x["relacao"], x["tipo_citado"], x["numero_citado"], x["trecho"]),
            )
            inseridos += cur.rowcount
            links_json.append({
                "ato_id": r["id"],
                "categoria": r["categoria"], "numero_edicao": r["edicao_numero"], "volume": r["volume"],
                "ordem": r["ordem"], "norma_id": dc.s(x["norma"].get("id")),
                "rotulo": dc.rotulo_norma(x["norma"]), "url": dc.url_norma(x["norma"].get("id")),
                "relacao": x["relacao"],
            })
    con.commit()
    total = con.execute("SELECT count(*) FROM diario_ato_norma").fetchone()[0]
    por_rel = dict(con.execute("SELECT relacao, count(*) FROM diario_ato_norma GROUP BY relacao").fetchall())
    con.close()
    if args.links_json:
        open(args.links_json, "w", encoding="utf-8").write(json.dumps(links_json, ensure_ascii=False, indent=1))
    return {
        "sqlite": args.sqlite,
        "atos_lidos": len(atos),
        "atos_com_vinculo": atos_com_vinculo,
        "atos_sem_vinculo": sem_vinculo,
        "vinculos_inseridos": inseridos,
        "vinculos_total": total,
        "por_relacao": por_rel,
        "por_tipo_citado": por_tipo,
        "normas_no_indice": len(idx["por_numero"]) + len(idx["sem_numero"]),
        "links_json": args.links_json,
    }


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--edicoes")
    ap.add_argument("--atos")
    ap.add_argument("--normas")
    ap.add_argument("--out", default="tmp/diario-d1")
    ap.add_argument("--links-json", help="grava aqui a lista de vínculos para o gerador de páginas")
    ap.add_argument("--sqlite", help="roda num SQLite local (normas, diario_ato e diario_edicao já carregados)")
    args = ap.parse_args()

    if args.sqlite:
        rel = rodar_sqlite(args)
    else:
        if not (args.edicoes and args.atos and args.normas):
            ap.error("sem --sqlite, informe --edicoes, --atos e --normas")
        rel = rodar_json(args)
    print(json.dumps(rel, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
