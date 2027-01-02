#!/usr/bin/env python3
"""Cards de compartilhamento do Entende Pinheiro (Story/Status 9:16 e X 16:9).

Cada card é um JSON pequeno (ver docs/CARDS.md) em data/cards/<slug>.json:

  slug            nome do arquivo de saída
  kicker          linha de cima (seção · data), em caixa alta
  titulo          manchete
  destaque        número ou placar grande (opcional)
  destaque_label  o que o destaque significa (opcional)
  itens           até 3 pontos curtos (opcional)
  nota            linha fina de ressalva (opcional)
  fonte           de onde veio o dado (opcional)
  url             endereço completo que aparece no rodapé (ex.: pinheiro.tecnocivismo.com.br/sessoes)

Uso (na raiz do repositório):
  python3 scripts/gerar_cards.py --spec data/cards/iss-autonomo-156.json
  python3 scripts/gerar_cards.py --spec data/cards        # todos os JSON da pasta
  python3 scripts/gerar_cards.py --spec caminho/card.json --saida tmp/cards

Gera <slug>-9x16.png (1080x1920: Story do Instagram e Status do WhatsApp) e
<slug>-16x9.png (1200x675: X/Twitter). A mesma geração existe na página /cards/
do site, no navegador (static/js/cards.js), com prévia e download.

Identidade: a mesma do site — papel #F7F4EC, cartão branco com borda #E3DDCF,
verde #1E4D33, terracota #B5533C, texto #1C1F1D. No servidor as fontes são
Noto Sans (variável) e C059 (serifa), no lugar de Inter e Merriweather; defina
CARD_FONTE_SANS e CARD_FONTE_SERIF para apontar outros arquivos de fonte.
"""

from __future__ import annotations

import argparse
import json
import os

from PIL import Image, ImageDraw, ImageFont

BG = "#F7F4EC"
SURFACE = "#FFFFFF"
LINE = "#E3DDCF"
TEXT = "#1C1F1D"
TEXT2 = "#39413C"
MUTED = "#5C6660"
GREEN = "#1E4D33"
ACCENT = "#1F6B45"
TERRA = "#B5533C"
DOMINIO = "pinheiro.tecnocivismo.com.br"


def _achar_fonte(candidatos: list[str]) -> str:
    for caminho in candidatos:
        if caminho and os.path.exists(caminho):
            return caminho
    return candidatos[0]


SANS = os.environ.get("CARD_FONTE_SANS") or _achar_fonte([
    "/usr/share/fonts/google-noto-vf/NotoSans[wght].ttf",
    "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf",
    "/usr/share/fonts/noto/NotoSans-Regular.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
])
SERIF = os.environ.get("CARD_FONTE_SERIF") or _achar_fonte([
    "/usr/share/fonts/urw-base35/C059-Bold.otf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf",
])

_cache: dict = {}


def fonte(tam: int, peso: int = 400, serif: bool = False) -> ImageFont.FreeTypeFont:
    chave = (tam, peso, serif)
    if chave not in _cache:
        caminho = SERIF if serif else SANS
        if not os.path.exists(caminho):
            raise SystemExit(
                "Fonte não encontrada: %s. Instale fonts-noto-core e fonts-urw-base35 "
                "ou defina CARD_FONTE_SANS e CARD_FONTE_SERIF." % caminho
            )
        if serif:
            _cache[chave] = ImageFont.truetype(SERIF, tam)
        else:
            f = ImageFont.truetype(SANS, tam)
            try:
                f.set_variation_by_axes([peso])
            except Exception:
                pass
            _cache[chave] = f
    return _cache[chave]


def _hx(c: str):
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))


def quebra(draw, texto: str, f, largura: float) -> list[str]:
    """Quebra o texto em linhas que cabem em `largura` px."""
    linhas: list[str] = []
    for paragrafo in texto.split("\n"):
        linha = ""
        for palavra in paragrafo.split():
            teste = (linha + " " + palavra).strip()
            if linha and draw.textlength(teste, font=f) > largura:
                linhas.append(linha)
                linha = palavra
            else:
                linha = teste
        if linha:
            linhas.append(linha)
    return linhas


def cabe(draw, texto: str, serif: bool, peso: int, tam_max: int, tam_min: int,
         largura: float, max_linhas: int):
    """Maior tamanho de fonte em que o texto cabe em `max_linhas` linhas."""
    tam = tam_max
    while tam >= tam_min:
        f = fonte(tam, peso, serif)
        linhas = quebra(draw, texto, f, largura)
        if len(linhas) <= max_linhas and all(draw.textlength(l, font=f) <= largura for l in linhas):
            return f, linhas
        tam -= 2
    f = fonte(tam_min, peso, serif)
    return f, quebra(draw, texto, f, largura)[:max_linhas]


