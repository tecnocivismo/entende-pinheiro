#!/usr/bin/env python3
"""Traz os dados do D1 pinheiro-dados para tmp/d1, para o gerador das páginas.

Dois modos:
  1) Ao vivo: com CF_API_TOKEN no ambiente (token com permissão de leitura no D1),
     consulta o D1 pela API da Cloudflare. Use CF_ACCOUNT_ID / CF_D1_ID para trocar
     a conta ou o banco; sem eles, usa a conta e o banco do tecnocivismo.
  2) Cópia publicada: sem token (é o caso do build no Cloudflare Pages), baixa os
     JSON comprimidos da pasta dados/ do bucket público de documentos
     (pub-3eda2201bb394590866d3cf4542e982c.r2.dev).

Saída em --out (padrão tmp/d1):
  normas.json       {normas, dispositivos, partes, relacoes, alteracoes, fontes, glossario}
  camara.json       {sessao, presenca, cargo_mesa, pauta, votacao, voto, materia, ...}
  diario.json       {edicoes, atos}
  emendas.json      {emendas}  (tabela emendas_parlamentares)
  normas_meta.json  lista de normas (id, tipo, numero, data) para o vínculo ato↔norma
"""

from __future__ import annotations

import argparse
import gzip
import json
import os
import sys
import urllib.request

CONTA = os.environ.get("CF_ACCOUNT_ID", "c9037a1856b544308ee460aa7e9a7427")
D1 = os.environ.get("CF_D1_ID", "d1e35748-2524-447e-9c0d-090209d44f7d")
BASE_PUBLICA = "https://pub-3eda2201bb394590866d3cf4542e982c.r2.dev/dados"

TABELAS_NORMAS = ["normas", "dispositivos", "dispositivo_partes", "relacoes", "alteracoes", "fontes", "glossario", "norma_contexto"]
TABELAS_CAMARA = [
    "sessao", "presenca", "cargo_mesa", "pauta_ocorrencia", "votacao", "voto", "materia",
    "materia_proposicao", "materia_destinatario", "destinatario", "vereador", "vereador_autor",
    "vereador_partido", "pessoas", "mandatos", "autor_mandato", "autores", "comissoes",
    "comissao_membros", "mesa_diretora", "afastamentos", "subtipos_ato", "proposicao_autor",
    "sessao_video",
]
PROPS_COLS = "id, tipo, identificacao, numero, ano, situacao, subtipo, ementa, objeto, tema, local, arquivo_pdf, origem_registro"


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


def baixar(nome: str):
    url = f"{BASE_PUBLICA}/{nome}.json.gz"
    try:
        with urllib.request.urlopen(url, timeout=120) as resp:
            return json.loads(gzip.decompress(resp.read()).decode("utf-8"))
    except Exception as exc:  # noqa: BLE001
        raise SystemExit(f"não consegui baixar {url}: {exc}")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default="tmp/d1")
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)

    ao_vivo = bool(os.environ.get("CF_API_TOKEN"))
    if ao_vivo:
        normas = {t: consultar(f"SELECT * FROM {t}") for t in TABELAS_NORMAS}
        normas["partes"] = normas.pop("dispositivo_partes")
        camara = {t: consultar(f"SELECT * FROM {t}") for t in TABELAS_CAMARA}
        camara["pauta"] = camara.pop("pauta_ocorrencia")
        camara["proposicoes"] = consultar(f"SELECT {PROPS_COLS} FROM proposicoes")
        camara["transcricao"] = consultar("SELECT youtube_id, sessao_id, idioma, metodo, fonte_url, capturado_em, duracao_video_seg, ultimo_trecho_seg, total_segmentos, faixa_completa, revisao_humana FROM sessao_transcricao")
        diario = {
            "edicoes": consultar("SELECT * FROM diario_edicao ORDER BY id"),
            "atos": consultar("SELECT * FROM diario_ato ORDER BY id"),
        }
        emendas = {"emendas": consultar("SELECT * FROM emendas_parlamentares ORDER BY id")}
    else:
        normas = baixar("normas")
        camara = baixar("camara")
        diario = baixar("diario")
        try:
            emendas = baixar("emendas")
        except SystemExit:
            emendas = {"emendas": []}

    def gravar(nome, obj):
        with open(os.path.join(args.out, nome), "w", encoding="utf-8") as fh:
            json.dump(obj, fh, ensure_ascii=False, separators=(",", ":"))

    gravar("normas.json", normas)
    gravar("camara.json", camara)
    gravar("diario.json", diario)
    gravar("emendas.json", emendas)
    gravar("normas_meta.json", normas.get("normas", []))
    print(json.dumps({
        "modo": "ao vivo (D1)" if ao_vivo else "copia publicada (R2)",
        "normas": len(normas.get("normas", [])),
        "sessoes": len(camara.get("sessao", [])),
        "edicoes": len(diario.get("edicoes", [])),
        "atos": len(diario.get("atos", [])),
        "emendas": len(emendas.get("emendas", [])),
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
