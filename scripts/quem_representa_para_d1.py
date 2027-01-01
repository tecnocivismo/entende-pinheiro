#!/usr/bin/env python3
"""Gera o SQL de carga das tabelas de "Quem representa Pinheiro" para o D1 pinheiro-dados.

Entrada: JSON com a lista de parlamentares (resultado da coleta de 01/01/2027,
gravado em results/quem-representa-dados.json).

Saída (padrão tmp/quem-representa-d1/):
  statements.json   lista de instruções SQL prontas, uma por item (CREATE/INDEX e INSERT em lote)
  *.sql             os mesmos comandos agrupados em arquivos de até 70 mil caracteres
  conferencia.json  contagens conferidas num SQLite local

Com --sqlite caminho.sqlite: aplica tudo num SQLite local (cópia de teste) e confere as contagens.
Nada é executado no D1 por este script.

Uso:
  python3 scripts/quem_representa_para_d1.py --dados results/quem-representa-dados.json
  python3 scripts/quem_representa_para_d1.py --dados ... --sqlite tmp/pinheiro-teste.sqlite
"""

from __future__ import annotations

import argparse
import json
import os
import sqlite3

LIMITE_BLOCO = 70000
POR_LOTE = 40
CARGO = {"sen": "senador", "fed": "deputado_federal", "est": "deputado_estadual"}
CAMPOS_PARLAMENTAR = [
    "slug", "casa", "nome", "nome_completo", "partido", "federacao", "coligacao", "situacao",
    "sq_candidato", "numero_candidato", "ano_eleicao", "votos_pinheiro", "votos_ma", "pct_pinheiro",
    "posicao_pinheiro", "total_candidatos_cargo", "nascimento", "naturalidade", "escolaridade",
    "ocupacao", "bens_total", "foto_url", "email", "telefone", "gabinete", "perfil_url", "observacao",
]
CAMPOS_ELEICAO = [
    "slug", "ano", "turno", "cargo", "partido", "federacao", "coligacao", "sq_candidato",
    "numero_candidato", "situacao", "votos_pinheiro", "votos_ma", "pct_pinheiro", "posicao_pinheiro",
    "total_candidatos_cargo", "total_bens",
]
CAMPOS_BEM = ["slug", "ano", "ordem", "tipo", "descricao", "valor"]
CAMPOS_EMENDA = [
    "id", "slug", "parlamentar_nome", "ano", "numero", "categoria", "area", "objeto",
    "valor_investimento", "valor_custeio", "situacao", "data_aceite", "fonte",
]