def alt(f, fator: float = 1.18) -> int:
    return int(f.size * fator)


def escudo(repo: str, altura: int):
    caminho = os.path.join(repo, "static/brand/escudo.png")
    im = Image.open(caminho).convert("RGBA")
    largura = round(im.width * altura / im.height)
    return im.resize((largura, altura), Image.LANCZOS)


def encurta_url(draw, url: str, largura: float) -> str:
    texto = url or ""
    f = fonte(26, 700)
    if draw.textlength(texto, font=f) <= largura:
        return texto
    if texto.startswith("https://"):
        texto = texto[8:]
    if texto.startswith("www."):
        texto = texto[4:]
    return texto


# ───────────────────────────── 9:16 (Story / Status) ─────────────────────────────

def card_9x16(spec: dict, repo: str) -> Image.Image:
    W, H = 1080, 1920
    im = Image.new("RGB", (W, H), _hx(BG))
    d = ImageDraw.Draw(im, "RGBA")

    m = 44
    x0, y0, x1, y1 = m, m, W - m, H - m
    d.rounded_rectangle([x0, y0, x1, y1], radius=40, fill=_hx(SURFACE), outline=_hx(LINE), width=2)

    pad = 64
    esq = x0 + pad
    dir_ = x1 - pad
    larg = dir_ - esq

    # ── medida de tudo antes de desenhar
    fk = fonte(26, 800)
    k_linhas = quebra(d, spec.get("kicker", "").upper(), fk, larg)[:2] if spec.get("kicker") else []
    ft, t_linhas = cabe(d, spec.get("titulo", ""), True, 700, 86, 54, larg, 5)
    fd, num_bbox = None, None
    if spec.get("destaque"):
        fd = fonte(200, 800)
        while d.textlength(spec["destaque"], font=fd) > larg and fd.size > 96:
            fd = fonte(fd.size - 8, 800)
        num_bbox = d.textbbox((0, 0), spec["destaque"], font=fd)
    fl = None
    l_linhas: list[str] = []
    if spec.get("destaque") and spec.get("destaque_label"):
        fl, l_linhas = cabe(d, spec["destaque_label"], False, 600, 38, 26, larg, 2)
    fi = fonte(32, 500)
    itens = []
    for item in [i for i in (spec.get("itens") or []) if i][:3]:
        itens.append(quebra(d, item, fi, larg - 40))
    fn = fonte(24, 400)
    rod_linhas: list[str] = []
    if spec.get("nota"):
        rod_linhas += quebra(d, spec["nota"], fn, larg)
    if spec.get("fonte"):
        rod_linhas.append("Fonte: " + spec["fonte"])

    # alturas
    h_marca = 92
    h_kicker = len(k_linhas) * alt(fk, 1.4)
    h_titulo = len(t_linhas) * alt(ft, 1.16)
    h_num = (num_bbox[3] - num_bbox[1]) if num_bbox else 0
    h_label = len(l_linhas) * alt(fl, 1.25) if fl else 0
    h_destaque = (h_num + (12 if h_label else 0) + h_label) if fd else 0
    h_itens = sum(len(x) * alt(fi, 1.36) + 18 for x in itens)
    h_nota = len(rod_linhas) * alt(fn, 1.34)
    h_rodape = 106
    # espaço disponível entre o fim da marca e o topo do bloco de rodapé
    topo = y0 + pad
    base = y1 - pad
    disp = (base - h_rodape) - (topo + h_marca + 46 + 34 + h_kicker + 14 + h_titulo + h_destaque + h_itens + h_nota)
    gaps = 3  # título→destaque, destaque→itens, itens→nota
    extra = max(0, disp)
    g1 = min(120, extra * 0.30)
    g2 = min(120, extra * 0.28)
    g3 = min(120, extra * 0.28)

    # ── desenho
    y = topo
    esc = escudo(repo, h_marca)
    im.paste(esc, (esq, y), esc)
    bx = esq + esc.width + 22
    d.text((bx, y + 6), "ENTENDE PINHEIRO", font=fonte(30, 800), fill=_hx(GREEN))
    d.text((bx, y + 52), "Pinheiro · Maranhão", font=fonte(24, 400), fill=_hx(MUTED))
    y += h_marca + 46

    d.rectangle([esq, y, esq + 54, y + 6], fill=_hx(GREEN))
    y += 34

    for l in k_linhas:
        d.text((esq, y), l, font=fk, fill=_hx(ACCENT))
        y += alt(fk, 1.4)
    if k_linhas:
        y += 14

    for l in t_linhas:
        d.text((esq, y), l, font=ft, fill=_hx(TEXT))
        y += alt(ft, 1.16)
    y += 44 + g1

    if fd:
        d.text((esq - num_bbox[0], y - num_bbox[1]), spec["destaque"], font=fd, fill=_hx(GREEN))
        y += h_num
        if fl:
            y += 12
            for l in l_linhas:
                d.text((esq, y), l, font=fl, fill=_hx(TEXT2))
                y += alt(fl, 1.25)
        y += 40 + g2

    for linhas_i in itens:
        d.ellipse([esq, y + 14, esq + 16, y + 30], fill=_hx(GREEN))
        for l in linhas_i:
            d.text((esq + 40, y), l, font=fi, fill=_hx(TEXT2))
            y += alt(fi, 1.36)
        y += 18
    y += g3

    # rodapé colado na base
    rod_y = base - h_rodape
    nota_y = rod_y - 20 - h_nota
    nota_y = max(nota_y, min(y, rod_y - 20 - h_nota))
    for linha in rod_linhas:
        negrito = linha.startswith("Fonte: ")
        d.text((esq, nota_y), linha, font=fonte(24, 600 if negrito else 400),
               fill=_hx(TEXT2 if negrito else MUTED))
        nota_y += alt(fn, 1.34)

    d.line([esq, rod_y, dir_, rod_y], fill=_hx(LINE), width=2)
    url = encurta_url(d, spec.get("url") or DOMINIO, larg)
    fu = fonte(26, 700)
    while d.textlength(url, font=fu) > larg and fu.size > 16:
        fu = fonte(fu.size - 1, 700)
    d.text((esq, rod_y + 20), url, font=fu, fill=_hx(ACCENT))
    d.text((esq, rod_y + 60), "site independente, não é órgão oficial", font=fonte(22, 400), fill=_hx(MUTED))
    return im


