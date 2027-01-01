#!/usr/bin/env python3
"""Gera os banners das seções (SVG 1200x320) e as imagens de og (PNG 1200x630).

Modelo aprovado em 01/01/2027: fundo em cor sólida por seção, ícone próprio da
seção em creme à esquerda, nome grande e descrição curta. As cores e os
desenhos são os da v2 aprovada (tmp/banners2/v2-*.png).

Uso: python3 scripts/gerar_banners.py [--repo .] [--previa pasta]
"""

from __future__ import annotations

import argparse
import os
from xml.sax.saxutils import escape

CREME = "#F7F4EC"
FONTE = "Inter, 'Segoe UI', system-ui, -apple-system, Arial, sans-serif"

# geometria dos ícones da v2 (coordenadas em px do banner 1200x320, em creme)
ICONES = {
    "legislativo": (  # coluna
        '<rect x="80" y="96" width="70" height="15"/>'
        '<rect x="88" y="111" width="54" height="10"/>'
        '<rect x="102" y="121" width="26" height="71"/>'
        '<rect x="86" y="192" width="58" height="12"/>'
        '<rect x="76" y="204" width="78" height="13"/>'
    ),
    "executivo": (  # prédio da Prefeitura
        '<rect x="92" y="104" width="46" height="104"/>'
        '<rect x="78" y="208" width="74" height="9"/>'
    ),
    "leis": (  # livro aberto
        '<polygon points="76,116 115,126 154,116 154,192 115,202 76,192"/>'
    ),
    "diario": (  # página / jornal
        '<rect x="80" y="110" width="71" height="99" rx="6"/>'
    ),
    "contas": (  # gráfico de barras
        '<rect x="88" y="166" width="15" height="30"/>'
        '<rect x="108" y="142" width="15" height="54"/>'
        '<rect x="128" y="118" width="15" height="78"/>'
        '<rect x="80" y="196" width="71" height="13"/>'
    ),
    "representa": (  # três pessoas
        '<ellipse cx="90" cy="128" rx="10.5" ry="12.5"/>'
        '<ellipse cx="116" cy="128" rx="10.5" ry="12.5"/>'
        '<ellipse cx="142" cy="128" rx="10.5" ry="12.5"/>'
        '<rect x="76" y="146" width="26" height="63" rx="7"/>'
        '<rect x="104" y="146" width="25" height="63" rx="7"/>'
        '<rect x="131" y="146" width="26" height="63" rx="7"/>'
    ),
}

SECOES = [
    # chave, nome, descrição, cor de fundo, título do og, sobrancelha do og, descrição do og
    ("legislativo", "Legislativo", "Sessões, votações, proposições e os vereadores de Pinheiro.",
     "#1E4D33", "Legislativo", "LEGISLATIVO",
     "Sessões, votações, proposições e os vereadores de Pinheiro."),
    ("executivo", "Executivo", "Prefeitos, secretarias, Diário Oficial e o que a Prefeitura faz.",
     "#2E5F6B", "Executivo", "EXECUTIVO",
     "Prefeitos, secretarias e o que a Prefeitura faz."),
    ("leis", "Leis", "Normas do município com texto integral e link para o PDF oficial.",
     "#4B4636", "Leis e normas", "LEIS E NORMAS",
     "Leis, decretos e portarias de Pinheiro, com ementa, situação e texto."),
    ("diario", "Diário Oficial", "Executivo e Câmara: edições com os atos por tipo.",
     "#8A4A34", "Diário Oficial", "DIÁRIO OFICIAL",
     "As edições do Executivo e do Legislativo de Pinheiro, com os atos de cada uma."),
    ("contas", "Contas", "Orçamento, contratos, obras, emendas, TCE e transparência.",
     "#5A6B3A", "Contas públicas", "CONTAS PÚBLICAS",
     "Orçamento, contratos, obras, emendas e tributos de Pinheiro."),
    ("representa", "Quem representa", "Deputados federais, senadores e estaduais do Maranhão.",
     "#3B3F4A", "Quem representa Pinheiro", "QUEM REPRESENTA",
     "Deputados federais e estaduais e senadores do Maranhão."),
]


def svg_banner(chave, nome, desc, cor):
    alt = escape(f"{nome} — {desc}")
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 320" width="1200" height="320" '
        f'role="img" aria-label="{alt}" font-family="{FONTE}">\n'
        f'  <rect width="1200" height="320" fill="{cor}"/>\n'
        f'  <g fill="{CREME}">{ICONES[chave]}</g>\n'
        f'  <text x="200" y="163" font-size="62" font-weight="700" fill="{CREME}">{escape(nome)}</text>\n'
        f'  <text x="200" y="216" font-size="28" font-weight="400" fill="{CREME}" fill-opacity="0.66">{escape(desc)}</text>\n'
        '</svg>\n'
    )


def _hex(c):
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))


