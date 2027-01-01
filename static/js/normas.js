// Leis e normas - filtra na mesma pagina a partir dos dados embutidos no HTML.
// Os dados saem do proprio conteudo gerado (nenhum numero e inventado aqui).
(function () {
  "use strict";

  var fonte = document.getElementById("normas-dados");
  if (!fonte) return;
  var DADOS = [];
  try { DADOS = JSON.parse(fonte.textContent || "[]"); } catch (e) { return; }
  if (!DADOS.length) return;

  var q = document.getElementById("n-q");
  var selTipo = document.getElementById("n-tipo");
  var selAno = document.getElementById("n-ano");
  var selSit = document.getElementById("n-situacao");
  var chips = document.getElementById("n-chips");
  var status = document.getElementById("n-status");
  var lista = document.getElementById("n-lista");
  var tiposBox = document.getElementById("n-tipos");
  var limpar = document.getElementById("n-limpar");
  var estado = { q: "", tipo: "", ano: "", situacao: "" };
  var timer = null;

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function norm(v) {
    return String(v == null ? "" : v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }
  function plural(n, um, varios) { return n === 1 ? um : varios; }

  DADOS.forEach(function (d) {
    d._busca = norm([d.nome, d.tipo_label, d.numero, d.ano, d.s, d.e].join(" "));
  });

  var TIPOS = {};
  DADOS.forEach(function (d) { if (d.tipo) TIPOS[d.tipo] = d.tipo_label || d.tipo; });

  function ordemTipo(slug) {
    var ordem = ["lei_ordinaria", "lei_organica", "decreto_legislativo", "resolucao", "portaria", "codigo_posturas", "regimento_interno"];
    var i = ordem.indexOf(slug);
    return i < 0 ? 99 : i;
  }

  function passa(d, ignora) {
    if (estado.q && ignora !== "q" && d._busca.indexOf(norm(estado.q)) < 0) return false;
    if (estado.tipo && ignora !== "tipo" && d.tipo !== estado.tipo) return false;
    if (estado.ano && ignora !== "ano" && String(d.ano) !== estado.ano) return false;
    if (estado.situacao && ignora !== "situacao" && d.s !== estado.situacao) return false;
    return true;
  }

  function opcoesSelect(sel, valores, atual, formato) {
    var html = '<option value="">' + (sel === selAno ? "Todos os anos" : sel === selTipo ? "Todos os tipos" : "Todas") + "</option>";
    valores.forEach(function (v) {
      html += '<option value="' + esc(v.valor) + '"' + (v.valor === atual ? " selected" : "") + ">" + esc(formato(v)) + "</option>";
    });
    sel.innerHTML = html;
  }

  function montarFiltros() {
    var anos = {}, sits = {};
    DADOS.forEach(function (d) {
      if (d.ano) anos[d.ano] = (anos[d.ano] || 0) + 1;
      if (d.s) sits[d.s] = (sits[d.s] || 0) + 1;
    });
    var listaAnos = Object.keys(anos).sort(function (a, b) { return Number(b) - Number(a) || String(b).localeCompare(String(a)); });
    var listaSits = Object.keys(sits).sort(function (a, b) { return sits[b] - sits[a] || a.localeCompare(b); });

    // contagens facetadas: cada filtro conta ignorando a propria dimensao
    var anosF = listaAnos.map(function (a) {
      var n = DADOS.filter(function (d) { return passa(d, "ano") && String(d.ano) === a; }).length;
      return { valor: a, n: n };
    });
    opcoesSelect(selAno, anosF, estado.ano, function (v) { return v.valor + " (" + v.n + ")"; });

    var sitsF = listaSits.map(function (s) {
      var n = DADOS.filter(function (d) { return passa(d, "situacao") && d.s === s; }).length;
      return { valor: s, n: n };
    });
    opcoesSelect(selSit, sitsF, estado.situacao, function (v) { return v.valor + " (" + v.n + ")"; });

    var tiposF = Object.keys(TIPOS).sort(function (a, b) { return ordemTipo(a) - ordemTipo(b); }).map(function (t) {
      var n = DADOS.filter(function (d) { return passa(d, "tipo") && d.tipo === t; }).length;
      return { valor: t, rotulo: TIPOS[t], n: n };
    });
    opcoesSelect(selTipo, tiposF, estado.tipo, function (v) { return v.rotulo + " (" + v.n + ")"; });

    if (tiposBox) {
      Array.prototype.forEach.call(tiposBox.querySelectorAll("[data-tipo]"), function (card) {
        var t = card.getAttribute("data-tipo");
        var n = DADOS.filter(function (d) { return passa(d, "tipo") && d.tipo === t; }).length;
        var gnum = card.querySelector(".gnum");
        if (gnum) gnum.textContent = String(n);
        if (estado.tipo === t) card.classList.add("on"); else card.classList.remove("on");
        card.style.opacity = n ? "" : ".45";
      });
    }
  }

  function cardNorma(d) {
    var partes = String(d.numero || "").split("/");
    var num = partes[0] || "";
    var suf = partes.length > 1 ? "/" + partes.slice(1).join("/") : "";
    var ic = '<svg class="ic" viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h13l5 5v19H7z"/><path d="M20 4v5h5"/><path d="M11 14h10M11 19h10M11 24h6"/></svg>';
    return '<a class="gcard ncard" href="' + esc(d.u) + '">' +
      '<span class="gcapa">' + ic + '<b class="gnum">' + esc(num) + (suf ? '<small>' + esc(suf) + "</small>" : "") + "</b></span>" +
      '<b class="gtit">' + esc(d.tipo_label) + "</b>" +
      '<span class="ementa">' + esc(d.e) + "</span>" +
      '<span class="nmeta">' + esc(d.dd) + (d.s ? ' <span class="chip ' + esc(d.sc) + '">' + esc(d.s) + "</span>" : "") + "</span>" +
      "</a>";
  }

  function render() {
    var filtrados = DADOS.filter(function (d) { return passa(d); });
    var porAno = {};
    filtrados.forEach(function (d) {
      var a = String(d.ano || "");
      (porAno[a] = porAno[a] || []).push(d);
    });
    var anos = Object.keys(porAno).sort(function (a, b) { return Number(b) - Number(a) || String(b).localeCompare(String(a)); });
    var html = "";
    anos.forEach(function (a) {
      var itens = porAno[a].sort(function (x, y) {
        return String(y.d).localeCompare(String(x.v)) || String(x.nome).localeCompare(String(y.nome));
      });
      html += '<section class="nano" data-ano="' + esc(a) + '"><div class="sec-head"><h2>' + esc(a || "Sem ano") +
        '</h2><span class="small">' + itens.length + " " + plural(itens.length, "norma", "normas") + "</span></div>" +
        '<div class="ngrid">' + itens.map(cardNorma).join("") + "</div></section>";
    });
    if (!html) {
      html = '<div class="vazio"><p>Nenhuma norma com esses filtros. <a href="/normas/">Limpar os filtros</a></p></div>';
    }
    lista.innerHTML = html;

    // chips ativos
    var ativos = [];
    if (estado.q) ativos.push({ chave: "q", texto: "Busca: " + estado.q });
    if (estado.tipo) ativos.push({ chave: "tipo", texto: "Tipo: " + (TIPOS[estado.tipo] || estado.tipo) });
    if (estado.ano) ativos.push({ chave: "ano", texto: "Ano: " + estado.ano });
    if (estado.situacao) ativos.push({ chave: "situacao", texto: "Situação: " + estado.situacao });
    chips.innerHTML = ativos.map(function (a) {
      return '<button type="button" class="chip neutro" data-limpar="' + a.chave + '">' + esc(a.texto) + ' <span class="x">×</span></button>';
    }).join("") + (ativos.length ? ' <a class="chip" href="/normas/">Limpar tudo</a>' : "");

    var temFiltro = ativos.length > 0;
    status.textContent = temFiltro
      ? "Mostrando " + filtrados.length + " de " + DADOS.length + " " + plural(DADOS.length, "norma", "normas")
      : DADOS.length + " " + plural(DADOS.length, "norma", "normas") + " no acervo";

    montarFiltros();

    // URL com o filtro para compartilhar
    var p = new URLSearchParams();
    if (estado.q) p.set("q", estado.q);
    if (estado.tipo) p.set("tipo", estado.tipo);
    if (estado.ano) p.set("ano", estado.ano || "");
    if (estado.situacao) p.set("situacao", estado.situacao);
    var qs = p.toString();
    var nova = "/normas/" + (qs ? "?" + qs : "");
    if (location.pathname + location.search !== nova) history.replaceState(null, "", nova);
  }

  function lerURL() {
    var sp = new URLSearchParams(location.search);
    estado.q = sp.get("q") || "";
    estado.tipo = sp.get("tipo") || "";
    estado.ano = sp.get("ano") || "";
    estado.situacao = sp.get("situacao") || "";
    if (estado.tipo && !TIPOS[estado.tipo]) estado.tipo = "";
    q.value = estado.q;
  }

  function sincronizarControles() {
    selTipo.value = estado.tipo;
    selAno.value = estado.ano;
    selSit.value = estado.situacao;
  }

  function aplicar() {
    montarFiltros();
    sincronizarControles();
    render();
  }

  q.addEventListener("input", function () {
    clearTimeout(timer);
    timer = setTimeout(function () { estado.q = q.value.trim(); render(); }, 140);
  });
  selTipo.addEventListener("change", function () { estado.tipo = selTipo.value; render(); });
  selAno.addEventListener("change", function () { estado.ano = selAno.value; render(); });
  selSit.addEventListener("change", function () { estado.situacao = selSit.value; render(); });
  limpar.addEventListener("click", function (ev) {
    ev.preventDefault();
    estado = { q: "", tipo: "", ano: "", situacao: "" };
    q.value = "";
    aplicar();
  });
  chips.addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest("[data-limpar]") : null;
    if (!b) return;
    var k = b.getAttribute("data-limpar");
    if (k === "q") { estado.q = ""; q.value = ""; }
    if (k === "tipo") estado.tipo = "";
    if (k === "ano") estado.ano = "";
    if (k === "situacao") estado.situacao = "";
    aplicar();
  });
  if (tiposBox) {
    tiposBox.addEventListener("click", function (ev) {
      var a = ev.target.closest ? ev.target.closest("a[data-tipo]") : null;
      if (!a) return;
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      ev.preventDefault();
      var t = a.getAttribute("data-tipo");
      estado.tipo = estado.tipo === t ? "" : t;
      aplicar();
    });
  }
  window.addEventListener("popstate", function () { lerURL(); estado.tipo = estado.tipo; aplicar(); });

  lerURL();
  aplicar();
})();
