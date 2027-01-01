// Estatísticas da Câmara - desenha a página /estatisticas/ a partir de
// /api/estatisticas (banco D1 pinheiro-dados). Só formata números que a API
// já contou; nenhum valor é calculado no navegador além de percentuais simples.
(function () {
  "use strict";

  var fmt = new Intl.NumberFormat("pt-BR");

  function byId(id) { return document.getElementById(id); }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function n(v) {
    var x = Number(v);
    return isFinite(x) ? fmt.format(x) : "0";
  }
  function pct(a, b) {
    if (!b) return "0%";
    return Math.round((100 * a) / b) + "%";
  }
  function set(id, html) {
    var el = byId(id);
    if (el) el.innerHTML = html;
  }

  function bars(items, opts) {
    opts = opts || {};
    items = (items || []).filter(function (x) { return x && x.n > 0; });
    if (!items.length) return '<p class="small">Sem dados.</p>';
    var max = 0;
    items.forEach(function (x) { if (x.n > max) max = x.n; });
    var total = items.reduce(function (s, x) { return s + x.n; }, 0);
    var html = '<div class="est-bars">';
    items.forEach(function (x) {
      var w = Math.max(1, Math.round((100 * x.n) / (max || 1)));
      var share = total ? pct(x.n, total) : "";
      html += '<div class="est-bar">' +
        '<span class="est-bar-l">' + esc(x.label) + '</span>' +
        '<span class="est-bar-t"><span class="est-bar-f" style="width:' + w + '%"></span></span>' +
        '<span class="est-bar-v">' + n(x.n) + (opts.share ? " <em>" + share + "</em>" : "") + '</span>' +
        '</div>';
    });
    return html + '</div>';
  }

  function table(cols, rows, foot) {
    var h = '<div class="est-tw"><table class="est-t"><thead><tr>';
    cols.forEach(function (c) {
      h += "<th" + (c.num ? ' class="num"' : "") + ">" + esc(c.label) + "</th>";
    });
    h += "</tr></thead><tbody>";
    rows.forEach(function (r) {
      h += "<tr>";
      r.forEach(function (cell, i) {
        h += "<td" + (cols[i] && cols[i].num ? ' class="num"' : "") + ">" + cell + "</td>";
      });
      h += "</tr>";
    });
    h += "</tbody>";
    if (foot) {
      h += "<tfoot><tr>";
      foot.forEach(function (cell, i) {
        h += "<td" + (cols[i] && cols[i].num ? ' class="num"' : "") + ">" + cell + "</td>";
      });
      h += "</tr></tfoot>";
    }
    h += "</table></div>";
    return h;
  }

  function cellNum(v) {
    return v ? n(v) : '<span class="est-zero">·</span>';
  }

  function objetoParaItens(obj) {
    return Object.keys(obj || {}).map(function (k) { return { label: k, n: obj[k] }; });
  }

  function render(d) {
    var r = d.camara.resumo || {};

    // Panorama
    var cards = [
      ["Sessões", r.sessoes],
      ["Presenças", r.presencas],
      ["Matérias", r.materias],
      ["Votações", r.votacoes],
      ["Votos", r.votos],
      ["Vereadores", r.vereadores],
      ["Proposições", d.proposicoes.total],
      ["Aprovadas", d.proposicoes.aprovadas]
    ];
    set("est-panorama", cards.map(function (c) {
      return '<div class="stat"><span class="n">' + n(c[1]) + '</span><span class="l">' + esc(c[0]) + "</span></div>";
    }).join(""));
    set("est-panorama-sub",
      n(d.proposicoes.total) + " proposições registradas, " + n(d.proposicoes.aprovadas) +
      " com situação de aprovada (" + pct(d.proposicoes.aprovadas, d.proposicoes.total) +
      "), de " + n(d.autores.total) + " autores.");

    // Proposições: tipo x aprovação
    var aprovMap = {};
    (d.proposicoes.aprovacao_tipo || []).forEach(function (x) { aprovMap[x.tipo] = x; });
    var tipoRows = (d.proposicoes.por_tipo || []).map(function (x) {
      var a = aprovMap[x.label];
      return [
        "<strong>" + esc(x.label) + "</strong>",
        n(x.n),
        a && a.aprovadas != null ? n(a.aprovadas) : '<span class="est-zero">·</span>',
        a ? a.pct + "%" : '<span class="est-zero">·</span>'
      ];
    });
    set("est-proposicoes-tipo", table(
      [{ label: "Tipo" }, { label: "Proposições", num: true }, { label: "Aprovadas", num: true }, { label: "Taxa de aprovação", num: true }],
      tipoRows,
      ["<strong>Total</strong>", n(d.proposicoes.total), n(d.proposicoes.aprovadas), pct(d.proposicoes.aprovadas, d.proposicoes.total)]
    ));

    // Situação, ano, tema, local
    set("est-proposicoes-situacao", bars(d.proposicoes.por_situacao, { share: true }));
    set("est-proposicoes-ano", bars(d.proposicoes.por_ano, { share: true }));
    var temas = (d.proposicoes.por_tema || []).map(function (x) {
      return { label: x.label || "Sem tema", n: x.n };
    });
    set("est-proposicoes-tema", bars(temas, { share: true }));
    set("est-proposicoes-local", bars((d.proposicoes.por_local || []).slice(0, 12)));

    var cz = d.cruzamentos || {};

    // Local x autor
    var la = cz.local_autor || { autores: [], locais: [], com_local: 0 };
    var colsLA = [{ label: "Local" }]
      .concat(la.autores.map(function (a) { return { label: a, num: true }; }))
      .concat([{ label: "Outros", num: true }, { label: "Total", num: true }]);
    var rowsLA = (la.locais || []).map(function (loc) {
      var row = ["<strong>" + esc(loc.local) + "</strong>"];
      la.autores.forEach(function (a) { row.push(cellNum(loc.por_autor[a] || 0)); });
      row.push(cellNum(loc.outros || 0));
      row.push("<strong>" + n(loc.total) + "</strong>");
      return row;
    });
    set("est-local-autor", rowsLA.length ? table(colsLA, rowsLA) : '<p class="small">Sem dados de local com autoria de vereador.</p>');
    set("est-local-escopo", "São " + n(la.com_local) + " proposições com local indicado e autoria de vereador, de " + n(d.proposicoes.total) + " no total.");

    // Tema x ano
    var ta = cz.tema_ano || { anos: [], linhas: [] };
    var colsTA = [{ label: "Tema" }]
      .concat(ta.anos.map(function (a) { return { label: a, num: true }; }))
      .concat([{ label: "Total", num: true }]);
    var rowsTA = ta.linhas.map(function (l) {
      var row = ["<strong>" + esc(l.tema) + "</strong>"];
      ta.anos.forEach(function (a) { row.push(cellNum(l.por_ano[a] || 0)); });
      row.push("<strong>" + n(l.total) + "</strong>");
      return row;
    });
    set("est-tema-ano", rowsTA.length ? table(colsTA, rowsTA) : '<p class="small">Sem dados de tema por ano.</p>');

    // Presença x proposições
    var pp = cz.presenca_proposicoes || [];
    var rowsPP = pp.map(function (v) {
      return [
        "<strong>" + esc(v.nome) + "</strong>",
        esc(v.partido || "Sem partido"),
        n(v.presencas),
        v.pct_presenca + "%",
        n(v.proposicoes)
      ];
    });
    set("est-presenca-prop", rowsPP.length ? table([
      { label: "Vereador" },
      { label: "Partido" },
      { label: "Presenças", num: true },
      { label: "Presença", num: true },
      { label: "Proposições", num: true }
    ], rowsPP) : '<p class="small">Sem dados de presença.</p>');

    // Votos por partido x tipo
    var vt = cz.votos_partido_tipo || { tipos: [], partidos: [] };
    var colsVT = [{ label: "Partido" }]
      .concat(vt.tipos.map(function (t) { return { label: t, num: true }; }))
      .concat([{ label: "Total", num: true }]);
    var rowsVT = vt.partidos.map(function (p) {
      var row = ["<strong>" + esc(p.partido) + "</strong>"];
      vt.tipos.forEach(function (t) {
        var c = (p.por_tipo || {})[t] || { favor: 0, contra: 0, abstencao: 0 };
        var total = c.favor + c.contra + c.abstencao;
        if (!total) { row.push('<span class="est-zero">·</span>'); return; }
        row.push('<span class="est-pct">' + pct(c.favor, total) + '</span><span class="est-frac">' + n(c.favor) + " de " + n(total) + "</span>");
      });
      row.push("<strong>" + n(p.total) + "</strong>");
      return row;
    });
    set("est-votos-partido-tipo", rowsVT.length ? table(colsVT, rowsVT) : '<p class="small">Sem dados de votos por tipo.</p>');

    // Ranking de autores
    set("est-ranking-autores", bars((d.autores.ranking || []).map(function (a) {
      return { label: a.nome, n: a.n };
    })));

    // Partidos
    var rowsPart = (d.autores.partidos || []).map(function (p) {
      return [
        "<strong>" + esc(p.partido) + "</strong>",
        n(p.autores),
        n(p.props),
        n(p.media_props),
        p.media_pct + "%"
      ];
    });
    set("est-partidos", rowsPart.length ? table([
      { label: "Partido" },
      { label: "Autores", num: true },
      { label: "Proposições", num: true },
      { label: "Proposições por autor", num: true },
      { label: "Presença média", num: true }
    ], rowsPart) : '<p class="small">Sem dados por partido.</p>');

    // Sessões
    var sessAno = objetoParaItens(d.camara.sessoes_por_ano);
    sessAno.sort(function (a, b) { return String(a.label).localeCompare(String(b.label)); });
    set("est-sessoes-ano", bars(sessAno));
    var sessTipo = objetoParaItens(d.camara.sessoes_por_tipo);
    sessTipo.sort(function (a, b) { return b.n - a.n; });
    set("est-sessoes-tipo", bars(sessTipo));

    // Destinatários
    var rowsDest = (d.camara.destinatarios || []).map(function (x) {
      return ["<strong>" + esc(x.nome) + "</strong>", esc(x.cargo || "—"), n(x.n)];
    });
    set("est-destinatarios", rowsDest.length ? table([
      { label: "Destinatário" },
      { label: "Cargo" },
      { label: "Citações", num: true }
    ], rowsDest) : '<p class="small">Sem dados de destinatários.</p>');

    // Normas: tipo x situação
    var ns = d.normas || {};
    var sitKeys = [];
    (ns.tabela || []).forEach(function (linha) {
      Object.keys(linha).forEach(function (k) {
        if (k === "tipo" || k === "total") return;
        if (sitKeys.indexOf(k) < 0) sitKeys.push(k);
      });
    });
    var sitLabel = function (k) {
      var mapa = { vigente: "Em vigor", a_verificar: "A verificar", prazo_expirado: "Prazo expirado", apresentada: "Apresentada", apresentado: "Apresentado" };
      return mapa[k] || k.replace(/_/g, " ").replace(/^\w/, function (c) { return c.toUpperCase(); });
    };
    var ordenaSit = ["vigente", "a_verificar", "prazo_expirado"].filter(function (k) { return sitKeys.indexOf(k) >= 0; })
      .concat(sitKeys.filter(function (k) { return ["vigente", "a_verificar", "prazo_expirado"].indexOf(k) < 0; }));
    var colsN = [{ label: "Tipo" }, { label: "Total", num: true }]
      .concat(ordenaSit.map(function (k) { return { label: sitLabel(k), num: true }; }));
    var rowsN = (ns.tabela || []).map(function (l) {
      var row = ["<strong>" + esc(l.tipo) + "</strong>", n(l.total)];
      ordenaSit.forEach(function (k) { row.push(cellNum(l[k] || 0)); });
      return row;
    });
    var footN = ["<strong>Total</strong>", n(ns.total)];
    ordenaSit.forEach(function (k) {
      var soma = 0;
      (ns.tabela || []).forEach(function (l) { soma += l[k] || 0; });
      footN.push(soma ? n(soma) : '<span class="est-zero">·</span>');
    });
    set("est-normas-tipo", rowsN.length ? table(colsN, rowsN, footN) : '<p class="small">Sem normas registradas.</p>');
    set("est-normas-ano", bars(ns.por_ano || []));

    var status = byId("est-status");
    if (status) status.style.display = "none";
  }

  var status = byId("est-status");
  fetch("/api/estatisticas")
    .then(function (resp) {
      if (!resp.ok) throw new Error("HTTP " + resp.status);
      return resp.json();
    })
    .then(render)
    .catch(function () {
      if (status) status.textContent = "Não foi possível carregar as estatísticas agora. Recarregue a página em instantes.";
    });
})();