def _fonte(tam, peso):
    from PIL import ImageFont
    f = ImageFont.truetype("/usr/share/fonts/google-noto-vf/NotoSans[wght].ttf", tam)
    f.set_variation_by_axes([peso])
    return f


def png_previa(chave, nome, desc, cor, saida):
    """Prévia em PNG do banner (1200x320), para conferir o desenho."""
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (1200, 320), _hex(cor))
    d = ImageDraw.Draw(im, "RGBA")
    c = _hex(CREME)
    if chave == "legislativo":
        for x, y, w, h in [(80, 96, 70, 15), (88, 111, 54, 10), (102, 121, 26, 71), (86, 192, 58, 12), (76, 204, 78, 13)]:
            d.rectangle([x, y, x + w - 1, y + h - 1], fill=c)
    elif chave == "executivo":
        d.rectangle([92, 104, 138, 207], fill=c)
        d.rectangle([78, 208, 152, 216], fill=c)
    elif chave == "leis":
        d.polygon([(76, 116), (115, 126), (154, 116), (154, 192), (115, 202), (76, 192)], fill=c)
    elif chave == "diario":
        d.rounded_rectangle([80, 110, 150, 208], radius=6, fill=c)
    elif chave == "contas":
        for x, y, w, h in [(88, 166, 15, 30), (108, 142, 15, 54), (128, 118, 15, 78), (80, 196, 71, 13)]:
            d.rectangle([x, y, x + w - 1, y + h - 1], fill=c)
    elif chave == "representa":
        for cx in (90, 116, 142):
            d.ellipse([cx - 10.5, 115.5, cx + 10.5, 140.5], fill=c)
        for x, w in ((76, 26), (104, 25), (131, 26)):
            d.rounded_rectangle([x, 146, x + w - 1, 208], radius=7, fill=c)
    d.text((200, 163), nome, font=_fonte(62, 700), fill=(247, 244, 236, 255), anchor="ls")
    d.text((200, 216), desc, font=_fonte(28, 400), fill=(247, 244, 236, 170), anchor="ls")
    im.save(saida, optimize=True)


def png_og(nome, sobrancelha, desc, cor, repo, saida):
    """Imagem de og 1200x630 na cor da seção (mesmo desenho da og anterior)."""
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (1200, 630), _hex(cor))
    d = ImageDraw.Draw(im, "RGBA")
    creme = _hex(CREME)
    d.rectangle([0, 0, 23, 629], fill=creme)
    esc = Image.open(os.path.join(repo, "static/brand/escudo.png")).convert("RGBA")
    h = 172
    w = round(esc.width * h / esc.height)
    esc = esc.resize((w, h), Image.LANCZOS)
    im.paste(esc, (65, 68), esc)
    d.text((197, 90), "ENTENDE PINHEIRO", font=_fonte(24, 800), fill=creme, anchor="ls")
    d.text((197, 122), "Pinheiro · Maranhão", font=_fonte(19, 400), fill=creme + (185,), anchor="ls")
    d.text((65, 316), sobrancelha, font=_fonte(18, 700), fill=creme + (235,), anchor="ls")
    d.text((64, 396), nome, font=_fonte(64, 700), fill=creme, anchor="ls")
    d.rectangle([65, 422, 196, 426], fill=creme)
    f = _fonte(30, 400)
    linhas, linha = [], ""
    for palavra in desc.split():
        teste = (linha + " " + palavra).strip()
        if d.textlength(teste, font=f) > 1000 and linha:
            linhas.append(linha)
            linha = palavra
        else:
            linha = teste
    if linha:
        linhas.append(linha)
    y = 480
    for ln in linhas[:2]:
        d.text((65, y), ln, font=f, fill=creme + (215,), anchor="ls")
        y += 42
    d.text((65, 584), "pinheiro.tecnocivismo.com.br · site independente, não é órgão oficial",
           font=_fonte(19, 400), fill=creme + (150,), anchor="ls")
    im.save(saida, optimize=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=".")
    ap.add_argument("--previa", default="")
    args = ap.parse_args()
    brand = os.path.join(args.repo, "static/brand")
    og = os.path.join(brand, "og")
    os.makedirs(og, exist_ok=True)
    if args.previa:
        os.makedirs(args.previa, exist_ok=True)
    for chave, nome, desc, cor, og_nome, og_sobr, og_desc in SECOES:
        with open(os.path.join(brand, f"banner-{chave}.svg"), "w", encoding="utf-8") as fh:
            fh.write(svg_banner(chave, nome, desc, cor))
        png_og(og_nome, og_sobr, og_desc, cor, args.repo, os.path.join(og, f"{chave}.png"))
        if args.previa:
            png_previa(chave, nome, desc, cor, os.path.join(args.previa, f"banner-{chave}.png"))
    print("banners e og gerados")


if __name__ == "__main__":
    main()
