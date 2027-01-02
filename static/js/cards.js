/* Cards do Entende Pinheiro — gera os cards 9:16 (Story/Status) e 16:9 (X)
   no próprio navegador, a partir de um JSON igual ao de data/cards/<slug>.json.
   O desenho segue scripts/gerar_cards.py e docs/CARDS.md. */
(function () {
  'use strict';

  var COR = {
    bg: '#F7F4EC',
    surface: '#FFFFFF',
    line: '#E3DDCF',
    text: '#1C1F1D',
    text2: '#39413C',
    muted: '#5C6660',
    green: '#1E4D33',
    accent: '#1F6B45'
  };
  var DOMINIO = 'pinheiro.tecnocivismo.com.br';
  var SANS = '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  var SERIF = '"Merriweather", Georgia, "Times New Roman", serif';

  var logo = null;
  var exemploAtual = null;
  var formatoAtual = '9x16';
  var cvPreview = null;
  var timer = null;

  var escudoPronto = new Promise(function (resolve) {
    var img = new Image();
    img.onload = function () { resolve(img); };
    img.onerror = function () { resolve(null); };
    img.src = '/brand/escudo.png';
  });

  function fonte(tam, peso, serif) {
    return (serif ? '700 ' : peso + ' ') + tam + 'px ' + (serif ? SERIF : SANS);
  }

  function tamFonte(font) {
    var m = /([0-9.]+)px/.exec(font);
    return m ? parseFloat(m[1]) : 16;
  }

  function metricas(ctx, font) {
    ctx.font = font;
    var tam = tamFonte(font);
    var m = ctx.measureText('Hgy');
    var asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
    if (typeof asc !== 'number' || !isFinite(asc) || asc <= 0) asc = tam * 0.8;
    if (typeof desc !== 'number' || !isFinite(desc) || desc < 0) desc = tam * 0.2;
    return { asc: asc, desc: desc, altura: asc + desc, tam: tam };
  }

  function medidasApertadas(ctx, txt, font) {
    ctx.font = font;
    var tam = tamFonte(font);
    var m = ctx.measureText(txt);
    var asc = m.actualBoundingBoxAscent;
    var desc = m.actualBoundingBoxDescent;
    if (typeof asc !== 'number' || !isFinite(asc) || asc <= 0) asc = tam * 0.72;
    if (typeof desc !== 'number' || !isFinite(desc) || desc < 0) desc = 0;
    return { asc: asc, desc: desc, altura: asc + desc, largura: m.width, tam: tam };
  }

  function largura(ctx, txt, font) {
    ctx.font = font;
    return ctx.measureText(txt).width;
  }

  function texto(ctx, txt, x, yTop, font, cor, align) {
    var mt = metricas(ctx, font);
    ctx.font = font;
    ctx.fillStyle = cor;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = align || 'left';
    ctx.fillText(txt, x, yTop + mt.asc);
    ctx.textAlign = 'left';
  }

  function textoApertado(ctx, txt, x, yTop, font, cor, align) {
    var md = medidasApertadas(ctx, txt, font);
    ctx.font = font;
    ctx.fillStyle = cor;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = align || 'left';
    ctx.fillText(txt, x, yTop + md.asc);
    ctx.textAlign = 'left';
  }

  function quebrar(ctx, textoBruto, font, maxLargura) {
    ctx.font = font;
    var linhas = [];
    String(textoBruto || '').split('\n').forEach(function (paragrafo) {
      var palavras = paragrafo.split(/\s+/).filter(Boolean);
      if (!palavras.length) { linhas.push(''); return; }
      var linha = '';
      palavras.forEach(function (palavra) {
        var teste = linha ? linha + ' ' + palavra : palavra;
        if (linha && ctx.measureText(teste).width > maxLargura) {
          linhas.push(linha);
          linha = palavra;
        } else {
          linha = teste;
        }
      });
      if (linha) linhas.push(linha);
    });
    return linhas;
  }

  function cabe(ctx, textoBruto, serif, peso, tamMax, tamMin, maxLargura, maxLinhas) {
    for (var tam = tamMax; tam >= tamMin; tam -= 2) {
      var f = fonte(tam, peso, serif);
      var ls = quebrar(ctx, textoBruto, f, maxLargura);
      var ok = ls.length <= maxLinhas;
      if (ok) {
        ctx.font = f;
        for (var i = 0; i < ls.length; i++) {
          if (ctx.measureText(ls[i]).width > maxLargura) { ok = false; break; }
        }
      }
      if (ok) return { font: f, linhas: ls, tam: tam };
    }
    var f2 = fonte(tamMin, peso, serif);
    return { font: f2, linhas: quebrar(ctx, textoBruto, f2, maxLargura).slice(0, maxLinhas), tam: tamMin };
  }

  function encurtaUrl(ctx, url, maxLargura) {
    var textoUrl = String(url || '').trim();
    var f = fonte(26, 700, false);
    if (largura(ctx, textoUrl, f) <= maxLargura) return textoUrl;
    if (textoUrl.indexOf('https://') === 0) textoUrl = textoUrl.slice(8);
    if (textoUrl.indexOf('www.') === 0) textoUrl = textoUrl.slice(4);
    return textoUrl;
  }

  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function cartao(ctx, W, H) {
    ctx.fillStyle = COR.bg;
    ctx.fillRect(0, 0, W, H);
  }

  /* ─────────────────────────── 9:16 (Story / Status) ─────────────────────── */
  function desenhar9x16(ctx, spec) {
    var W = 1080, H = 1920;
    cartao(ctx, W, H);
    var m = 44, x0 = m, y0 = m, x1 = W - m, y1 = H - m;
    rrect(ctx, x0, y0, x1 - x0, y1 - y0, 40);
    ctx.fillStyle = COR.surface;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = COR.line;
    ctx.stroke();

    var pad = 64, esq = x0 + pad, dir = x1 - pad, larg = dir - esq;

    var fk = fonte(26, 800, false);
    var kLinhas = spec.kicker ? quebrar(ctx, String(spec.kicker).toUpperCase(), fk, larg).slice(0, 2) : [];
    var ft = cabe(ctx, spec.titulo || '', true, 700, 86, 54, larg, 5);

    var fd = null, mdDest = null;
    if (spec.destaque) {
      var tamD = 200;
      while (largura(ctx, spec.destaque, fonte(tamD, 800, false)) > larg && tamD > 96) tamD -= 8;
      fd = fonte(tamD, 800, false);
      mdDest = medidasApertadas(ctx, spec.destaque, fd);
    }
    var fl = null, lLinhas = [];
    if (spec.destaque && spec.destaque_label) {
      fl = cabe(ctx, spec.destaque_label, false, 600, 38, 26, larg, 2);
      lLinhas = fl.linhas;
    }

    var fi = fonte(32, 500, false);
    var itens = (spec.itens || []).filter(Boolean).slice(0, 3).map(function (it) {
      return quebrar(ctx, it, fi, larg - 40);
    });

    var fn = fonte(24, 400, false);
    var fnb = fonte(24, 600, false);
    var rodLinhas = [];
    if (spec.nota) {
      quebrar(ctx, spec.nota, fn, larg).forEach(function (l) { rodLinhas.push({ t: l, b: false }); });
    }
    if (spec.fonte) {
      quebrar(ctx, 'Fonte: ' + spec.fonte, fnb, larg).forEach(function (l) { rodLinhas.push({ t: l, b: true }); });
    }

    var hMarca = 92;
    var hKicker = kLinhas.length * 26 * 1.4;
    var hTitulo = ft.linhas.length * ft.tam * 1.16;
    var hLabel = lLinhas.length ? lLinhas.length * fl.tam * 1.25 : 0;
    var hDestaque = fd ? mdDest.altura + (hLabel ? 12 + hLabel : 0) : 0;
    var hItens = itens.reduce(function (a, ls) { return a + ls.length * 32 * 1.36 + 18; }, 0);
    var hNota = rodLinhas.length * 24 * 1.34;
    var hRodape = 106;
    var topo = y0 + pad, base = y1 - pad;

    var disp = (base - hRodape) - (topo + hMarca + 46 + 34 + hKicker + (kLinhas.length ? 14 : 0) + hTitulo + hDestaque + hItens + hNota);
    var extra = Math.max(0, disp);
    var g1 = Math.min(120, extra * 0.30);
    var g2 = Math.min(120, extra * 0.28);
    var g3 = Math.min(120, extra * 0.28);

    var y = topo;
    var escW = 52;
    if (logo) {
      var wLogo = Math.round(logo.width * hMarca / logo.height);
      ctx.drawImage(logo, esq, y, wLogo, hMarca);
      escW = wLogo;
    }
    texto(ctx, 'ENTENDE PINHEIRO', esq + escW + 22, y + 6, fonte(30, 800, false), COR.green);
    texto(ctx, 'Pinheiro · Maranhão', esq + escW + 22, y + 52, fonte(24, 400, false), COR.muted);
    y += hMarca + 46;

    ctx.fillStyle = COR.green;
    ctx.fillRect(esq, y, 54, 6);
    y += 34;

    kLinhas.forEach(function (l) {
      texto(ctx, l, esq, y, fk, COR.accent);
      y += 26 * 1.4;
    });
    if (kLinhas.length) y += 14;

    ft.linhas.forEach(function (l) {
      texto(ctx, l, esq, y, ft.font, COR.text);
      y += ft.tam * 1.16;
    });
    y += 44 + g1;

    if (fd) {
      textoApertado(ctx, spec.destaque, esq, y, fd, COR.green);
      y += mdDest.altura;
      if (fl) {
        y += 12;
        lLinhas.forEach(function (l) {
          texto(ctx, l, esq, y, fl.font, COR.text2);
          y += fl.tam * 1.25;
        });
      }
      y += 40 + g2;
    }

    itens.forEach(function (ls) {
      ctx.beginPath();
      ctx.arc(esq + 8, y + 22, 8, 0, Math.PI * 2);
      ctx.fillStyle = COR.green;
      ctx.fill();
      ls.forEach(function (l) {
        texto(ctx, l, esq + 40, y, fi, COR.text2);
        y += 32 * 1.36;
      });
      y += 18;
    });
    y += g3;

    var rodY = base - hRodape;
    var notaY = rodY - 20 - hNota;
    rodLinhas.forEach(function (o) {
      texto(ctx, o.t, esq, notaY, o.b ? fnb : fn, o.b ? COR.text2 : COR.muted);
      notaY += 24 * 1.34;
    });

    ctx.strokeStyle = COR.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(esq, rodY);
    ctx.lineTo(dir, rodY);
    ctx.stroke();

    var url = encurtaUrl(ctx, spec.url || DOMINIO, larg);
    var tamU = 26;
    while (largura(ctx, url, fonte(tamU, 700, false)) > larg && tamU > 16) tamU -= 1;
    texto(ctx, url, esq, rodY + 20, fonte(tamU, 700, false), COR.accent);
    texto(ctx, 'site independente, não é órgão oficial', esq, rodY + 60, fonte(22, 400, false), COR.muted);
  }

  /* ─────────────────────────────── 16:9 (X) ──────────────────────────────── */
  function desenhar16x9(ctx, spec) {
    var W = 1200, H = 675;
    cartao(ctx, W, H);
    var m = 22, x0 = m, y0 = m, x1 = W - m, y1 = H - m;
    rrect(ctx, x0, y0, x1 - x0, y1 - y0, 28);
    ctx.fillStyle = COR.surface;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = COR.line;
    ctx.stroke();

    var pad = 44, esq = x0 + pad, dir = x1 - pad, larg = dir - esq;
    var y = y0 + pad;
    var hMarca = 46;
    var yTopo = y + hMarca + 24;

    var colDir = spec.destaque ? 380 : 0;
    var largEsq = larg - colDir - (colDir ? 34 : 0);
    var ft = cabe(ctx, spec.titulo || '', true, 700, 52, 30, largEsq, 4);
    var hTitulo = ft.linhas.length * ft.tam * 1.16;

    var fd = null, mdD = null, fl = null, lLinhas = [], hLabel = 0;
    if (spec.destaque) {
      var tamD = 150;
      while (largura(ctx, spec.destaque, fonte(tamD, 800, false)) > colDir && tamD > 64) tamD -= 6;
      fd = fonte(tamD, 800, false);
      mdD = medidasApertadas(ctx, spec.destaque, fd);
      if (spec.destaque_label) {
        fl = cabe(ctx, spec.destaque_label, false, 600, 25, 17, colDir, 3);
        lLinhas = fl.linhas;
        hLabel = 10 + lLinhas.length * fl.tam * 1.25;
      }
    }
    var hDestaque = fd ? mdD.altura + hLabel : 0;

    var tamFi = 22;
    var fi = fonte(tamFi, 500, false);
    var itens = (spec.itens || []).filter(Boolean).slice(0, 3).map(function (it) {
      return quebrar(ctx, it, fi, larg - 34);
    });
    if (itens.some(function (ls) { return ls.length > 1; })) {
      tamFi = 20;
      fi = fonte(tamFi, 500, false);
      itens = (spec.itens || []).filter(Boolean).slice(0, 3).map(function (it) {
        return quebrar(ctx, it, fi, larg - 34);
      });
    }

    var fn = fonte(16, 400, false);
    var nota = spec.nota ? quebrar(ctx, spec.nota, fn, larg).slice(0, 1) : [];
    var hNota = nota.length ? 16 * 1.3 + 10 : 0;
    var hRodape = 60;
    var base = y1 - pad;

    var escW = 26;
    if (logo) {
      var wLogo = Math.round(logo.width * hMarca / logo.height);
      ctx.drawImage(logo, esq, y, wLogo, hMarca);
      escW = wLogo;
    }
    texto(ctx, 'ENTENDE PINHEIRO', esq + escW + 14, y + 1, fonte(19, 800, false), COR.green);
    texto(ctx, 'Pinheiro · Maranhão', esq + escW + 14, y + 27, fonte(15, 400, false), COR.muted);

    if (spec.kicker) {
      var k = String(spec.kicker).toUpperCase();
      var tamK = 16;
      while (largura(ctx, k, fonte(tamK, 800, false)) > larg * 0.55 && tamK > 11) tamK -= 1;
      texto(ctx, k, dir, y + 12, fonte(tamK, 800, false), COR.accent, 'right');
    }

    y = yTopo;
    ctx.fillStyle = COR.green;
    ctx.fillRect(esq, y, 40, 4);
    y += 20;

    ft.linhas.forEach(function (l) {
      texto(ctx, l, esq, y, ft.font, COR.text);
      y += ft.tam * 1.16;
    });

    if (fd) {
      textoApertado(ctx, spec.destaque, dir, yTopo + 20, fd, COR.green, 'right');
      if (fl) {
        var ly = yTopo + 20 + mdD.altura + 10;
        lLinhas.forEach(function (l) {
          texto(ctx, l, dir, ly, fl.font, COR.text2, 'right');
          ly += fl.tam * 1.25;
        });
      }
    }

    y = yTopo + 20 + Math.max(hTitulo, hDestaque) + 18;
    itens.forEach(function (ls) {
      ctx.beginPath();
      ctx.arc(esq + 6, y + 15, 6, 0, Math.PI * 2);
      ctx.fillStyle = COR.green;
      ctx.fill();
      ls.forEach(function (l) {
        texto(ctx, l, esq + 34, y, fi, COR.text2);
        y += tamFi * 1.34;
      });
      y += 8;
    });

    var rodY = base - hRodape;
    if (nota.length) {
      nota.forEach(function (l, i) {
        texto(ctx, l, esq, rodY - hNota + i * 16 * 1.3, fn, COR.muted);
      });
    }
    ctx.strokeStyle = COR.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(esq, rodY);
    ctx.lineTo(dir, rodY);
    ctx.stroke();

    var url = encurtaUrl(ctx, spec.url || DOMINIO, 380);
    texto(ctx, url, esq, rodY + 16, fonte(19, 700, false), COR.accent);
    texto(ctx, 'site independente, não é órgão oficial', dir, rodY + 16, fonte(15, 400, false), COR.muted, 'right');
  }

  function renderCard(spec, formato, scale, alvo) {
    var W = formato === '9x16' ? 1080 : 1200;
    var H = formato === '9x16' ? 1920 : 675;
    scale = scale || 1;
    var cv = alvo || document.createElement('canvas');
    cv.width = Math.round(W * scale);
    cv.height = Math.round(H * scale);
    var ctx = cv.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (formato === '9x16') desenhar9x16(ctx, spec);
    else desenhar16x9(ctx, spec);
    return cv;
  }

  function slugDe(spec) {
    var base = (spec && spec.slug) || (spec && spec.titulo) || 'card';
    return String(base).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'card';
  }

  function baixar(spec, formato, statusEl) {
    var cv = renderCard(spec, formato, 1);
    var nome = slugDe(spec) + '-' + formato + '.png';
    try {
      if (cv.toBlob) {
        cv.toBlob(function (blob) {
          if (!blob) { avisar(statusEl, 'Não foi possível gerar o PNG neste navegador.'); return; }
          dispararDownload(URL.createObjectURL(blob), nome);
          avisar(statusEl, 'PNG baixado: ' + nome);
        }, 'image/png');
      } else {
        dispararDownload(cv.toDataURL('image/png'), nome);
        avisar(statusEl, 'PNG baixado: ' + nome);
      }
    } catch (e) {
      avisar(statusEl, 'Não foi possível gerar o PNG neste navegador.');
    }
  }

  function dispararDownload(url, nome) {
    var a = document.createElement('a');
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (url.indexOf('blob:') === 0) setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function avisar(el, msg) {
    if (!el) return;
    el.textContent = msg;
    if (el._timer) clearTimeout(el._timer);
    el._timer = setTimeout(function () { if (el.textContent === msg) el.textContent = ''; }, 6000);
  }

  /* ───────────────────────────── formulário ─────────────────────────────── */
  var CAMPOS = ['slug', 'kicker', 'titulo', 'destaque', 'destaque_label', 'nota', 'fonte', 'url'];
  var ITENS = ['cm-item-1', 'cm-item-2', 'cm-item-3'];

  function el(id) { return document.getElementById(id); }

  function lerFormulario() {
    var spec = {};
    CAMPOS.forEach(function (campo) {
      var node = el('cm-' + campo.replace('_', '-'));
      if (node) spec[campo] = node.value.trim();
    });
    var itens = [];
    ITENS.forEach(function (id) {
      var node = el(id);
      if (node && node.value.trim()) itens.push(node.value.trim());
    });
    spec.itens = itens;
    if (!spec.url) spec.url = DOMINIO;
    return spec;
  }

  function aplicarSpecNoFormulario(spec) {
    CAMPOS.forEach(function (campo) {
      var node = el('cm-' + campo.replace('_', '-'));
      if (node) node.value = spec[campo] || '';
    });
    ITENS.forEach(function (id, i) {
      var node = el(id);
      if (node) node.value = (spec.itens && spec.itens[i]) || '';
    });
  }

  function atualizarPrevia() {
    if (!cvPreview) return;
    renderCard(lerFormulario(), formatoAtual, 0.5, cvPreview);
  }

  function agendarPrevia() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(atualizarPrevia, 90);
  }

  /* ───────────────────────────── exemplo/galeria ─────────────────────────── */
  function escaparHtml(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function montarExemplos(lista) {
    var alvo = el('cards-exemplos');
    if (!alvo) return;
    alvo.innerHTML = '';
    lista.forEach(function (spec, indice) {
      var art = document.createElement('article');
      art.className = 'excard';
      art.innerHTML =
        '<p class="exkicker">' + escaparHtml(spec.kicker || '') + '</p>' +
        '<h3>' + escaparHtml(spec.titulo || spec.slug || '') + '</h3>' +
        '<div class="ex-previews">' +
          '<figure><canvas data-indice="' + indice + '" data-formato="9x16"></canvas><figcaption>9:16 · Story e Status</figcaption></figure>' +
          '<figure><canvas data-indice="' + indice + '" data-formato="16x9"></canvas><figcaption>16:9 · X</figcaption></figure>' +
        '</div>' +
        '<div class="ex-actions">' +
          '<button type="button" class="btn" data-baixar-ex="' + indice + '" data-formato="9x16">Baixar 9:16</button>' +
          '<button type="button" class="btn ghost" data-baixar-ex="' + indice + '" data-formato="16x9">Baixar 16:9</button>' +
          '<button type="button" class="btn ghost" data-usar="' + indice + '">Usar este card</button>' +
        '</div>';
      alvo.appendChild(art);
    });

    alvo.querySelectorAll('canvas').forEach(function (cv) {
      var spec = lista[parseInt(cv.getAttribute('data-indice'), 10)];
      var fmt = cv.getAttribute('data-formato');
      var scale = fmt === '9x16' ? 0.34 : 0.42;
      renderCard(spec, fmt, scale, cv);
    });

    alvo.querySelectorAll('[data-baixar-ex]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var spec = lista[parseInt(btn.getAttribute('data-baixar-ex'), 10)];
        baixar(spec, btn.getAttribute('data-formato'), el('cm-status'));
      });
    });

    alvo.querySelectorAll('[data-usar]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var spec = lista[parseInt(btn.getAttribute('data-usar'), 10)];
        exemploAtual = spec;
        aplicarSpecNoFormulario(spec);
        formatoAtual = '9x16';
        marcarFormato();
        atualizarPrevia();
        var gerador = el('gerador');
        if (gerador && gerador.scrollIntoView) gerador.scrollIntoView({ behavior: 'smooth', block: 'start' });
        var tit = el('cm-titulo');
        if (tit && tit.focus) tit.focus({ preventScroll: true });
      });
    });
  }

  function marcarFormato() {
    document.querySelectorAll('.cm-fmt').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-fmt') === formatoAtual ? 'true' : 'false');
    });
  }

  function normalizarDados(dados) {
    var lista = [];
    if (Array.isArray(dados)) lista = dados.slice();
    else if (dados && typeof dados === 'object') {
      Object.keys(dados).sort().forEach(function (k) {
        var spec = Object.assign({}, dados[k]);
        if (!spec.slug) spec.slug = k;
        lista.push(spec);
      });
    }
    return lista.filter(function (s) { return s && typeof s === 'object'; });
  }

  function iniciar() {
    cvPreview = el('cm-preview');
    var form = el('cm-form');
    if (form) form.addEventListener('input', agendarPrevia);
    document.querySelectorAll('.cm-fmt').forEach(function (btn) {
      btn.addEventListener('click', function () {
        formatoAtual = btn.getAttribute('data-fmt');
        marcarFormato();
        atualizarPrevia();
      });
    });
    document.querySelectorAll('[data-baixar]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        baixar(lerFormulario(), btn.getAttribute('data-baixar'), el('cm-status'));
      });
    });
    var btnJson = el('cm-json');
    if (btnJson) btnJson.addEventListener('click', copiarJson);
    var btnLimpar = el('cm-limpar');
    if (btnLimpar) {
      btnLimpar.addEventListener('click', function () {
        aplicarSpecNoFormulario({ url: DOMINIO });
        atualizarPrevia();
        avisar(el('cm-status'), 'Campos limpos.');
      });
    }

    var dados = [];
    var bloco = el('cards-dados');
    if (bloco) {
      try { dados = normalizarDados(JSON.parse(bloco.textContent)); } catch (e) { dados = []; }
    }
    if (dados.length) {
      montarExemplos(dados);
      exemploAtual = dados[0];
      aplicarSpecNoFormulario(exemploAtual);
    } else {
      aplicarSpecNoFormulario({ url: DOMINIO });
    }
    marcarFormato();
    atualizarPrevia();
  }

  function copiarJson() {
    var txt = JSON.stringify(lerFormulario(), null, 2) + '\n';
    var saida = el('cm-json-out');
    if (saida) { saida.hidden = false; saida.textContent = txt; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () {
        avisar(el('cm-status'), 'JSON copiado.');
      }, function () {
        avisar(el('cm-status'), 'Não deu para copiar sozinho; o JSON está logo abaixo.');
      });
    } else {
      avisar(el('cm-status'), 'Copie o JSON logo abaixo.');
    }
  }

  function fontesProntas() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var pedidos = [
      '400 24px Inter', '500 32px Inter', '600 38px Inter', '700 26px Inter', '800 30px Inter', '800 200px Inter',
      '700 86px Merriweather', '700 52px Merriweather'
    ];
    return Promise.all(pedidos.map(function (f) {
      return document.fonts.load(f, 'Pinheiro 13 a 0 R$ 156');
    })).catch(function () {});
  }

  function aguardar() {
    var pronto = [escudoPronto, fontesProntas()];
    if (document.fonts && document.fonts.ready) pronto.push(document.fonts.ready);
    Promise.all(pronto).then(function (res) {
      logo = res[0] || null;
      iniciar();
    }, function () {
      iniciar();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', aguardar);
  } else {
    aguardar();
  }
})();
