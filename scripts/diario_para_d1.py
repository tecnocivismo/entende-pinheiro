#!/usr/bin/env python3
"""Leva as edições e os atos do Diário Oficial (PocketBase temporário) para o D1 pinheiro-dados.

Entrada: dois JSON exportados das coleções temporárias do PocketBase
  --edicoes  diario_oficial  (numero, volume, data, categoria, url_pdf, arquivo)
  --atos     diario_atos     (edicao_numero, tipo, numero_ato, ano, orgao, titulo, texto, pagina, ordem)

Saída (padrão): arquivos .sql prontos para executar no D1, em --out (padrão tmp/diario-d1/):
  ddl_0001_diario.sql        CREATE TABLE/INDEX (idempotente)
  edicoes_NN.sql             INSERT OR IGNORE das edições que faltam
  atos_NN.sql                INSERT OR IGNORE dos atos que faltam (acha a edição por categoria+número+volume)

Com --sqlite caminho.sqlite: aplica tudo num banco SQLite local (cópia de teste) e confere as contagens.
Nada é executado no D1 por este script.

Uso:
  python3 scripts/diario_para_d1.py --edicoes tmp/pb_diario_oficial.json --atos tmp/pb_diario_atos.json
  python3 scripts/diario_para_d1.py --edicoes ... --atos ... --sqlite tmp/pinheiro-teste.sqlite
"""

from __future__ import annotations

import argparse
import json
import os
import sqlite3
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import diario_comum as dc  # noqa: E402

LIMITE_BLOCO = 70000  # caracteres por arquivo .sql (o D1 executa em lotes)


def quebra_em_arquivos(statements: list[str], prefixo: str, outdir: str, limite: int = LIMITE_BLOCO) -> list[str]:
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


def stmt_edicao(e: dict) -> str:
    return (
        "INSERT OR IGNORE INTO diario_edicao (numero, volume, data, categoria, url_pdf, arquivo) VALUES ("
        f"{dc.sql_texto(e['numero'])}, {dc.sql_texto(e['volume'])}, {dc.sql_texto(e['data'])}, "
        f"{dc.sql_texto(e['categoria'])}, {dc.sql_texto(e['url_pdf'])}, {dc.sql_texto(e['arquivo'])});"
    )


