(function () {
  var CARGO = {
    sen: { grupo: "Senadores", label: "Senador(a)", casa: "Senado federal" },
    fed: { grupo: "Deputados federais", label: "Deputado(a) federal", casa: "Câmara dos Deputados" },
    est: { grupo: "Deputados estaduais", label: "Deputado(a) estadual", casa: "Assembleia Legislativa do Maranhão" }
  };
  function fmtNum(n) { return n == null ? "—" : Number(n).toLocaleString("pt-BR"); }
  function fmtMoney(v) { return v == null ? "—" : "R$ " + Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function nomeCasa(url) {
    var u = String(url || "");
    if (u.indexOf("camara.leg.br") >= 0) return "Câmara dos Deputados";
    if (u.indexOf("senado.leg.br") >= 0) return "Senado Federal";
    if (u.indexOf("al.ma.leg.br") >= 0) return "ALEMA";
    return "perfil oficial";
  }
  function norm(s) { return String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  function fotoUrl(p) { return p.f || (p.sq ? "https://divulgacandcontas.tse.jus.br/divulga/rest/arquivo/img/20322002026/" + p.sq + "/MA" : ""); }
  function iniciais(s) { return String(s || "").split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w.charAt(0); }).join("").toUpperCase(); }
  function imgHtml(p, classe) {
    var u = fotoUrl(p);
    var mono = '<span class="qr-mono"' + (u ? ' style="display:none"' : "") + ">" + esc(iniciais(p.n)) + "</span>";
    return '<span class="qr-foto-wrap ' + (classe || "") + '">' + (u ? '<img class="qr-foto" loading="lazy" src="' + esc(u) + '" alt="Foto de ' + esc(p.n) + '">' : "") + mono + "</span>";
  }
  function ligarFallback(root) {
    root.querySelectorAll("img.qr-foto").forEach(function (img) {
      img.addEventListener("error", function () {
        img.style.display = "none";
        var m = img.parentNode.querySelector(".qr-mono");
        if (m) m.style.display = "flex";
        else { img.parentNode.innerHTML = '<span class="qr-mono">' + esc(iniciais(img.alt.replace(/^Foto de /, ""))) + "</span>"; }
      });
    });
  }
  function carregarDados() {
    var arquivos = ["/data/quem-representa-sen.json", "/data/quem-representa-fed.json", "/data/quem-representa-est.json"];
    return Promise.all(arquivos.map(function (u) {
      return fetch(u).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
    })).then(function (partes) {
      var out = [];
      partes.forEach(function (p) { (p.parlamentares || []).forEach(function (x) { out.push(x); }); });
      return out;
    });
  }
  function linhaVotos(p) {
    if (p.vp == null) return "Suplente em exercício · mandato até 2031";
    return fmtNum(p.vp) + " votos em Pinheiro · " + fmtNum(p.vm) + " no MA";
  }
  function cardHtml(p) {
    var c = CARGO[p.c] || { label: "" };
    var busca = norm([p.n, p.nc, p.p, c.label, p.sit].join(" "));
    return '<a class="qr-card" href="/quem-representa/' + encodeURIComponent(p.s) + '/" data-casa="' + esc(p.c) + '" data-busca="' + esc(busca) + '">' +
      imgHtml(p) +
      '<span class="qr-info">' +
        '<span class="qr-nome">' + esc(p.n) + "</span>" +
        '<span class="qr-sub"><span class="chip neutro">' + esc(p.p) + "</span> " + esc(c.label) + "</span>" +
        '<span class="qr-votos">' + esc(linhaVotos(p)) + "</span>" +
      "</span></a>";
  }
  function initLista(dados) {
    var box = document.getElementById("qr-lista");
    var status = document.getElementById("qr-status");
    var input = document.getElementById("qr-busca");
    var botoes = document.querySelectorAll(".qr-chips button");
    if (!box) return;
    var casas = ["sen", "fed", "est"];
    var html = "";
    casas.forEach(function (casa) {
      var arr = dados.filter(function (x) { return x.c === casa; });
      html += '<section class="qr-grupo" data-casa="' + casa + '" id="' + (casa === "sen" ? "senadores" : casa === "fed" ? "federais" : "estaduais") + '">' +
        "<h2>" + esc(CARGO[casa].grupo) + ' <span class="qr-cnt">(' + arr.length + ")</span></h2>" +
        '<div class="qr-grid">' + arr.map(cardHtml).join("") + "</div></section>";
    });
    box.innerHTML = html;
    ligarFallback(box);
    var atual = "todos";
    function aplicar() {
      var q = norm(input ? input.value : "").trim();
      var vis = 0;
      box.querySelectorAll(".qr-card").forEach(function (el) {
        var okCasa = atual === "todos" || el.getAttribute("data-casa") === atual;
        var okTexto = !q || el.getAttribute("data-busca").indexOf(q) >= 0;
        var ok = okCasa && okTexto;
        el.style.display = ok ? "" : "none";
        if (ok) vis++;
      });
      box.querySelectorAll(".qr-grupo").forEach(function (g) {
        var algum = Array.prototype.some.call(g.querySelectorAll(".qr-card"), function (el) { return el.style.display !== "none"; });
        g.style.display = algum ? "" : "none";
      });
      if (status) status.textContent = vis === dados.length ? dados.length + " parlamentares" : vis + " de " + dados.length + " parlamentares";
    }
    if (input) input.addEventListener("input", aplicar);
    botoes.forEach(function (b) {
      b.addEventListener("click", function () {
        atual = b.getAttribute("data-filtro") || "todos";
        botoes.forEach(function (x) { x.classList.toggle("on", x === b); });
        aplicar();
      });
    });
    aplicar();
  }
  function fato(rot, val) { return val ? "<dt>" + esc(rot) + "</dt><dd>" + val + "</dd>" : ""; }
  function initFicha(dados) {
    var box = document.getElementById("qr-ficha");
    if (!box) return;
    var slug = box.getAttribute("data-slug");
    var p = dados.filter(function (x) { return x.s === slug; })[0];
    if (!p) { box.innerHTML = '<p class="qr-nota">Não encontrei o registro deste parlamentar nos dados.</p>'; return; }
    var c = CARGO[p.c];
    var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(p.nasc || "");
    var nasc = m ? m[1] + "/" + m[2] + "/" + m[3] : null;
    var natural = p.nat ? p.nat + (p.nat.length > 2 ? "" : "") : null;
    var mandato = p.c === "sen" ? (p.vp == null ? "1ª suplente em exercício (mandato até 2031)" : "2027–2035") : "2027–2030";
    var situacao = p.sit + (p.vp != null ? " em 2026" : "");
    var h = "";
    h += '<div class="qr-ficha-head">' + imgHtml(p, "lg") +
      '<div><dl class="qr-fatos">' +
      fato("Nome completo", esc(p.nc || p.n)) +
      fato("Partido", esc(p.p)) +
      fato("Cargo", esc(c.label + " · " + c.casa)) +
      fato("Mandato", esc(mandato)) +
      fato("Situação eleitoral", esc(situacao)) +
      fato("Nascimento", esc(nasc || "")) +
      fato("Naturalidade", esc(natural || "")) +
      fato("Escolaridade", esc(p.esc || "")) +
      fato("Ocupação declarada", esc(p.ocup || "")) +
      "</dl></div></div>";
    if (p.obs) h += '<p class="qr-nota">' + esc(p.obs) + "</p>";
    h += '<section class="qr-bloco" id="eleicao"><h2>Como chegou (eleição de 2026)</h2>';
    if (p.vp != null) {
      h += '<div class="qr-kpis">' +
        '<div class="qr-kpi"><b>' + fmtNum(p.vp) + "</b><span>votos em Pinheiro</span></div>" +
        '<div class="qr-kpi"><b>' + (p.pct != null ? p.pct.toLocaleString("pt-BR") + "%" : "—") + "</b><span>dos votos nominais do cargo em Pinheiro</span></div>" +
        '<div class="qr-kpi"><b>' + (p.pos != null ? p.pos + "º" : "—") + "</b><span>mais votado em Pinheiro (de " + fmtNum(p.tc) + " candidatos)</span></div>" +
        '<div class="qr-kpi"><b>' + fmtNum(p.vm) + "</b><span>votos no Maranhão</span></div>" +
        "</div>" +
        '<p class="qr-fonte">Número de urna: ' + esc(p.nr || "—") + " · Partido: " + esc(p.p) + (p.col ? " · Coligação/federação: " + esc(p.col) : "") + ". Votos nominais do 1º turno (TSE, 04/10/2026).</p>";
    } else {
      h += '<p>Não disputou a eleição de 2026. Está no exercício do mandato como 1ª suplente do titular licenciado (Flávio Dino), com mandato até 2031.</p>';
    }
    h += "</section>";
    h += '<section class="qr-bloco" id="contato"><h2>Onde está agora</h2><div class="qr-fatos-wrap"><dl class="qr-fatos">';
    var temContato = false;
    if (p.mail) { h += "<dt>E-mail</dt><dd><a href=\"mailto:" + esc(p.mail) + "\">" + esc(p.mail) + "</a></dd>"; temContato = true; }
    if (p.tel) { h += "<dt>Telefone</dt><dd>" + esc(p.tel) + "</dd>"; temContato = true; }
    if (p.gab) { h += "<dt>Gabinete</dt><dd>" + esc(p.gab) + "</dd>"; temContato = true; }
    if (p.pf) { h += '<dt>Perfil oficial</dt><dd><a href="' + esc(p.pf) + '" target="_blank" rel="noopener">abrir no ' + esc(nomeCasa(p.pf) === "perfil oficial" ? "perfil oficial" : "site da " + nomeCasa(p.pf)) + "</a></dd>"; temContato = true; }
    h += "</dl></div>";
    if (!temContato) {
      if (p.c === "est") h += '<p class="qr-nota">A Assembleia Legislativa do Maranhão não tem dados abertos nem contato estruturado por deputado; consulte a <a href="https://al.ma.leg.br/sitealema/deputados" target="_blank" rel="noopener">página de deputados da ALEMA</a>.</p>';
      else h += '<p class="qr-nota">Contato e gabinete ainda não publicados pela Casa (posse em 01/02/2027).</p>';
    }
    h += "</section>";
    h += '<section class="qr-bloco" id="emendas"><h2>O que trouxe para Pinheiro (emendas)</h2>';
    if (p.em && p.em.length) {
      h += '<div class="table-scroll" tabindex="0" role="region" aria-label="Emendas para Pinheiro"><table class="data-table"><thead><tr><th>Ano</th><th>Emenda</th><th>Valor</th><th>Objeto</th><th>Situação</th></tr></thead><tbody>';
      p.em.forEach(function (e) {
        var total = (e.vi || 0) + (e.vc || 0);
        var det = fmtMoney(total);
        if (e.vi && e.vc) det += " (investimento " + fmtMoney(e.vi) + " + custeio " + fmtMoney(e.vc) + ")";
        h += "<tr><td>" + esc(e.ano) + '</td><td><a href="https://especiais.transferegov.sistema.gov.br/transferencia-especial/plano-acao/detalhe/' + encodeURIComponent(e.id) + '/dados-basicos" target="_blank" rel="noopener">' + esc(e.num) + "</a></td><td>" + esc(det) + "</td><td>" + esc(e.obj || e.area || "") + "</td><td>" + esc(e.sit) + " · aceite " + esc(e.ac || "—") + "</td></tr>";
      });
      h += "</tbody></table></div>";
      h += '<p class="qr-fonte">Fonte: Transferegov — Transferências Especiais (planos de ação para o beneficiário Pinheiro, id 6188). Valor previsto; não é repasse.</p>';
    } else {
      h += '<p>Nenhuma emenda federal registrada no Transferegov (Transferências Especiais) para Pinheiro em nome deste parlamentar entre 2021 e 2026.</p>';
    }
    h += '<p class="small">Veja todas as emendas para Pinheiro, inclusive estaduais: <a href="/emendas/">Emendas parlamentares</a>.</p></section>';
    h += '<section class="qr-bloco" id="bens"><h2>Patrimônio declarado em 2026</h2>';
    if (p.bens != null) {
      h += '<p class="qr-kpis-single"><b>' + fmtMoney(p.bens) + "</b> em bens declarados ao TSE.</p>";
      if (p.bt && p.bt.length) {
        h += '<div class="table-scroll" tabindex="0" role="region" aria-label="Maiores bens declarados"><table class="data-table"><thead><tr><th>Tipo</th><th>Bem</th><th style="text-align:right">Valor</th></tr></thead><tbody>';
        p.bt.forEach(function (b) {
          h += "<tr><td>" + esc(b[0]) + "</td><td>" + esc(b[1]) + '</td><td class="td-val" style="text-align:right">' + fmtMoney(b[2]) + "</td></tr>";
        });
        h += "</tbody></table></div>";
      }
      h += '<p class="qr-fonte">Valores autodeclarados pelo candidato ao TSE em 2026 (os maiores itens entre os bens declarados). Patrimônio muda a cada eleição; o valor é o que o próprio candidato declarou.</p>';
    } else {
      h += "<p>Não houve declaração de bens em 2026 (não disputou a eleição).</p>";
    }
    h += "</section>";
    h += '<section class="qr-bloco" id="fontes"><h2>Fontes e método</h2><ul class="qr-fontes">' +
      (p.sq ? '<li><a href="https://divulgacandcontas.tse.jus.br/divulga/#/candidato/2026/20322002026/MA/' + esc(p.sq) + '" target="_blank" rel="noopener">TSE · Divulgação de Candidaturas 2026</a> (candidatura, bens e votos em Pinheiro e no MA)</li>' : "") +
      (p.pf ? '<li><a href="' + esc(p.pf) + '" target="_blank" rel="noopener">' + esc(nomeCasa(p.pf)) + " · perfil oficial</a></li>" : "") +
      '<li><a href="https://api-publica.transferegov.gestao.gov.br/especiais" target="_blank" rel="noopener">Transferegov · Transferências Especiais</a></li>' +
      "</ul><p class=\"qr-fonte\">Dados lidos em 01/01/2027. O site é independente e não é órgão oficial; em caso de dúvida, vale a publicação oficial da Câmara, do Senado, da ALEMA ou do TSE.</p></section>";
    box.innerHTML = h;
    ligarFallback(box);
  }
  document.addEventListener("DOMContentLoaded", function () {
    if (!document.getElementById("qr-lista") && !document.getElementById("qr-ficha")) return;
    carregarDados().then(function (dados) {
      initLista(dados);
      initFicha(dados);
    }).catch(function (err) {
      var st = document.getElementById("qr-status");
      if (st) st.textContent = "Não foi possível carregar os dados agora. Tente de novo em instantes.";
      var f = document.getElementById("qr-ficha");
      if (f) f.innerHTML = '<p class="qr-nota">Não foi possível carregar os dados agora. Tente de novo em instantes.</p>';
    });
  });
})();
