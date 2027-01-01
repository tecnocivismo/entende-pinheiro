#!/usr/bin/env python3
"""Gera os dados derivados dos vereadores para a página /vereadores/.

Lê tmp/d1/camara.json (export do D1 pinheiro-dados) e grava:
  data/vereadores.json           por slug: legislaturas, situação de mandato,
                                 mesa diretora e alinhamento com o Executivo
  data/vereadores_resumo.json    totais para o resumo e os filtros da página

Critérios (explicados em content/vereadores/_index.md):
  - Legislatura em que atuou: presença ou voto em sessão da legislatura (38 ou
    39), mais mandato de titular do TSE (autor_mandato.eleito).
  - Em exercício: presença registrada nas sessões do mês mais recente do acervo.
  - Suplente: não está em exercício, nunca foi titular e concorreu como suplente
    em 2024 (ou aparece como suplente em afastamentos).
  - Ex-vereador(a): foi eleito(a) titular e não está em exercício.
  - Alinhamento com o Executivo: votações nominais (tabela voto) de matérias de
    origem "Executivo" (tabela materia) na legislatura mais recente do vereador
    (a 39ª, quando atuou nela). Conta votos A Favor, Contra e Abstenção; o
    percentual é a favor dividido pelo total de votos registrados nessas
    votações.

Uso (na raiz do repositório):
  python3 scripts/gerar_vereadores_extras.py --data tmp/d1 --repo .
"""

from __future__ import annotations

import argparse
import json
import os
import re
import unicodedata
from collections import Counter, defaultdict

ESPACOS_RE = re.compile(r"\s+")


def s(v) -> str:
    if v is None:
        return ""
    return str(v).strip()


def clean_ws(v) -> str:
    return ESPACOS_RE.sub(" ", s(v)).strip()


def slugify(v) -> str:
    v = unicodedata.normalize("NFKD", clean_ws(v).lower())
    v = "".join(ch for ch in v if not unicodedata.combining(ch))
    v = re.sub(r"[^a-z0-9]+", "-", v).strip("-")
    return v or "x"


def data_normalizada(v) -> str:
    d = s(v)[:10]
    if len(d) == 4 and d.isdigit():
        return d + "-01-01"
    return d


LEG_PERIODO = {39: "2025–2028", 38: "2021–2024"}


def leg_num_mandato(m):
    leg = s(m.get("legislatura"))
    if "2025" in leg:
        return 39
    if "2021" in leg:
        return 38
    return {2024: 39, 2020: 38}.get(m.get("ano_eleicao"))


