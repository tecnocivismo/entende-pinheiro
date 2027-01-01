#!/bin/sh
# Build do entende-pinheiro (Cloudflare Pages): traz os dados do D1, liga os atos
# do Diário às normas, gera as páginas em content/ e roda o Hugo.
set -eu

python3 scripts/exportar_d1.py --out tmp/d1

python3 - <<'PY'
import json
d = json.load(open("tmp/d1/diario.json", encoding="utf-8"))
json.dump(d["edicoes"], open("tmp/d1/ed.json", "w", encoding="utf-8"), ensure_ascii=False)
json.dump(d["atos"], open("tmp/d1/at.json", "w", encoding="utf-8"), ensure_ascii=False)
PY

python3 scripts/vincular_atos_normas.py \
  --edicoes tmp/d1/ed.json \
  --atos tmp/d1/at.json \
  --normas tmp/d1/normas_meta.json \
  --out tmp/d1/sql \
  --links-json tmp/d1/links.json > /dev/null

python3 scripts/gerar_paginas_d1.py --data tmp/d1 --repo .
python3 scripts/gerar_vereadores_extras.py --data tmp/d1 --repo .

python3 scripts/gerar_paginas_emendas.py --data tmp/d1 --repo .

hugo --gc --minify
