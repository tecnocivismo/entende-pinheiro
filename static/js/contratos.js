(function () {
  var input = document.getElementById("con-q");
  var selAno = document.getElementById("con-ano");
  var status = document.getElementById("con-status");
  var box = document.getElementById("con-resultados");
  var kpis = document.getElementById("con-totais");
  var chips = document.querySelectorAll("[data-vista]");
  if (!input || !box) return;
  var vista = "fornecedores";

  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    return e;
  }
  function moeda(v) {
    return (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }
  function dataBr(iso) {
    var d = String(iso || "").slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.slice(8, 10) + "/" + d.slice(5, 7) + "/" + d.slice(0, 4) : d;
  }
  function cnpj(v) {
    var d = String(v || "").replace(/\D/g, "");
    if (d.length !== 14) return d;
    return d.slice(0, 2) + "." + d.slice(2, 5) + "." + d.slice(5, 8) + "/" + d.slice(8, 12) + "-" + d.slice(12);
  }
  function limpar() {
    while (box.firstChild) box.removeChild(box.firstChild);
  }
  function setVista(v) {
    vista = v === "contratos" ? "contratos" : "fornecedores";
    chips.forEach(function (c) {
      c.setAttribute("aria-pressed", c.getAttribute("data-vista") === vista ? "true" : "false");
      c.style.borderColor = c.getAttribute("data-vista") === vista ? "rgba(143,211,173,.55)" : "";
      c.style.color = c.getAttribute("data-vista") === vista ? "var(--text)" : "";
    });
  }
  function tabela(headers, rows) {
    var wrap = el("div", "table-scroll");
    wrap.setAttribute("tabindex", "0");
    var t = el("table", "data-table");
    var thead = el("thead");
    var trh = el("tr");
    headers.forEach(function (h) {
      var th = el("th", h.cls || "", h.label);
      if (h.colspan) th.colSpan = h.colspan;
      trh.appendChild(th);
    });
    thead.appendChild(trh);
    t.appendChild(thead);
    var tb = el("tbody");
    rows.forEach(function (cells) {
      var tr = el("tr");
      cells.forEach(function (c) {
        var td = el("td", c.cls || "");
        if (c.node) td.appendChild(c.node);
        else td.textContent = c.text !== undefined ? c.text : c;
        tr.appendChild(td);
      });
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    wrap.appendChild(t);
    return wrap;
  }
  function render(data) {
    limpar();
    if (kpis) {
      while (kpis.firstChild) kpis.removeChild(kpis.firstChild);
      var ks = [
        ["Contratos", String(data.total.n || 0)],
        ["Valor nos contratos", moeda(data.total.soma)],
        ["Fornecedores", String(data.fornecedores || 0)],
        ["Ano", data.ano || "todos"],
      ];
      ks.forEach(function (k) {
        var d = el("div", "kpi");
        d.appendChild(el("div", "kpi-val", k[1]));
        d.appendChild(el("div", "kpi-label", k[0]));
        kpis.appendChild(d);
      });
    }
    if (!data.itens || !data.itens.length) {
      status.textContent = "Nenhum contrato encontrado com esse filtro.";
      return;
    }
    if (vista === "fornecedores") {
      status.textContent = "Mostrando os " + data.itens.length + " maiores fornecedores entre os " + data.total.n + " contrato(s) encontrados.";
      var rows = data.itens.map(function (f) {
        var a = el("a", "", f.fornecedor);
        a.href = "?vista=contratos&q=" + encodeURIComponent(f.cnpj_fornecedor || f.fornecedor);
        a.style.color = "var(--gold-l)";
        return [
          { node: a, cls: "td-name" },
          { text: cnpj(f.cnpj_fornecedor) },
          { text: String(f.n), cls: "td-val" },
          { text: moeda(f.soma), cls: "td-val" },
          { text: dataBr(f.primeiro) + (f.ultimo && f.ultimo !== f.primeiro ? " a " + dataBr(f.ultimo) : "") },
        ];
      });
      box.appendChild(
        tabela(
          [{ label: "Fornecedor" }, { label: "CNPJ" }, { label: "Contratos", cls: "td-val" }, { label: "Valor", cls: "td-val" }, { label: "Primeiro contrato" }],
          rows
        )
      );
      var dica = el("p", "small", "Clique no nome do fornecedor para ver os contratos dele. Lista limitada aos 60 maiores por valor; use a busca para outros nomes.");
      dica.style.marginTop = "10px";
      box.appendChild(dica);
    } else {
      status.textContent = data.total.n === 1
        ? "1 contrato encontrado."
        : "Mostrando até 60 de " + data.total.n + " contrato(s) encontrados, em ordem de data de assinatura.";
      var rows2 = data.itens.map(function (c) {
        var link = el("a", "", "Ver no portal ↗");
        link.href = c.url_detalhe;
        link.target = "_blank";
        link.rel = "noopener";
        link.style.color = "var(--gold-l)";
        link.style.whiteSpace = "nowrap";
        return [
          { text: c.numero_contrato || "—", cls: "td-name" },
          { text: dataBr(c.data_assinatura) },
          { text: c.fornecedor || "—" },
          { text: moeda(c.valor), cls: "td-val" },
          { text: c.objeto || "", },
          { node: link },
        ];
      });
      box.appendChild(
        tabela(
          [{ label: "Contrato" }, { label: "Assinatura" }, { label: "Fornecedor" }, { label: "Valor", cls: "td-val" }, { label: "Objeto" }, { label: "Portal" }],
          rows2
        )
      );
    }
  }
  function buscar() {
    var p = new URLSearchParams();
    if (input.value.trim()) p.set("q", input.value.trim());
    if (selAno && selAno.value) p.set("ano", selAno.value);
    p.set("vista", vista);
    status.textContent = "Carregando…";
    fetch("/api/contratos?" + p.toString())
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d.erro) throw new Error(d.erro);
        render(d);
        var qs = new URLSearchParams();
        if (input.value.trim()) qs.set("q", input.value.trim());
        if (selAno && selAno.value) qs.set("ano", selAno.value);
        qs.set("vista", vista);
        history.replaceState(null, "", "?" + qs.toString());
      })
      .catch(function () {
        status.textContent = "Não foi possível consultar agora. Tente de novo.";
      });
  }

  var params = new URLSearchParams(window.location.search);
  if (params.get("q")) input.value = params.get("q");
  if (selAno && params.get("ano")) selAno.value = params.get("ano");
  setVista(params.get("vista") || "fornecedores");
  chips.forEach(function (c) {
    c.addEventListener("click", function () {
      setVista(c.getAttribute("data-vista"));
      buscar();
    });
  });
  var timer = null;
  input.addEventListener("input", function () {
    clearTimeout(timer);
    timer = setTimeout(buscar, 350);
  });
  if (selAno) selAno.addEventListener("change", buscar);
  buscar();
})();