# ─────────────────────────────── 16:9 (X) ────────────────────────────────────

def card_16x9(spec: dict, repo: str) -> Image.Image:
    W, H = 1200, 675
    im = Image.new("RGB", (W, H), _hx(BG))
    d = ImageDraw.Draw(im, "RGBA")

    m = 22
    x0, y0, x1, y1 = m, m, W - m, H - m
    d.rounded_rectangle([x0, y0, x1, y1], radius=28, fill=_hx(SURFACE), outline=_hx(LINE), width=2)

    pad = 44
    esq = x0 + pad
    dir_ = x1 - pad
    larg = dir_ - esq

    y = y0 + pad
    h_marca = 46
    h_kicker = 0
    fk = fonte(16, 800)
    if spec.get("kicker"):
        h_kicker = 0
    y_topo = y + h_marca + 24

    col_dir = 380 if spec.get("destaque") else 0
    larg_esq = larg - col_dir - (34 if col_dir else 0)

    ft, t_linhas = cabe(d, spec.get("titulo", ""), True, 700, 52, 30, larg_esq, 4)
    h_titulo = len(t_linhas) * alt(ft, 1.16)
    fd, num_bbox, fl, l_linhas = None, None, None, []
    h_destaque = 0
    if spec.get("destaque"):
        fd = fonte(150, 800)
        while d.textlength(spec["destaque"], font=fd) > col_dir and fd.size > 64:
            fd = fonte(fd.size - 6, 800)
        num_bbox = d.textbbox((0, 0), spec["destaque"], font=fd)
        h_num = num_bbox[3] - num_bbox[1]
        if spec.get("destaque_label"):
            fl, l_linhas = cabe(d, spec["destaque_label"], False, 600, 25, 17, col_dir, 3)
            h_destaque = h_num + 10 + len(l_linhas) * alt(fl, 1.25)
        else:
            h_destaque = h_num

    fi = fonte(22, 500)
    itens = [quebra(d, i, fi, larg - 34) for i in [i for i in (spec.get("itens") or []) if i][:3]]
    # se algum item dobrou para 2 linhas, tenta fonte menor para caber em 1
    if any(len(x) > 1 for x in itens):
        fi = fonte(20, 500)
        itens = [quebra(d, i, fi, larg - 34) for i in [i for i in (spec.get("itens") or []) if i][:3]]
    h_itens = sum(len(x) * alt(fi, 1.34) + 8 for x in itens)

    fn = fonte(16, 400)
    nota_linhas = quebra(d, spec.get("nota", ""), fn, larg)[:1] if spec.get("nota") else []
    h_nota = len(nota_linhas) * alt(fn, 1.3) + (10 if nota_linhas else 0)

    h_rodape = 60
    base = y1 - pad
    topo_conteudo = y_topo
    limite = base - h_rodape - h_nota
    bloco_titulo = h_titulo + 22 + h_itens
    bloco = max(bloco_titulo, h_destaque)

    # desenha marca
    eye_y = y
    esc = escudo(repo, h_marca)
    im.paste(esc, (esq, y), esc)
    bx = esq + esc.width + 14
    d.text((bx, y + 1), "ENTENDE PINHEIRO", font=fonte(19, 800), fill=_hx(GREEN))
    d.text((bx, y + 27), "Pinheiro · Maranhão", font=fonte(15, 400), fill=_hx(MUTED))
    if spec.get("kicker"):
        k = spec["kicker"].upper()
        while d.textlength(k, font=fk) > larg * 0.55 and fk.size > 11:
            fk = fonte(fk.size - 1, 800)
        d.text((dir_, eye_y + 12), k, font=fk, fill=_hx(ACCENT), anchor="ra")

    y = y_topo
    d.rectangle([esq, y, esq + 40, y + 4], fill=_hx(GREEN))
    y += 20

    for l in t_linhas:
        d.text((esq, y), l, font=ft, fill=_hx(TEXT))
        y += alt(ft, 1.16)

    if fd:
        dx = dir_
        ny = y_topo + 20 - num_bbox[1] + (0 if h_destaque <= h_titulo else 0)
        d.text((dx - num_bbox[2], ny), spec["destaque"], font=fd, fill=_hx(GREEN))
        if fl:
            ly = ny + num_bbox[3] + 12
            for l in l_linhas:
                d.text((dx, ly), l, font=fl, fill=_hx(TEXT2), anchor="ra")
                ly += alt(fl, 1.25)

    y += max(6, 18)
    for linhas_i in itens:
        d.ellipse([esq, y + 9, esq + 12, y + 21], fill=_hx(GREEN))
        for l in linhas_i:
            d.text((esq + 34, y), l, font=fi, fill=_hx(TEXT2))
            y += alt(fi, 1.34)
        y += 8

    rod_y = base - h_rodape
    if nota_linhas:
        for i, l in enumerate(nota_linhas):
            d.text((esq, rod_y - h_nota + i * alt(fn, 1.3)), l, font=fn, fill=_hx(MUTED))
    d.line([esq, rod_y, dir_, rod_y], fill=_hx(LINE), width=2)
    url = encurta_url(d, spec.get("url") or DOMINIO, 380)
    fu = fonte(19, 700)
    d.text((esq, rod_y + 16), url, font=fu, fill=_hx(ACCENT))
    d.text((dir_, rod_y + 16), "site independente, não é órgão oficial", font=fonte(15, 400), fill=_hx(MUTED), anchor="ra")
    return im


