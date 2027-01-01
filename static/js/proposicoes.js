// Proposições - filtra na hora os dados embutidos na própria página.
// Tudo vem do conteúdo gerado do acervo; nenhum número é inventado aqui.
(function () {
  "use strict";

  var fonte = document.getElementById("proposicoes-dados");
  if (!fonte) return;
  var ITENS = [];
  try { ITENS = JSON.parse(fonte.textContent || "[]"); } catch (e) { return; }
  if (!ITENS.length) return;

  var POR_PAGINA = 48;
  var CHIP_CLASSE = { ok: "ok", no: "rej", wait: "an", off: "neutro", neutro: "neutro" };
  var ICONES = {
    indicacao: '<path d="M16 5a7 7 0 0 0-4 12.8c.6.5.9 1.2.9 2.2h6.2c0-1 .3-1.7.9-2.2A7 7 0 0 0 16 5Z"/><path d="M13.2 23.5h5.6M14.2 26.5h3.6"/>',
    mocao: '<path d="M5 14v5l4 .8V13.2L5 14Z"/><path d="M9 13.4 22 7v18l-13-6.2"/><path d="M24 12c1.6 1 2.5 2.3 2.5 4s-.9 3-2.5 4"/>',
    requerimento: '<path d="M7 4h13l5 5v19H7z"/><path d="M20 4v5h5"/><path d="M11 15h9M11 20h5"/><path d="M20 24l4-3-4-3"/>',
    "projeto-lei-ordinaria": '<path d="M7 4h13l5 5v19H7z"/><path d="M20 4v5h5"/><circle cx="14.5" cy="19" r="3.2"/><path d="M14.5 16.8v4.4"/>',
    "projeto-lei-legislativo": '<path d="M7 4h13l5 5v19H7z"/><path d="M20 4v5h5"/><path d="M11 14h10M11 18h10M16 14v10M13 14v10M19 14v10"/>',
    "projeto-decreto-legislativo": '<path d="M7 4h13l5 5v19H7z"/><path d="M20 4v5h5"/><path d="M12 14l6 6M11 13l3-3 6 6-3 3-6-6ZM10 24h9"/>',
    "projeto-resolucao": '<path d="M7 4h13l5 5v19H7z"/><path d="M20 4v5h5"/><circle cx="15" cy="19" r="5"/><path d="M13 19l1.6 1.6L17.4 17"/>',
    "emenda-lei-organica": '<path d="M5 7c3-1.2 6-1.2 9 0v17c-3-1.2-6-1.2-9 0V7Z"/><path d="M25 7c-3-1.2-6-1.2-9 0v6"/><path d="M20 21l6-6 2 2-6 6-2.5.5.5-2.5Z"/>',
    "emenda-projeto-lei-legislativo": '<path d="M7 4h13l5 5v19H7z"/><path d="M20 4v5h5"/><path d="M11 14h8M11 18h5"/><path d="M19 25l5-5 2 2-5 5-2.5.5.5-2.5Z"/>',
    "emenda-projeto-lei-ordinaria": '<path d="M7 4h13l5 5v19H7z"/><path d="M20 4v5h5"/><path d="M13 21h8M15 21v-2l-1-3h5l-1 3v2M11 25h12"/>',
    "prestacao-contas-executivo": '<path d="M7 4h13l5 5v19H7z"/><path d="M20 4v5h5"/><path d="M11 24v-4M15 24v-7M19 24v-5"/>'
  };

  var q = document.getElementById("p-q");
  var selTipo = document.getElementById("p-tipo");
  var selAno = document.getElementById("p-ano");
  var selSit = document.getElementById("p-situacao");
  var selAutor = document.getElementById("p-autor");
  var chips = document.getElementById("p-chips");
  var status = document.getElementById("p-status");
  var lista = document.getElementById("p-lista");
  var tiposBox = document.getElementById("p-tipos");
  var limpar = document.getElementById("p-limpar");
  var mais = document.getElementById("p-mais");
  if (!q || !selTipo || !selAno || !selSit || !selAutor || !status || !lista) return;

  var estado = { q: "", tipo: "", ano: "", situacao: "", autor: "" };
  var mostrando = POR_PAGINA;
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
  function icone(tipo) {
    var corpo = ICONES[tipo] || '<path d="M7 4h13l5 5v19H7z"/><path d="M20 4v5h5M11 14h10M11 19h10"/>';
    return '<svg class="ic" viewBox="0 0 32 32" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + corpo + "</svg>";
  }
  function autoresDe(it) {
    if (!it._autores) {
      var au = String(it.au || "");
      it._autores = au && au !== "Sem autoria registrada"
        ? au.split(/\s*,\s*/).filter(function (x) { return x && x !== "Sem autoria registrada"; })
        : [];
    }
    return it._autores;
  }

  var TIPOS = [];
  var ANOS = [];
  var SITUACOES = [];
  var AUTORES = [];
  var mapaTipo = {};

  ITENS.forEach(function (it) {
    it.a = String(it.a || "");
    it._busca = norm([it.i, it.tl, it.t, it.a, it.e, it.au, it.s].join(" "));
    if (it.t && !mapaTipo[it.t]) { mapaTipo[it.t] = it.tl || it.t; TIPOS.push({ valor: it.t, rotulo: it.tl || it.t }); }
  });
  (function () {
    var anos = {}, sits = {}, aut = {};
    ITENS.forEach(function (it) {
      if (it.a) anos[it.a] = 1;
      if (it.s) sits[it.s] = 1;
      autoresDe(it).forEach(function (n) { aut[n] = 1; });
    });
    ANOS = Object.keys(anos).sort(function (a, b) { return Number(b) - Number(a) || String(b).localeCompare(String(a)); });
    SITUACOES = Object.keys(sits).sort(function (a, b) { return a.localeCompare(b); });
    AUTORES = Object.keys(aut).sort(function (a, b) { return a.localeCompare(b, "pt-BR"); }).map(function (n) { return { valor: n, rotulo: n }; });
  })();

  function passa(it, ignora) {
    if (estado.q && ignora !== "q" && it._busca.indexOf(norm(estado.q)) < 0) return false;
    if (estado.tipo && ignora !== "tipo" && it.t !== estado.tipo) return false;
    if (estado.ano && ignora !== "ano" && it.a !== estado.ano) return false;
    if (estado.situacao && ignora !== "situacao" && it.s !== estado.situacao) return false;
    if (estado.autor && ignora !== "autor") {
      var seus = autoresDe(it);
      if (seus.indexOf(estado.autor) < 0) return false;
    }
    return true;
  }

  function preencherSelect(sel, opcoes, atual, rotuloVazio) {
    var html = '<option value="">' + rotuloVazio + "</option>";
    opcoes.forEach(function (o) {
      html += '<option value="' + esc(o.valor) + '"' + (String(o.valor) === String(atual) ? " selected" : "") + ">" + esc(o.rotulo + " (" + o.n + ")") + "</option>";
    });
    sel.innerHTML = html;
  }

  function montarFiltros() {
    preencherSelect(selTipo, TIPOS.map(function (t) {
      return { valor: t.valor, rotulo: t.rotulo, n: ITENS.filter(function (it) { return passa(it, "tipo") && it.t === t.valor; }).length };
    }), estado.tipo, "Todos os tipos");

    preencherSelect(selAno, ANOS.map(function (a) {
      return { valor: a, rotulo: a, n: ITENS.filter(function (it) { return passa(it, "ano") && it.a === a; }).length };
    }), estado.ano, "Todos os anos");

    preencherSelect(selSit, SITUACOES.map(function (s) {
      return { valor: s, rotulo: s, n: ITENS.filter(function (it) { return passa(it, "situacao") && it.s === s; }).length };
    }), estado.situacao, "Todas");

    preencherSelect(selAutor, AUTORES.map(function (a) {
      return { valor: a.valor, rotulo: a.rotulo, n: ITENS.filter(function (it) { return passa(it, "autor") && autoresDe(it).indexOf(a.valor) >= 0; }).length };
    }), estado.autor, "Todos os autores");

    if (tiposBox) {
      Array.prototype.forEach.call(tiposBox.querySelectorAll("[data-tipo]"), function (card) {
        var t = card.getAttribute("data-tipo");
        var n = ITENS.filter(function (it) { return passa(it, "tipo") && it.t === t; }).length;
        var gnum = card.querySelector(".gnum");
        if (gnum) gnum.textContent = String(n);
        if (estado.tipo === t) card.classList.add("on"); else card.classList.remove("on");
        card.style.opacity = n ? "" : ".45";
      });
    }
  }

  function card(it) {
    var aut = it.au || "Sem autoria registrada";
    var classe = CHIP_CLASSE[it.c] || "neutro";
    return '<a class="pcard" href="' + esc(it.u) + '">' +
      '<span class="pcapa"><span class="ptipo">' + icone(it.t) + " " + esc(it.tl || "") + "</span>" +
      '<b class="pid">' + esc(it.i || "") + "</b></span>" +
      "<p>" + esc(it.e || "") + "</p>" +
      '<span class="pautoria">' + esc(aut) + "</span>" +
      '<span class="chip ' + classe + '">' + esc(it.s || "") + "</span>" +
      "</a>";
  }

  function render() {
    montarFiltros();

    var filtrados = ITENS.filter(function (it) { return passa(it); });
    filtrados.sort(function (x, y) { return (Number(y.o) || 0) - (Number(x.o) || 0) || String(y.a).localeCompare(String(x.a)); });
    if (mostrando > filtrados.length) mostrando = POR_PAGINA;
    var visiveis = filtrados.slice(0, mostrando);
    lista.innerHTML = visiveis.length
      ? visiveis.map(card).join("")
      : '<div class="vazio"><p>Nenhuma proposição com esses filtros. <a href="/proposicoes/">Limpar os filtros</a></p></div>';
    if (mais) {
      mais.hidden = filtrados.length <= mostrando;
      mais.textContent = "Carregar mais (" + Math.max(0, filtrados.length - mostrando) + ")";
    }

    var ativos = [];
    if (estado.q) ativos.push({ k: "q", t: "Busca: " + estado.q });
    if (estado.tipo) ativos.push({ k: "tipo", t: "Tipo: " + (mapaTipo[estado.tipo] || estado.tipo) });
    if (estado.ano) ativos.push({ k: "ano", t: "Ano: " + estado.ano });
    if (estado.situacao) ativos.push({ k: "situacao", t: "Situação: " + estado.situacao });
    if (estado.autor) ativos.push({ k: "autor", t: "Autor: " + estado.autor });
    if (chips) {
      chips.innerHTML = ativos.map(function (a) {
        return '<button type="button" class="chip neutro" data-limpar="' + a.k + '">' + esc(a.t) + ' <span class="x">×</span></button>';
      }).join("") + (ativos.length ? ' <a class="chip" href="/proposicoes/">Limpar tudo</a>' : "");
    }

    status.textContent = ativos.length
      ? "Mostrando " + visiveis.length + " de " + filtrados.length + " " + plural(filtrados.length, "proposição", "proposições") + " (de " + ITENS.length + " no acervo)"
      : ITENS.length + " proposições no acervo · use os filtros acima";

    var p = new URLSearchParams();
    if (estado.q) p.set("q", estado.q);
    if (estado.tipo) p.set("tipo", estado.tipo);
    if (estado.ano) p.set("ano", estado.ano);
    if (estado.situacao) p.set("situacao", estado.situacao);
    if (estado.autor) p.set("autor", estado.autor);
    var qs = p.toString();
    var nova = "/proposicoes/" + (qs ? "?" + qs : "");
    if (location.pathname + location.search !== nova) history.replaceState(null, "", nova);
  }

  function lerURL() {
    var sp = new URLSearchParams(location.search);
    estado.q = sp.get("q") || "";
    estado.tipo = sp.get("tipo") || "";
    estado.ano = sp.get("ano") || "";
    estado.situacao = sp.get("situacao") || "";
    estado.autor = sp.get("autor") || "";
    mostrando = POR_PAGINA;
    if (q) q.value = estado.q;
  }

  function aplicar() {
    mostrando = POR_PAGINA;
    render();
  }

  q.addEventListener("input", function () {
    clearTimeout(timer);
    timer = setTimeout(function () { estado.q = q.value.trim(); aplicar(); }, 140);
  });
  selTipo.addEventListener("change", function () { estado.tipo = selTipo.value; aplicar(); });
  selAno.addEventListener("change", function () { estado.ano = selAno.value; aplicar(); });
  selSit.addEventListener("change", function () { estado.situacao = selSit.value; aplicar(); });
  selAutor.addEventListener("change", function () { estado.autor = selAutor.value; aplicar(); });
  if (limpar) limpar.addEventListener("click", function (ev) {
    ev.preventDefault();
    estado = { q: "", tipo: "", ano: "", situacao: "", autor: "" };
    if (q) q.value = "";
    aplicar();
  });
  if (chips) chips.addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest("[data-limpar]") : null;
    if (!b) return;
    var k = b.getAttribute("data-limpar");
    if (k === "q") { estado.q = ""; q.value = ""; }
    if (k === "tipo") estado.tipo = "";
    if (k === "ano") estado.ano = "";
    if (k === "situacao") estado.situacao = "";
    if (k === "autor") estado.autor = "";
    aplicar();
  });
  if (tiposBox) tiposBox.addEventListener("click", function (ev) {
    var a = ev.target.closest ? ev.target.closest("a[data-tipo]") : null;
    if (!a) return;
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    ev.preventDefault();
    var t = a.getAttribute("data-tipo");
    estado.tipo = estado.tipo === t ? "" : t;
    aplicar();
  });
  if (mais) mais.addEventListener("click", function () { mostrando += POR_PAGINA; render(); });
  window.addEventListener("popstate", function () { lerURL(); aplicar(); });

  lerURL();
  render();
})();
