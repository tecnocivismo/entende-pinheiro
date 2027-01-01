// Indicadores de Pinheiro — desenha a página /indicadores/ a partir de
// /api/indicadores (Plataforma Municipal, IBGE 2108603). Cada número exibe
// fonte, ano e período informados pela origem; valores simulados são omitidos.
(function () {
  "use strict";

  var SIMULADOS = { cobertura_esf: true };
  var status = document.getElementById("ind-status");

  function byId(id) { return document.getElementById(id); }

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function toNum(v) {
    if (typeof v === "number") return isFinite(v) ? v : null;
    if (typeof v !== "string") return null;
    var t = v.trim();
    if (!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(t)) return null;
    var n = Number(t.replace(",", "."));
    return isFinite(n) ? n : null;
  }

  function num(v, casas) {
    var n = toNum(v);
    if (n == null) return "—";
    return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: casas == null ? 2 : casas }).format(n);
  }

  function fmt(v, unit) {
    var n = toNum(v);
    if (n == null) return "—";
    var u = String(unit == null ? "" : unit);
    if (u.indexOf("R$") >= 0) {
      if (Math.abs(n) >= 1e9) return "R$ " + (n / 1e9).toFixed(2).replace(".", ",") + " bi";
      if (Math.abs(n) >= 1e6) return "R$ " + (n / 1e6).toFixed(2).replace(".", ",") + " mi";
      if (Math.abs(n) >= 1e3) return "R$ " + (n / 1e3).toFixed(1).replace(".", ",") + " mil";
      return "R$ " + num(n);
    }
    if (u === "%") return n.toFixed(1).replace(".", ",") + "%";
    return num(n);
  }

  function ano(item) {
    if (!item) return "—";
    var partes = [];
    if (item.year != null && item.year !== "") partes.push(String(item.year));
    if (item.period != null && item.period !== "" && String(item.period) !== String(item.year)) {
      partes.push("período " + item.period);
    }
    return partes.length ? partes.join(" · ") : "—";
  }

  function safeUrl(u) {
    if (typeof u !== "string" || !u || u.length > 2048) return null;
    try {
      var x = new URL(u);
      if (x.protocol !== "https:" || x.username || x.password) return null;
      return x.href;
    } catch (e) { return null; }
  }

  function link(u, label) {
    var safe = safeUrl(u);
    var txt = esc(label || "fonte");
    return safe ? '<a href="' + esc(safe) + '" target="_blank" rel="noopener noreferrer">' + txt + "</a>" : txt;
  }

  function ind(data, code) {
    if (SIMULADOS[code]) return null;
    var set = data && data.indicadores;
    if (!set || typeof set !== "object") return null;
    var item = set[code];
    if (!item || typeof item !== "object") return null;
    return item;
  }

  function val(data, code) {
    var it = ind(data, code);
    return it ? toNum(it.value) : null;
  }

  function itemRow(data, label, code, ref, option) {
    var it = ind(data, code);
    var v = it ? toNum(it.value) : null;
    var valor = v == null ? "—" : fmt(v, it.unit);
    var extra = "";
    if (option === "mort") extra = v == null ? "" : v <= 10 ? ' <span class="chip ok">dentro da meta</span>' : v <= 20 ? ' <span class="chip an">atenção</span>' : ' <span class="chip rej">acima da meta</span>';
    if (option === "ideb_i") extra = v == null ? "" : v >= 6 ? ' <span class="chip ok">meta atingida</span>' : ' <span class="chip an">abaixo da meta</span>';
    if (option === "ideb_f") extra = v == null ? "" : v >= 5.5 ? ' <span class="chip ok">meta atingida</span>' : ' <span class="chip an">abaixo da meta</span>';
    if (option === "acs") extra = v == null ? "" : v >= 90 ? ' <span class="chip ok">meta atingida</span>' : v >= 70 ? ' <span class="chip an">parcial</span>' : ' <span class="chip rej">abaixo da meta</span>';
    if (option === "leitos") extra = v == null ? "" : v >= 2 ? ' <span class="chip ok">adequado</span>' : ' <span class="chip rej">insuficiente</span>';
    if (option === "uti") extra = v == null ? "" : v >= 10 ? ' <span class="chip ok">adequado</span>' : ' <span class="chip rej">abaixo do parâmetro</span>';
    return '<tr><td>' + esc(label) + extra + '</td><td class="num">' + esc(valor) +
      '</td><td>' + esc(ref || "—") + '</td><td>' + esc(ano(it)) + '</td><td>' +
      link(it && it.source_url, (it && it.source) || "fonte") + '</td></tr>';
  }

  function table(headers, rows, caption) {
    var h = headers.map(function (x) { return "<th>" + esc(x) + "</th>"; }).join("");
    return '<div class="ind-tablewrap"><table class="ind-table">' +
      (caption ? "<caption class=\"small\" style=\"text-align:left;padding:10px 12px 0\">" + esc(caption) + "</caption>" : "") +
      "<thead><tr>" + h + "</tr></thead><tbody>" + rows + "</tbody></table></div>";
  }

  function cor(v, escala) {
    if (v == null) return "var(--muted)";
    var s = escala === 100 ? v : v * 100;
    if (s >= 70) return "var(--accent)";
    if (s >= 50) return "var(--accent-soft)";
    return "var(--red-l)";
  }

  function gauge(label, item, escala, texto, desc) {
    var v = item ? toNum(item.value) : null;
    var w = v == null ? 0 : Math.max(0, Math.min(100, escala === 100 ? v : v * 100));
    var c = cor(v, escala);
    return '<div class="ind-gauge"><div class="ind-glabel">' + esc(label) + '</div>' +
      '<div class="ind-gval" style="color:' + c + '">' + (v == null ? "—" : texto(v)) + '</div>' +
      '<div class="ind-track"><div class="ind-fill" style="width:' + w + '%;background:' + c + '"></div></div>' +
      '<div class="ind-sub">' + esc(desc) + " · " + esc(ano(item)) + "</div></div>";
  }

  function renderPanorama(mun) {
    byId("ind-gauges").innerHTML = [
      gauge("IDHM", ind(mun, "idhm"), 1, function (v) { return v.toFixed(3).replace(".", ","); }, "Escala 0–1"),
      gauge("Mortalidade infantil", ind(mun, "mortalidade_infantil"), 0.01, function (v) { return v.toFixed(1).replace(".", ","); }, "Por mil nascidos vivos · meta ≤ 10"),
      gauge("IDEB anos iniciais", ind(mun, "ideb_anos_iniciais"), 0.1, function (v) { return v.toFixed(1).replace(".", ","); }, "Escala 0–10 · meta nacional 6,0"),
      gauge("IPS geral", ind(mun, "ips_geral"), 100, function (v) { return v.toFixed(1).replace(".", ","); }, "Escala 0–100")
    ].join("");
  }

  function renderIdhm(mun) {
    var idhm = ind(mun, "idhm");
    var v = idhm ? toNum(idhm.value) : null;
    var classe = v == null ? "Sem dado" : v >= 0.8 ? "Muito alto" : v >= 0.7 ? "Alto" : v >= 0.6 ? "Médio" : "Baixo";
    var cel = function (label, code) {
      var it = ind(mun, code);
      var x = it ? toNum(it.value) : null;
      var c = cor(x, 1);
      return '<div class="ind-cell"><div class="l">' + esc(label) + '</div>' +
        '<div class="v" style="color:' + c + '">' + (x == null ? "—" : x.toFixed(3).replace(".", ",")) + '</div>' +
        '<div class="y">' + esc(ano(it)) + '</div></div>';
    };
    var vida = ind(mun, "expectativa_vida");
    var vv = vida ? toNum(vida.value) : null;
    byId("ind-idhm").innerHTML =
      '<div class="ind-big"><span class="v" style="color:' + cor(v, 1) + '">' + (v == null ? "—" : v.toFixed(3).replace(".", ",")) + '</span>' +
      '<div class="c"><b>' + esc(classe) + '</b><br>Brasil: 0,765 · Nordeste: 0,663 · ' + esc(ano(idhm)) + '</div></div>' +
      '<div class="ind-grid">' + cel("Longevidade", "idhm_longevidade") + cel("Educação", "idhm_educacao") + cel("Renda", "idhm_renda") +
      '<div class="ind-cell"><div class="l">Expectativa de vida</div><div class="v">' + (vv == null ? "—" : vv.toFixed(1).replace(".", ",") + " anos") +
      '</div><div class="y">' + esc(ano(vida)) + '</div></div></div>' +
      '<p class="ind-fonte">Fonte: ' + link(idhm && idhm.source_url, "PNUD / Atlas Brasil") + '. IDHM e dimensões são do Censo 2010.</p>';
  }

  function renderIps(mun) {
    var ips = ind(mun, "ips_geral");
    var v = ips ? toNum(ips.value) : null;
    var dims = [
      ["Necessidades humanas básicas", "ips_nhb"],
      ["Fundamentos do bem-estar", "ips_fbe"],
      ["Oportunidades", "ips_oportunidades"]
    ];
    var blocos = [
      { titulo: "Saúde e bem-estar", code: "ips_saude_bem_estar", linhas: [
        ["Cobertura vacinal (poliomielite)", "ips_cobertura_vacinal"],
        ["Mortalidade infantil (5 anos)", "ips_mort_infantil_5"],
        ["Hospitalizações por CSAP", "ips_hospit_csap"],
        ["Gravidez na adolescência", "ips_gravidez_adolescencia"]] },
      { titulo: "Segurança pessoal", code: "ips_seguranca_pessoal", linhas: [
        ["Homicídios (100 mil hab.)", "ips_homicidios"],
        ["Assassinatos de mulheres", "ips_assassinatos_mulheres"],
        ["Assassinatos de jovens", "ips_assassinatos_jovens"]] },
      { titulo: "Moradia e saneamento", code: "ips_moradia", linhas: [
        ["Esgoto adequado", "ips_esgoto_adequado"],
        ["Água tratada (rede)", "ips_agua_rede"],
        ["Coleta de resíduos", "ips_coleta_residuos"],
        ["Iluminação elétrica", "ips_iluminacao_eletrica"]] },
      { titulo: "Inclusão social", code: "ips_inclusao_social", linhas: [
        ["Paridade de gênero", "ips_paridade_genero"],
        ["Paridade de negros", "ips_paridade_negros"],
        ["Acesso a direitos humanos", "ips_direitos_humanos"],
        ["Liberdades individuais", "ips_liberdades"]] }
    ];
    var dimHtml = dims.map(function (d) {
      var it = ind(mun, d[1]);
      var x = it ? toNum(it.value) : null;
      return '<div class="ind-cell"><div class="l">' + esc(d[0]) + '</div><div class="v" style="color:' + cor(x, 100) + '">' +
        (x == null ? "—" : x.toFixed(1).replace(".", ",")) + '</div><div class="y">' + esc(ano(it)) + '</div></div>';
    }).join("");
    var blocosHtml = blocos.map(function (b) {
      var main = ind(mun, b.code);
      var mv = main ? toNum(main.value) : null;
      var linhas = b.linhas.map(function (l) {
        var it = ind(mun, l[1]);
        var x = it ? toNum(it.value) : null;
        if (!it || x == null) return "";
        return '<div class="ind-item"><b>' + esc(l[0]) + '</b><span>' + esc(fmt(x, it.unit)) + " · " + esc(ano(it)) + '</span></div>';
      }).join("");
      return '<div class="ind-block"><h3>' + esc(b.titulo) + (mv == null ? "" : ' <span style="font-size:15px;color:' + cor(mv, 100) + '">' + mv.toFixed(1).replace(".", ",") + '</span>') + '</h3>' +
        '<div class="ind-list">' + (linhas || '<div class="small">Indicadores não informados.</div>') + '</div></div>';
    }).join("");
    byId("ind-ips").innerHTML =
      '<div class="ind-big"><span class="v" style="color:' + cor(v, 100) + '">' + (v == null ? "—" : v.toFixed(1).replace(".", ",")) + '</span>' +
      '<div class="c">Escala 0–100 · ' + esc(ano(ips)) + '</div></div>' +
      '<div class="ind-grid">' + dimHtml + '</div>' + blocosHtml +
      '<p class="ind-fonte">Fonte: ' + link(ips && ips.source_url, "IPS Brasil") + '. O valor e o ano são os da edição informada pela fonte.</p>';
  }

  function renderSaude(mun) {
    var rows = [
      itemRow(mun, "Mortalidade infantil", "mortalidade_infantil", "meta ≤ 10", "mort"),
      itemRow(mun, "Leitos por 1.000 hab.", "leitos_por_mil", "≥ 2,0", "leitos"),
      itemRow(mun, "Leitos UTI SUS por 100 mil", "leitos_uti_sus_por_100k", "≥ 10", "uti"),
      itemRow(mun, "Cobertura de ACS", "cobertura_acs", "≥ 90%", "acs"),
      itemRow(mun, "Agentes comunitários ativos", "acs_ativos", "—"),
      itemRow(mun, "Cobertura da atenção primária (APS)", "cobertura_aps", "—"),
      itemRow(mun, "Expectativa de vida", "expectativa_vida", "—"),
      itemRow(mun, "Habitantes por agente comunitário", "razao_acs_populacao", "—")
    ].join("");
    byId("ind-saude").innerHTML = table(["Indicador", "Valor", "Referência", "Ano/período", "Fonte"], rows) +
      '<p class="ind-fonte">A Cobertura ESF não aparece: a fonte a marca como "Dado simulado para MVP".</p>';
  }

  function renderEducacao(mun) {
    var rows = [
      itemRow(mun, "IDEB anos iniciais (rede municipal)", "ideb_anos_iniciais", "meta nacional 6,0", "ideb_i"),
      itemRow(mun, "IDEB anos finais (rede municipal)", "ideb_anos_finais", "meta nacional 5,5", "ideb_f"),
      itemRow(mun, "IPS — acesso ao conhecimento básico", "ips_conhecimento_basico", "0–100"),
      itemRow(mun, "Abandono no ensino fundamental", "ips_abandono_fund", "< 1%"),
      itemRow(mun, "Abandono no ensino médio", "ips_abandono_medio", "< 5%"),
      itemRow(mun, "Distorção idade-série (médio)", "ips_distorcao_serie", "—"),
      itemRow(mun, "Taxa de analfabetismo (15+)", "taxa_analfabetismo", "—"),
      itemRow(mun, "Nota mediana no ENEM", "ips_enem_mediana", "—")
    ].join("");
    byId("ind-educacao").innerHTML = table(["Indicador", "Valor", "Referência", "Ano/período", "Fonte"], rows);
  }

  function renderRenda(mun) {
    var rows = [
      itemRow(mun, "PIB municipal", "pib", "—"),
      itemRow(mun, "PIB per capita", "pib_per_capita", "—"),
      itemRow(mun, "População estimada", "populacao_estimada", "—"),
      itemRow(mun, "Renda domiciliar per capita", "renda_per_capita", "Censo 2010"),
      itemRow(mun, "Índice de Gini", "gini", "0 = igual, 1 = desigual"),
      itemRow(mun, "Pobreza (renda < R$ 140)", "pct_pobreza", "—"),
      itemRow(mun, "Extrema pobreza (renda < R$ 70)", "pct_extrema_pobreza", "—"),
      itemRow(mun, "Famílias no Bolsa Família", "bf_familias", "—"),
      itemRow(mun, "% de famílias no Bolsa Família", "bf_familias_pct", "—"),
      itemRow(mun, "Valor médio do Bolsa Família", "bf_valor_medio", "—"),
      itemRow(mun, "Total repassado pelo Bolsa Família", "bf_valor_total", "—"),
      itemRow(mun, "Admissões formais (CAGED)", "admissoes_caged", "—"),
      itemRow(mun, "Desligamentos (CAGED)", "desligamentos_caged", "—"),
      itemRow(mun, "Saldo de empregos formais", "saldo_caged", "—"),
      itemRow(mun, "Área territorial", "area_km2", "—"),
      itemRow(mun, "Densidade demográfica", "densidade_demografica", "—")
    ].join("");
    byId("ind-renda").innerHTML = table(["Indicador", "Valor", "Referência", "Ano/período", "Fonte"], rows);
  }

  function renderOds(mun) {
    var pontos = [
      [1, "Erradicação da pobreza"], [2, "Fome zero"], [3, "Saúde e bem-estar"], [4, "Educação de qualidade"],
      [5, "Igualdade de gênero"], [6, "Água e saneamento"], [7, "Energia limpa"], [8, "Trabalho e crescimento"],
      [9, "Indústria e infraestrutura"], [10, "Redução das desigualdades"], [11, "Cidades sustentáveis"], [12, "Consumo responsável"],
      [13, "Ação climática"], [14, "Vida na água"], [15, "Vida terrestre"], [16, "Paz e justiça"], [17, "Parcerias"]
    ];
    var geral = ind(mun, "idsc_pontuacao_geral");
    var gv = geral ? toNum(geral.value) : null;
    var classif = ind(mun, "idsc_classificacao");
    var pos = classif && classif.value != null ? Math.round(toNum(classif.value) || 0) : null;
    var cards = pontos.map(function (p) {
      var it = ind(mun, "idsc_ods" + p[0]);
      var x = it ? toNum(it.value) : null;
      return '<div class="o" title="' + esc(p[1]) + '"><div class="n">ODS ' + p[0] + '</div><div class="s" style="color:' + cor(x, 100) + '">' +
        (x == null ? "—" : x.toFixed(0)) + '</div><div class="b" style="width:' + (x == null ? 0 : Math.max(0, Math.min(100, x))) + '%;background:' + cor(x, 100) + '"></div></div>';
    }).join("");
    byId("ind-ods").innerHTML =
      '<div class="ind-big"><span class="v" style="color:' + cor(gv, 100) + '">' + (gv == null ? "—" : gv.toFixed(1).replace(".", ",")) + '</span>' +
      '<div class="c">Pontuação geral IDSC · ' + esc(ano(geral)) + (pos == null ? "" : '<br>Posição ' + esc(pos) + " entre os municípios do Brasil") + '</div></div>' +
      '<div class="ind-ods">' + cards + '</div>' +
      '<p class="ind-fonte">Fonte: ' + link(geral && geral.source_url, "IDSC-BR — Instituto Cidades Sustentáveis / SDSN") +
      '. A fonte informa só o ano de extração (2026), não o ano-base de cada ODS.</p>';
  }

  function capagCard(label, it, desc) {
    var v = it ? toNum(it.value) : null;
    if (isNaN(v)) v = null;
    var alerta = it && it.alerta != null && String(it.alerta) !== "" ? '<div class="ind-sub" style="margin-top:4px">Conceito: <b>' + esc(it.alerta) + '</b></div>' : "";
    return '<div class="ind-cell"><div class="l">' + esc(label) + '</div><div class="v">' + (v == null ? "—" : num(v)) + '</div>' +
      '<div class="y">' + esc((it && it.indicator_name) || "") + '</div>' + alerta +
      '<div class="y" style="margin-top:4px">' + esc(ano(it)) + ' · ' + link(it && it.source_url, (it && it.source) || "fonte") + '</div>' +
      '<div class="ind-sub" style="margin-top:4px">' + esc(desc) + '</div></div>';
  }

  function barra(pct, escala) {
    var v = toNum(pct);
    if (v == null) return "";
    var w = Math.max(0, Math.min(100, escala === 1 ? v * 1 : v));
    var c = v > 85 ? "var(--red-l)" : v > 65 ? "var(--accent-soft)" : "var(--accent)";
    return '<div class="ind-track"><div class="ind-fill" style="width:' + w + '%;background:' + c + '"></div></div>';
  }

  function renderFin(mun, fiscal) {
    var fonte = function (code) { return ind(mun, code) || ind(fiscal, code); };
    var capag = [
      ["Nota geral", fonte("capag_nota"), "Capacidade de pagamento (A a D)."],
      ["Endividamento", fonte("capag_endividamento_nota"), "Indicador 1 da CAPAG."],
      ["Liquidez", fonte("capag_liquidez_nota"), "Indicador 3 da CAPAG."],
      ["Poupança corrente", fonte("capag_poupanca_nota"), "Indicador 2 da CAPAG."]
    ];
    byId("ind-capag").innerHTML = '<div class="ind-block"><h3>Capacidade de pagamento (CAPAG)</h3><div class="ind-grid">' +
      capag.map(function (c) { return capagCard(c[0], c[1], c[2]); }).join("") + "</div>" +
      '<p class="ind-fonte">Fonte: Tesouro Nacional / STN (CAPAG).</p></div>';

    var pes = fonte("perc_pessoal_rcl");
    var pv = pes ? toNum(pes.value) : null;
    var pesNota = pv == null ? "Indicador indisponível" : pv <= 54 ? "Dentro do limite prudencial (54%)" : pv <= 60 ? "Acima do limite prudencial; teto da LRF é 60%" : "Acima do limite da LRF (60%)";
    var pesAlerta = pv != null && pv > 54 ? '<div class="ind-alert">' + esc(pesNota) + "</div>" : '<div class="ind-ok">' + esc(pesNota) + "</div>";
    var inv = fonte("perc_investimento_rcl");
    var iv = inv ? toNum(inv.value) : null;
    var end = fonte("perc_endividamento_rcl");
    var ev = end ? toNum(end.value) : null;
    var caixa = fonte("caixa");
    byId("ind-fiscal").innerHTML = '<div class="ind-block"><h3>Indicadores fiscais</h3><div class="ind-grid">' +
      '<div class="ind-cell"><div class="l">Despesa com pessoal / RCL</div><div class="v">' + (pv == null ? "—" : pv.toFixed(1).replace(".", ",") + "%") + '</div>' + barra(pv) + pesAlerta +
      '<div class="y">' + esc(ano(pes)) + '</div></div>' +
      '<div class="ind-cell"><div class="l">Investimento / RCL</div><div class="v">' + (iv == null ? "—" : iv.toFixed(1).replace(".", ",") + "%") + '</div>' + barra(iv == null ? null : iv * 2.5) +
      '<div class="y">' + esc(ano(inv)) + '</div></div>' +
      '<div class="ind-cell"><div class="l">Endividamento (DCL) / RCL</div><div class="v">' + (ev == null ? "—" : ev.toFixed(1).replace(".", ",") + "%") + '</div>' +
      '<div class="y">Limite: 120% da RCL · ' + esc(ano(end)) + '</div></div>' +
      '<div class="ind-cell"><div class="l">Caixa disponível</div><div class="v">' + esc(fmt(caixa && caixa.value, caixa && caixa.unit)) + '</div>' +
      '<div class="y">' + esc(ano(caixa)) + '</div></div></div>' +
      '<p class="ind-fonte">Fonte: SICONFI / STN (FINBRA e RREO). A RCL usada é estimativa da fonte.</p></div>';

    var despesas = [
      ["Despesa total", "despesa_total"],
      ["Despesas correntes", "despesa_corrente"],
      ["Pessoal e encargos sociais", "despesa_pessoal"],
      ["Outras despesas correntes", "outras_desp_corr"],
      ["Despesas de capital", "despesa_capital"],
      ["Investimentos", "investimento"],
      ["Despesa com educação", "despesa_educacao"],
      ["Despesa com saúde", "despesa_saude"],
      ["Amortização da dívida", "amortizacao_divida"],
      ["Juros e encargos da dívida", "despesa_juros"],
      ["Gasto total por habitante", "gasto_per_capita"],
      ["Gasto com pessoal por habitante", "gasto_pessoal_per_capita"],
      ["Gasto com educação por habitante", "gasto_educacao_per_capita"],
      ["Gasto com saúde por habitante", "gasto_saude_per_capita"]
    ];
    var rowsDespesa = despesas.map(function (d) { return itemRow(mun, d[0], d[1], "—"); }).join("");
    byId("ind-despesas").innerHTML = '<div class="ind-block"><h3>Despesas</h3>' +
      table(["Indicador", "Valor", "Referência", "Ano/período", "Fonte"], rowsDespesa) + '</div>';

    var receitas = [
      ["Receitas correntes", "receita_corrente"],
      ["Receita Corrente Líquida (estimada)", "rcl"],
      ["Receita tributária própria", "receita_tributaria"],
      ["Transferências correntes", "transferencias_correntes"],
      ["Transferências da União", "transf_uniao"],
      ["FPM — Fundo de Participação", "transf_fpm"],
      ["Transferências dos estados", "transf_estados"],
      ["Transferências de capital", "transf_capital"],
      ["Autonomia financeira", "autonomia_financeira"],
      ["Dependência de transferências", "dependencia_transferencias"],
      ["Receita corrente por habitante", "receita_per_capita"],
      ["Receita própria por habitante", "receita_propria_per_capita"],
      ["Resultado orçamentário", "resultado_orcamentario"],
      ["Regra de Ouro", "regra_ouro"]
    ];
    var rowsReceita = receitas.map(function (d) { return itemRow(mun, d[0], d[1], "—"); }).join("");
    byId("ind-receitas").innerHTML = '<div class="ind-block"><h3>Receitas</h3>' +
      table(["Indicador", "Valor", "Referência", "Ano/período", "Fonte"], rowsReceita) + '</div>';

    var social = [
      ["Gasto com educação (% da receita corrente)", "perc_educacao_receita", "mínimo constitucional 25%"],
      ["Gasto com saúde (% da receita corrente)", "perc_saude_receita", "mínimo constitucional 15%"],
      ["Gasto com educação por habitante", "gasto_educacao_per_capita", "—"],
      ["Gasto com saúde por habitante", "gasto_saude_per_capita", "—"]
    ];
    var rowsSocial = social.map(function (d) { return itemRow(mun, d[0], d[1], d[2]); }).join("");
    byId("ind-social-fin").innerHTML = '<div class="ind-block"><h3>Saúde e educação</h3>' +
      table(["Indicador", "Valor", "Referência", "Ano/período", "Fonte"], rowsSocial) +
      '<p class="ind-fonte">Fonte: SICONFI / STN (FINBRA, despesas por função).</p></div>';
  }

  function renderEmendas(em) {
    var box = byId("ind-emendas");
    if (!em) { box.innerHTML = ""; return; }
    var itens = (em.parlamentares || []).map(function (p) {
      return '<div class="ind-item"><b>' + esc(p.nome) + '</b><span>' + esc(p.count) + (p.count === 1 ? " emenda" : " emendas") +
        " · " + esc(fmt(p.valor_total, "R$")) + (p.areas && p.areas.length ? " · " + esc(p.areas.join(", ")) : "") + '</span></div>';
    }).join("");
    box.innerHTML = '<div class="ind-block"><h3>Emendas parlamentares (Pix) — ' + esc(em.year) + '</h3>' +
      '<p class="small">' + esc(em.count) + (em.count === 1 ? " emenda" : " emendas") + " · " + esc(fmt(em.total, "R$")) + " no total</p>" +
      '<div class="ind-list">' + (itens || '<div class="small">Nenhuma emenda informada para o ano.</div>') + '</div>' +
      '<p class="ind-fonte">Fonte: Transferegov (transferências especiais, EC 105/2019).</p></div>';
  }

  function carregar(url) {
    return fetch(url, { headers: { Accept: "application/json" } }).then(function (r) {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    });
  }

  function iniciar() {
    var res = Promise.allSettled([
      carregar("/api/indicadores"),
      carregar("/api/indicadores?parte=fiscal"),
      carregar("/api/indicadores?parte=emendas")
    ]);
    res.then(function (results) {
      var mun = results[0].status === "fulfilled" ? results[0].value : null;
      var fiscal = results[1].status === "fulfilled" ? results[1].value : null;
      var emendas = results[2].status === "fulfilled" ? results[2].value : null;
      if (mun) {
        try {
          renderPanorama(mun);
          renderIdhm(mun);
          renderIps(mun);
          renderSaude(mun);
          renderEducacao(mun);
          renderRenda(mun);
          renderOds(mun);
          renderFin(mun, fiscal);
        } catch (e) {
          if (status) status.textContent = "Parte dos indicadores não pôde ser exibida agora. Recarregue a página para tentar de novo.";
        }
      } else {
        if (status) status.textContent = "Não foi possível carregar os indicadores agora. Recarregue a página para tentar de novo.";
      }
      renderEmendas(emendas);
      var fin = byId("ind-fin-status");
      if (fin) fin.textContent = mun || fiscal ? "Finanças municipais carregadas · o ano-base varia por indicador." : "As contas públicas não puderam ser carregadas agora. Recarregue a página para tentar de novo.";
      if (status) {
        var falhas = results.filter(function (r) { return r.status === "rejected"; }).length;
        status.textContent = falhas
          ? "Alguns dados não carregaram agora; os blocos disponíveis seguem exibidos."
          : "Dados carregados. O ano-base e a fonte podem variar entre indicadores.";
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