def gerar_spec(caminho: str, saida: str, repo: str) -> list[str]:
    with open(caminho, encoding="utf-8") as fh:
        spec = json.load(fh)
    slug = spec.get("slug") or os.path.splitext(os.path.basename(caminho))[0]
    os.makedirs(saida, exist_ok=True)
    a = card_9x16(spec, repo)
    p1 = os.path.join(saida, f"{slug}-9x16.png")
    a.save(p1, optimize=True)
    b = card_16x9(spec, repo)
    p2 = os.path.join(saida, f"{slug}-16x9.png")
    b.save(p2, optimize=True)
    return [p1, p2]


def main():
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    ap = argparse.ArgumentParser(description="Gera cards de compartilhamento do Entende Pinheiro")
    ap.add_argument("--spec", required=True, help="arquivo JSON do card ou pasta com vários JSON")
    ap.add_argument("--saida", default="static/cards", help="pasta de saída (padrão: static/cards)")
    ap.add_argument("--repo", default=raiz, help="raiz do repositório (para o escudo)")
    args = ap.parse_args()

    if os.path.isdir(args.spec):
        arquivos = sorted(
            os.path.join(args.spec, nome)
            for nome in os.listdir(args.spec)
            if nome.endswith(".json")
        )
        if not arquivos:
            raise SystemExit("Nenhum JSON em %s" % args.spec)
    else:
        arquivos = [args.spec]

    for caminho in arquivos:
        for p in gerar_spec(caminho, args.saida, args.repo):
            print(p)


if __name__ == "__main__":
    main()