def stmt_ato(a: dict, e: dict) -> str:
    ordem = a["ordem"] if a["ordem"] is not None else 0
    pagina = "NULL" if a["pagina"] is None else str(a["pagina"])
    return (
        "INSERT OR IGNORE INTO diario_ato (edicao_id, ordem, tipo, numero_ato, ano, orgao, titulo, texto, pagina) "
        "SELECT id, "
        f"{ordem}, {dc.sql_texto(a['tipo'])}, {dc.sql_texto(a['numero_ato'])}, {dc.sql_texto(a['ano'])}, "
        f"{dc.sql_texto(a['orgao'])}, {dc.sql_texto(a['titulo'])}, {dc.sql_texto(a['texto'])}, {pagina} "
        "FROM diario_edicao "
        f"WHERE categoria = {dc.sql_texto(e['categoria'])} AND numero = {dc.sql_texto(e['numero'])} "
        f"AND volume = {dc.sql_texto(e['volume'])};"
    )


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--edicoes", required=True, help="JSON do PocketBase (coleção diario_oficial)")
    ap.add_argument("--atos", required=True, help="JSON do PocketBase (coleção diario_atos)")
    ap.add_argument("--out", default="tmp/diario-d1", help="pasta dos .sql gerados")
    ap.add_argument("--sqlite", help="aplica num SQLite local (teste) em vez de só gerar o SQL")
    ap.add_argument("--ddl", default="migrations/0001_diario.sql", help="arquivo do DDL")
    args = ap.parse_args()

    edicoes = [dc.normaliza_edicao(r) for r in dc.ler_lista(args.edicoes)]
    atos = [dc.normaliza_ato(r) for r in dc.ler_lista(args.atos)]
    ddl = open(args.ddl, encoding="utf-8").read()

    # edições válidas
    validas, problemas = [], []
    vistos = set()
    for e in edicoes:
        if not e["numero"] or not e["data"] or not e["url_pdf"]:
            problemas.append(f"edição sem numero/data/url_pdf: {e}")
            continue
        k = dc.chave_edicao(e["categoria"], e["numero"], e["volume"])
        if k in vistos:
            continue
        vistos.add(k)
        validas.append(e)

    # atos: resolve a edição e confere ordem (chave da edição + ordem)
    atos_ok, sem_edicao, sem_ordem, chaves_vistas = [], [], [], set()
    for a in atos:
        e = dc.resolver_edicao(a, validas)
        if e is None:
            sem_edicao.append(a)
            continue
        if a["ordem"] is None:
            sem_ordem.append(a)
            continue
        k = (e["categoria"], e["numero"], e["volume"], a["ordem"])
        if k in chaves_vistas:
            continue
        chaves_vistas.add(k)
        atos_ok.append((a, e))

    relatorio = {
        "edicoes_no_json": len(edicoes),
        "edicoes_validas": len(validas),
        "atos_no_json": len(atos),
        "atos_com_edicao": len(atos_ok),
        "atos_sem_edicao": len(sem_edicao),
        "atos_sem_ordem": len(sem_ordem),
        "problemas": problemas[:20],
    }

    if args.sqlite:
        con = sqlite3.connect(args.sqlite)
        con.executescript(ddl)
        antes_e = con.execute("SELECT count(*) FROM diario_edicao").fetchone()[0]
        antes_a = con.execute("SELECT count(*) FROM diario_ato").fetchone()[0]
        con.executemany(
            "INSERT OR IGNORE INTO diario_edicao (numero, volume, data, categoria, url_pdf, arquivo) VALUES (?,?,?,?,?,?)",
            [(e["numero"], e["volume"], e["data"], e["categoria"], e["url_pdf"], e["arquivo"]) for e in validas],
        )
        for a, e in atos_ok:
            con.execute(
                "INSERT OR IGNORE INTO diario_ato (edicao_id, ordem, tipo, numero_ato, ano, orgao, titulo, texto, pagina) "
                "SELECT id, ?, ?, ?, ?, ?, ?, ?, ? FROM diario_edicao WHERE categoria=? AND numero=? AND volume=?",
                (a["ordem"], a["tipo"], a["numero_ato"], a["ano"], a["orgao"], a["titulo"], a["texto"],
                 a["pagina"], e["categoria"], e["numero"], e["volume"]),
            )
        con.commit()
        depois_e = con.execute("SELECT count(*) FROM diario_edicao").fetchone()[0]
        depois_a = con.execute("SELECT count(*) FROM diario_ato").fetchone()[0]
        orfas = con.execute(
            "SELECT count(*) FROM diario_ato a LEFT JOIN diario_edicao e ON e.id=a.edicao_id WHERE e.id IS NULL"
        ).fetchone()[0]
        con.close()
        relatorio.update({
            "sqlite": args.sqlite,
            "edicoes_inseridas": depois_e - antes_e,
            "atos_inseridos": depois_a - antes_a,
            "total_edicoes": depois_e,
            "total_atos": depois_a,
            "atos_orfaos": orfas,
        })
    else:
        os.makedirs(args.out, exist_ok=True)
        for nome in os.listdir(args.out):
            if nome.endswith(".sql"):
                os.remove(os.path.join(args.out, nome))
        open(os.path.join(args.out, "ddl_0001_diario.sql"), "w", encoding="utf-8").write(ddl)
        relatorio["sql_ddl"] = os.path.join(args.out, "ddl_0001_diario.sql")
        relatorio["sql_edicoes"] = quebra_em_arquivos([stmt_edicao(e) for e in validas], "edicoes", args.out)
        relatorio["sql_atos"] = quebra_em_arquivos([stmt_ato(a, e) for a, e in atos_ok], "atos", args.out)
        relatorio["declaracoes_edicoes"] = len(validas)
        relatorio["declaracoes_atos"] = len(atos_ok)

    relatorio["amostra_sem_edicao"] = [
        {"edicao": a["edicao_numero"], "ordem": a["ordem"], "tipo": a["tipo"], "titulo": a["titulo"][:80]}
        for a in sem_edicao[:10]
    ]
    print(json.dumps(relatorio, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
