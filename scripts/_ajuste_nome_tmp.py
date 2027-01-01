from PIL import Image, ImageDraw, ImageFont

TROCAS = {
    "config.toml": [
        ('title = "entende-pinheiro"', 'title = "Entende Pinheiro"'),
    ],
    "content/_index.md": [
        ('title: "entende-pinheiro"', 'title: "Entende Pinheiro"'),
    ],
    "content/sobre.md": [
        ('description: "O propósito do entende-pinheiro,', 'description: "O propósito do Entende Pinheiro,'),
        ('O **entende-pinheiro** reúne', 'O **Entende Pinheiro** reúne'),
    ],
    "layouts/partials/header.html": [
        ('aria-label="entende-pinheiro, início"', 'aria-label="Entende Pinheiro, início"'),
        ('<span class="brand-name">entende-pinheiro</span>', '<span class="brand-name">Entende Pinheiro</span>'),
    ],
    "layouts/partials/footer.html": [
        ('<span class="brand-name">entende-pinheiro</span>', '<span class="brand-name">Entende Pinheiro</span>'),
    ],
    "layouts/_default/baseof.html": [
        ('{{ if .IsHome }}entende-pinheiro — leis, Câmara e Diário Oficial de Pinheiro (MA){{ else }}{{ .Title }} · entende-pinheiro{{ end }}',
         '{{ if .IsHome }}Entende Pinheiro — leis, Câmara e Diário Oficial de Pinheiro (MA){{ else }}{{ .Title }} · Entende Pinheiro{{ end }}'),
        ('<meta property="og:site_name" content="entende-pinheiro">',
         '<meta property="og:site_name" content="Entende Pinheiro">'),
        ('{{ if .IsHome }}entende-pinheiro — o que Pinheiro decide, explicado{{ else }}{{ .Title }} · entende-pinheiro{{ end }}',
         '{{ if .IsHome }}Entende Pinheiro — o que Pinheiro decide, explicado{{ else }}{{ .Title }} · Entende Pinheiro{{ end }}'),
        ('og:image:alt" content="entende-pinheiro · Pinheiro (MA)"',
         'og:image:alt" content="Entende Pinheiro · Pinheiro (MA)"'),
    ],
}

for caminho, pares in TROCAS.items():
    with open(caminho, encoding="utf-8") as f:
        texto = f.read()
    for velho, novo in pares:
        assert texto.count(velho) == 1, (caminho, velho)
        texto = texto.replace(velho, novo)
    with open(caminho, "w", encoding="utf-8") as f:
        f.write(texto)

OG = "static/brand/og-card.png"
im = Image.open(OG).convert("RGB")
assert im.size == (600, 315), im.size
d = ImageDraw.Draw(im)
d.rectangle([190, 76, 575, 129], fill=(19, 21, 23))
fonte = ImageFont.truetype("/tmp/Inter.ttf", 43)
fonte.set_variation_by_name("Bold")
d.text((196, 115), "Entende Pinheiro", font=fonte, fill=(227, 227, 223), anchor="ls")
im.quantize(colors=32, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(OG, format="PNG", optimize=True)
print("ok")