def sql_valor(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "1" if v else "0"
    if isinstance(v, (int, float)):
        return repr(v) if isinstance(v, float) else str(v)
    return "'" + str(v).replace("'", "''") + "'"


def lote_insert(tabela, campos, linhas):
    """Uma instrução INSERT OR REPLACE com até POR_LOTE linhas."""
    out = []
    for i in range(0, len(linhas), POR_LOTE):
        pedaco = linhas[i:i + POR_LOTE]
        vals = ",\n".join("(" + ", ".join(sql_valor(v) for v in linha) + ")" for linha in pedaco)
        out.append(f"INSERT OR REPLACE INTO {tabela} ({', '.join(campos)}) VALUES\n{vals};")
    return out


def statements_dados(parlamentares):
    parls, eleicoes, bens, emendas = [], [], [], []
    for p in parlamentares:
        slide = {}
        slide.update({
            "slug": p["slug"], "casa": p["casa"], "nome": p["nome"], "nome_completo": p.get("nome_completo"),
            "partido": p.get("partido"), "federacao": p.get("fed"), "coligacao": p.get("colig"),
            "situacao": p.get("sit"), "sq_candidato": p.get("sq"), "numero_candidato": p.get("nr"),
            "ano_eleicao": 2026, "votos_pinheiro": p.get("vp"), "votos_ma": p.get("vm"),
            "pct_pinheiro": p.get("pct"), "posicao_pinheiro": p.get("pos"),
            "total_candidatos_cargo": p.get("totc"), "nascimento": p.get("nasc"),
            "naturalidade": p.get("nat"), "escolaridade": p.get("esc"), "ocupacao": p.get("ocup"),
            "bens_total": p.get("bens"), "foto_url": p.get("foto"), "email": p.get("email"),
            "telefone": p.get("tel"), "gabinete": p.get("gab"), "perfil_url": p.get("perfil"),
            "observacao": p.get("obs"),
        })
        parls.append([slide.get(c) for c in CAMPOS_PARLAMENTAR])

        eleicoes.append([
            p["slug"], 2026, 1, CARGO.get(p["casa"], p["casa"]), p.get("partido"), p.get("fed"),
            p.get("colig"), p.get("sq"), p.get("nr"), p.get("sit"), p.get("vp"), p.get("vm"),
            p.get("pct"), p.get("pos"), p.get("totc"), p.get("bens"),
        ])

        for i, b in enumerate(p.get("bensTop") or [], start=1):
            bens.append([p["slug"], 2026, i, b.get("t"), b.get("d"), b.get("v")])

        for e in p.get("emendas") or []:
            emendas.append([
                e.get("id"), p["slug"], p.get("nome"), e.get("ano"), e.get("numero"), e.get("cat"),
                e.get("area"), e.get("objeto"), e.get("vinv"), e.get("vcust"), e.get("sit"),
                e.get("aceite"), "Transferegov · Transferências Especiais",
            ])

    sts = []
    sts += lote_insert("parlamentar_ma", CAMPOS_PARLAMENTAR, parls)
    sts += lote_insert("parlamentar_eleicao_ma", CAMPOS_ELEICAO, eleicoes)
    sts += lote_insert("parlamentar_bem_ma", CAMPOS_BEM, bens)
    sts += lote_insert("emendas_parlamentares_ma", CAMPOS_EMENDA, emendas)
    return sts, {"parlamentar_ma": len(parls), "parlamentar_eleicao_ma": len(eleicoes),
                 "parlamentar_bem_ma": len(bens), "emendas_parlamentares_ma": len(emendas)}


def quebra_em_arquivos(statements, prefixo, outdir, limite=LIMITE_BLOCO):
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


def ddl_statements(caminho_ddl):
    txt = open(caminho_ddl, encoding="utf-8").read()
    partes = [p.strip() for p in txt.split(";") if p.strip() and not all(l.strip().startswith("--") or not l.strip() for l in p.strip().splitlines())]
    return [p + ";" for p in partes]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dados", required=True)
    ap.add_argument("--out", default="tmp/quem-representa-d1")
    ap.add_argument("--ddl", default="migrations/0003_quem_representa_ma.sql")
    ap.add_argument("--sqlite")
    args = ap.parse_args()

    dados = json.load(open(args.dados, encoding="utf-8"))
    parlamentares = dados["parlamentares"] if isinstance(dados, dict) else dados
    os.makedirs(args.out, exist_ok=True)

    ddl = ddl_statements(args.ddl)
    inserir, contagens = statements_dados(parlamentares)
    todos = ddl + inserir

    json.dump(todos, open(os.path.join(args.out, "statements.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    arqs = quebra_em_arquivos(todos, "quem-representa-d1", args.out)

    conferencia = {"esperado": contagens, "arquivos_sql": arqs, "statements": len(todos)}
    if args.sqlite:
        con = sqlite3.connect(args.sqlite)
        con.executescript("\n".join(todos))
        con.commit()
        for t in contagens:
            conferencia.setdefault("conferido", {})[t] = con.execute(f"SELECT count(*) FROM {t}").fetchone()[0]
        conferencia["conferido"]["emendas_soma_investimento"] = con.execute(
            "SELECT COALESCE(SUM(valor_investimento),0) FROM emendas_parlamentares_ma").fetchone()[0]
        con.close()
    json.dump(conferencia, open(os.path.join(args.out, "conferencia.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps(conferencia, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