def calcular(camara):
    autores = camara.get("autores", [])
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

    materias = {m["id"]: m for m in camara.get("materia", [])}
    votacoes = {v["id"]: v for v in camara.get("votacao", [])}
    exec_votacao_ids = {
        vid for vid, v in votacoes.items()
        if (materias.get(v.get("materia_id")) or {}).get("origem") == "Executivo"
    }

    afastamentos_por_pessoa = defaultdict(list)
    for af in camara.get("afastamentos", []):
        if af.get("pessoa_id") is not None:
            afastamentos_por_pessoa[af["pessoa_id"]].append(af)

    mesa_por_pessoa = defaultdict(list)
    for m in camara.get("mesa_diretora", []):
        if m.get("pessoa_id") is not None:
            mesa_por_pessoa[m["pessoa_id"]].append(m)

    datas_sessao = [data_normalizada(x.get("data")) for x in sessoes if data_normalizada(x.get("data"))]
    mes_recente = max(datas_sessao)[:7] if datas_sessao else ""
    sessoes_recentes = {
        x["id"] for x in sessoes
        if data_normalizada(x.get("data"))[:7] == mes_recente
    }
    presentes_recentes = set()
    for r in camara.get("presenca", []):
        if r["sessao_id"] in sessoes_recentes:
            presentes_recentes.add(r["vereador_id"])

    extras = {}
    for a in autores:
        if clean_ws(a["nome"]).lower() == "executivo municipal":
            continue
        aid = a["id"]
        vids = vereadores_por_autor.get(aid, [])
        ms = mandatos_por_autor.get(aid, [])
        if not vids and not ms:
            continue
        slug = slugify(a["nome"])

        legs = set()
        for vid in vids:
            for sid in presencas_por_vereador.get(vid, set()):
                se = sessao_info.get(sid)
                if se and se.get("legislatura") in (38, 39):
                    legs.add(int(se["legislatura"]))
            for x in votos_por_vereador.get(vid, []):
                vv = votacoes.get(x["votacao_id"])
                se = sessao_info.get(vv["sessao_id"]) if vv else None
                if se and se.get("legislatura") in (38, 39):
                    legs.add(int(se["legislatura"]))
        for m in ms:
            if m.get("eleito"):
                ln = leg_num_mandato(m)
                if ln in (38, 39):
                    legs.add(ln)
        legs_ordem = sorted(legs, reverse=True)
        legs_ordem = sorted(legs, reverse=True)
        if legs_ordem == [39, 38]:
            legs_label = "39ª e 38ª legislaturas"
        elif legs_ordem == [39]:
            legs_label = "39ª legislatura"
        elif legs_ordem == [38]:
            legs_label = "38ª legislatura"
        else:
            legs_label = "Sem legislatura localizada"

        em_exercicio = any(v in presentes_recentes for v in vids)
        tem_titular = any(m.get("eleito") for m in ms)
        tem_suplente = any((not m.get("eleito")) and leg_num_mandato(m) == 39 for m in ms)
        mencao_suplente = any(
            "suplente" in (clean_ws(af.get("motivo")) + " " + clean_ws(af.get("evento"))).lower()
            for vid in vids for af in afastamentos_por_pessoa.get(vid, [])
        )
        if em_exercicio:
            situacao, situacao_label = "em-exercicio", "Em exercício"
        elif tem_titular:
            situacao, situacao_label = "ex-vereador", "Ex-vereador(a)"
        elif tem_suplente or mencao_suplente:
            situacao, situacao_label = "suplente", "Suplente"
        else:
            situacao, situacao_label = "sem-registro", "Sem registro"

        cargos_mesa = defaultdict(list)
        for vid in vids:
            for mm in mesa_por_pessoa.get(vid, []):
                ano = mm.get("ano_legislativo")
                cargo = clean_ws(mm.get("cargo"))
                if cargo and ano and ano not in cargos_mesa[cargo]:
                    cargos_mesa[cargo].append(ano)
        partes_mesa = []
        for cargo, anos in cargos_mesa.items():
            anos = sorted(anos)
            if len(anos) > 1 and anos == list(range(anos[0], anos[-1] + 1)):
                faixa = f"{anos[0]}–{anos[-1]}"
            else:
                faixa = ", ".join(str(x) for x in anos)
            partes_mesa.append(f"{cargo} ({faixa})")
        mesa_label = " · ".join(partes_mesa)

        leg_al = 39 if 39 in legs else (38 if 38 in legs else None)
        votos_exec = {}
        if leg_al:
            for vid in vids:
                for x in votos_por_vereador.get(vid, []):
                    if x["votacao_id"] in exec_votacao_ids:
                        vv = votacoes.get(x["votacao_id"])
                        se = sessao_info.get(vv["sessao_id"]) if vv else None
                        if se and s(se.get("legislatura")) == str(leg_al):
                            votos_exec[x["votacao_id"]] = x["voto"]
        ce = Counter(votos_exec.values())
        e_favor = ce.get("A Favor", 0)
        e_contra = ce.get("Contra", 0)
        e_abst = ce.get("Abstenção", 0)
        e_total = e_favor + e_contra + e_abst
        e_pct = round(100 * e_favor / e_total) if e_total else 0
        e_w_favor = round(100 * e_favor / e_total) if e_total else 0
        e_w_contra = round(100 * e_contra / e_total) if e_total else 0
        e_w_abst = max(0, 100 - e_w_favor - e_w_contra) if e_total else 0
        exec_leg_label = f"{leg_al}ª legislatura ({LEG_PERIODO[leg_al]})" if leg_al else ""

        extras[slug] = {
            "legislaturas": [str(x) for x in legs_ordem],
            "leg39": 39 in legs,
            "leg38": 38 in legs,
            "leg_anterior_so": (38 in legs and 39 not in legs),
            "legs_label": legs_label,
            "situacao": situacao,
            "situacao_label": situacao_label,
            "mesa": mesa_label,
            "exec_leg": str(leg_al) if leg_al else "",
            "exec_leg_label": exec_leg_label,
            "exec_total": e_total,
            "exec_favor": e_favor,
            "exec_contra": e_contra,
            "exec_abst": e_abst,
            "exec_pct": e_pct,
            "exec_w_favor": e_w_favor,
            "exec_w_contra": e_w_contra,
            "exec_w_abst": e_w_abst,
        }

    resumo = {
        "total": len(extras),
        "leg39": sum(1 for v in extras.values() if v.get("leg39")),
        "so38": sum(1 for v in extras.values() if v.get("leg_anterior_so")),
        "em_exercicio": sum(1 for v in extras.values() if v.get("situacao") == "em-exercicio"),
        "por_situacao": dict(Counter(v.get("situacao") for v in extras.values())),
    }
    return extras, resumo


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", default="tmp/d1", help="pasta com camara.json")
    ap.add_argument("--repo", default=".", help="raiz do repositório entende-pinheiro")
    args = ap.parse_args()

    caminho = os.path.join(args.data, "camara.json")
    if not os.path.exists(caminho):
        raise SystemExit(f"não achei {caminho}")
    with open(caminho, encoding="utf-8") as fh:
        camara = json.load(fh)
    extras, resumo = calcular(camara)

    destino = os.path.join(args.repo, "data")
    os.makedirs(destino, exist_ok=True)
    with open(os.path.join(destino, "vereadores.json"), "w", encoding="utf-8") as fh:
        json.dump(extras, fh, ensure_ascii=False, indent=1, sort_keys=True)
    with open(os.path.join(destino, "vereadores_resumo.json"), "w", encoding="utf-8") as fh:
        json.dump(resumo, fh, ensure_ascii=False, indent=1, sort_keys=True)
    print(json.dumps(resumo, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
