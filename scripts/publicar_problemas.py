#!/usr/bin/env python3
"""Gera as páginas públicas dos relatos aprovados (mapa_problemas.publicado = 1).

O envio pelo site (/api/relato) grava em mapa_problemas com status "a revisar" e
publicado = 0. A aprovação é manual: no D1, trocar o status para 'nao' (ou
'notif'/'resolvido') e publicado para 1; depois rodar este script para gerar
content/problemas/<codigo>.md (o build do Hugo publica a lista em /problemas/).

Uso: CF_API_TOKEN=... python3 scripts/publicar_problemas.py [--repo .]
"""

from __future__ import annotations

import argparse
import datetime as dt
import html
import json
import os
import re
import urllib.request

CONTA = os.environ.get("CF_ACCOUNT_ID", "c9037a1856b544308ee460aa7e9a7427")
D1 = os.environ.get("CF_D1_ID", "d1e35748-2524-447e-9c0d-090209d44f7d")
STATUS_LABEL = {"nao": "Não resolvido", "notif": "Notificado", "resolvido": "Resolvido"}


def consultar(sql: str):
    token = os.environ["CF_API_TOKEN"]
    url = f"https://api.cloudflare.com/client/v4/accounts/{CONTA}/d1/database/{D1}/query"
    req = urllib.request.Request(
        url,
        data=json.dumps({"sql": sql}).encode("utf-8"),
        headers={"authorization": f"Bearer {token}", "content-type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    if not data.get("success"):
        raise SystemExit(f"erro na consulta ao D1: {data.get('errors')}")
    return data["result"][0]["results"]


def slugify(v: str) -> str:
    v = (v or "").strip().lower()
    v = "".join(ch for ch in v if not (0x300 <= ord(ch) <= 0x36F))
    v = re.sub(r"[^a-z0-9]+", "-", v).strip("-")
    return v or "x"


def br(iso: str) -> str:
    iso = (iso or "")[:10]
    try:
        return dt.date.fromisoformat(iso).strftime("%d/%m/%Y")
    except ValueError:
        return iso


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--repo", default=".", help="raiz do repositório entende-pinheiro")
    args = ap.parse_args()

    linhas = consultar(
        "SELECT codigo, titulo, descricao, categoria, bairro, status, data_relato "
        "FROM mapa_problemas WHERE publicado = 1 ORDER BY data_relato DESC, id DESC"
    )
    destino = os.path.join(args.repo, "content", "problemas")
    os.makedirs(destino, exist_ok=True)
    for f in os.listdir(destino):
        if f.endswith(".md") and f not in ("_index.md", "relatar.md"):
            os.remove(os.path.join(destino, f))

    for r in linhas:
        codigo = (r.get("codigo") or "").strip()
        if not codigo:
            continue
        titulo = (r.get("titulo") or "").strip()
        descricao = (r.get("descricao") or "").strip()
        bairro = (r.get("bairro") or "").strip()
        categoria = (r.get("categoria") or "").strip()
        status = STATUS_LABEL.get((r.get("status") or "").strip(), (r.get("status") or "").strip())
        data = (r.get("data_relato") or "")[:10]
        fm = [
            "---",
            f"title: {json.dumps(titulo or codigo, ensure_ascii=False)}",
            f"date: {json.dumps(data)}",
            f"codigo: {json.dumps(codigo)}",
            f"bairro: {json.dumps(bairro, ensure_ascii=False)}",
            f"categoria: {json.dumps(categoria, ensure_ascii=False)}",
            f"status: {json.dumps(status, ensure_ascii=False)}",
            f"descricao: {json.dumps(descricao, ensure_ascii=False)}",
            'tipo_pagina: "problema"',
            f"description: {json.dumps(descricao[:160], ensure_ascii=False)}",
            "---",
            "",
            f'<p class="small">{html.escape(bairro)} · {html.escape(categoria)} · relato de {br(data)}</p>',
            f'<p>{html.escape(descricao)}</p>',
            "",
        ]
        open(os.path.join(destino, slugify(codigo) + ".md"), "w", encoding="utf-8").write("\n".join(fm))

    print(json.dumps({"publicados": len(linhas)}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
