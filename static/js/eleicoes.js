// Página Eleições: lê /api/eleicoes e monta os blocos sem innerHTML com texto
// cru — cada texto passa por textContent.
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const nf = new Intl.NumberFormat("pt-BR");
  const pf = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
  const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const esc = (s) => String(s == null ? "" : s);
  const num = (v) => (v == null || isNaN(v) ? "—" : nf.format(v));
  const pct = (v) => (v == null || isNaN(v) ? "—" : pf.format(v) + "%");

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function table(cols, rows, opts) {
    opts = opts || {};
    const wrap = el("div", "est-tw");
    wrap.tabIndex = 0;
    wrap.setAttribute("role", "region");
    wrap.setAttribute("aria-label", opts.label || "Tabela de resultados");
    const t = el("table", "est-t");
    if (opts.caption) {
      const cap = el("caption", "est-cap", opts.caption);
      t.appendChild(cap);
    }
    const thead = el("thead");
    const tr = el("tr");
    cols.forEach((c) => {
      const th = el("th", c.num ? "num" : "", c.label);
      th.scope = "col";
      tr.appendChild(th);
    });
    thead.appendChild(tr);
    t.appendChild(thead);
    const tb = el("tbody");
    rows.forEach((r) => {
      const line = el("tr");
      r.forEach((cell, i) => {
        const td = el("td", cols[i] && cols[i].num ? "num" : "");
        if (cell instanceof Node) td.appendChild(cell);
        else td.textContent = esc(cell);
        line.appendChild(td);
      });
      tb.appendChild(line);
    });
    t.appendChild(tb);
    wrap.appendChild(t);
    return wrap;
  }

  function bars(items, label) {
    const box = el("div", "est-bars");
    const max = Math.max(1, ...items.map((i) => i.value || 0));
    items.forEach((i) => {
      const row = el("div", "est-bar");
      row.appendChild(el("span", "est-bar-l", i.label));
      const track = el("span", "est-bar-t");
      track.setAttribute("aria-hidden", "true");
      const fill = el("span", "est-bar-f");
      fill.style.width = Math.round(((i.value || 0) / max) * 100) + "%";
      track.appendChild(fill);
      row.appendChild(track);
      const val = el("span", "est-bar-v", i.valueText || num(i.value));
      row.appendChild(val);
      box.appendChild(row);
    });
    if (label) box.setAttribute("aria-label", label);
    return box;
  }

  function stat(n, label) {
    const d = el("div", "stat");
    d.appendChild(el("span", "n", n));
    d.appendChild(el("span", "l", label));
    return d;
  }

  function render(d) {
    const r = d.resumo || {};
    // Panorama
    const p = $("ele-panorama");
    if (p) {
      p.appendChild(stat(num(r.eleitores_aptos), "eleitores aptos (2024)"));
      p.appendChild(stat(num(r.comparecimento), "compareceram"));
      p.appendChild(stat(num(r.abstencoes), "não foram votar"));
      p.appendChild(stat(num(r.candidatos_prefeito), "candidatos a prefeito"));
      p.appendChild(stat(num(r.candidatos_vereador), "candidatos a vereador"));
      p.appendChild(stat(num(r.vagas_vereador), "vagas na Câmara"));
    }
    const sub = $("ele-panorama-sub");
    if (sub) {
      const t = (d.totais || []).filter((x) => x.ano === 2024);
      const pv = t.find((x) => x.cargo === "prefeito"), vv = t.find((x) => x.cargo === "vereador");
      if (pv && vv) {
        sub.textContent = `Em 2024 foram ${num(pv.votos_validos)} votos válidos para prefeito e ${num(vv.votos_validos)} para vereador; brancos ${num(vv.votos_brancos)} e nulos ${num(vv.votos_nulos)} no cargo de vereador. Quociente eleitoral: ${num(vv.quociente_eleitoral)}.`;
      }
    }
    // Cruzamentos
    const cz = $("ele-cruzamentos");
    if (cz) {
      (d.cruzamentos || []).forEach((c) => {
        const card = el("article", "ele-cruz-card");
        card.appendChild(el("h3", "ele-h3", c.titulo));
        card.appendChild(el("p", null, c.texto));
        cz.appendChild(card);
      });
    }
    // Prefeito
    const pr = $("ele-prefeito");
    if (pr) {
      const rows = (d.prefeito || []).map((c) => [
        c.nome_urna || c.nome, c.partido || "—", c.votos, pct(c.pct_validos),
        c.situacao + (c.vice_nome ? " · vice: " + c.vice_nome : ""),
      ]);
      pr.appendChild(table([
        { label: "Candidato" }, { label: "Partido" }, { label: "Votos", num: true },
        { label: "% válidos", num: true }, { label: "Situação" },
      ], rows, { label: "Resultado para prefeito em 2024", caption: "Prefeito de Pinheiro — eleição de 2024 (TSE/TRE-MA)" }));
    }
    // Partidos
    const pa = $("ele-partidos");
    if (pa) {
      const rows = (d.partidos || []).map((p) => [p.partido, p.candidatos, num(p.votos), p.eleitos]);
      pa.appendChild(table([{ label: "Partido" }, { label: "Candidatos", num: true }, { label: "Votos", num: true }, { label: "Eleitos", num: true }], rows, { label: "Votos por partido em 2024" }));
    }
    // Vereadores mais votados
    const ve = $("ele-vereadores");
    if (ve) {
      const rows = (d.vereadores || []).slice(0, 25).map((c) => [c.numero || "—", c.nome_urna || c.nome, c.partido || "—", num(c.votos), pct(c.pct_validos), c.situacao]);
      ve.appendChild(table([{ label: "Nº" }, { label: "Nome" }, { label: "Partido" }, { label: "Votos", num: true }, { label: "%", num: true }, { label: "Situação" }], rows, { label: "Vereadores mais votados em 2024" }));
      ve.appendChild(el("p", "small", "Os 25 mais votados de 197 candidatos. A lista completa está no arquivo de resultado oficial citado no fim da página."));
    }
    // Câmara atual
    const ca = $("ele-camara");
    if (ca) {
      const rows = (d.camara || []).map((v) => [v.nome, v.partido_2024 || v.partido_2020 || "—", num(v.votos_2024), num(v.votos_2020), v.situacao_2024 || v.situacao_2020 || "—"]);
      ca.appendChild(table([{ label: "Vereador" }, { label: "Partido" }, { label: "Votos 2024", num: true }, { label: "Votos 2020", num: true }, { label: "Situação 2024" }], rows, { label: "Câmara atual e votações de 2020 e 2024" }));
    }
    // Quem representa 2026
    const qr = $("ele-quem");
    if (qr) {
      const nomes = { sen: "Senador", fed: "Deputado federal", est: "Deputado estadual" };
      const grupos = {};
      (d.quem_representa || []).forEach((p) => { (grupos[p.casa] = grupos[p.casa] || []).push(p); });
      Object.keys(grupos).forEach((k) => {
        const g = grupos[k].slice(0, 5).map((p) => [p.nome, p.partido || "—", num(p.votos_pinheiro), pct(p.pct_pinheiro), p.posicao_pinheiro ? p.posicao_pinheiro + "º" : "—"]);
        qr.appendChild(el("h3", "ele-h3", nomes[k] || k));
        qr.appendChild(table([{ label: "Candidato" }, { label: "Partido" }, { label: "Votos em Pinheiro", num: true }, { label: "% em Pinheiro", num: true }, { label: "Posição em Pinheiro", num: true }], g, { label: "Mais votados em Pinheiro em 2026 — " + (nomes[k] || k) }));
      });
    }
    // Emendas especiais
    const em = $("ele-emendas");
    if (em) {
      const rows = (d.emendas_especiais || []).map((e) => [e.parlamentar_nome || "—", e.ano || "—", e.categoria || "—", money.format((e.valor_investimento || 0) + (e.valor_custeio || 0)), e.situacao || "—"]);
      em.appendChild(table([{ label: "Parlamentar" }, { label: "Ano", num: true }, { label: "Tipo" }, { label: "Valor", num: true }, { label: "Situação" }], rows, { label: "Emendas especiais destinadas a Pinheiro" }));
    }
    // IBGE
    const ib = $("ele-ibge");
    if (ib) {
      const rows = (d.indicadores || []).map((i) => { const v = i.indicador || "", uni = (i.unidade || "").toLowerCase(); const val = uni.indexOf("mil reais") >= 0 ? money.format((i.valor || 0) * 1000) : num(i.valor); return [v, i.ano || "—", val + (i.unidade && uni.indexOf("mil reais") < 0 ? " " + i.unidade : ""), i.fonte || "IBGE"]; });
      ib.appendChild(table([{ label: "Indicador" }, { label: "Ano", num: true }, { label: "Valor", num: true }, { label: "Fonte" }], rows, { label: "Indicadores do IBGE" }));
    }
    // Saúde / CNES
    const sa = $("ele-saude");
    if (sa) {
      const rows = (d.saude || []).map((s) => [s.esfera || "—", s.gestao || "—", s.total, s.sus]);
      sa.appendChild(table([{ label: "Esfera" }, { label: "Gestão" }, { label: "Estabelecimentos", num: true }, { label: "Atendem pelo SUS", num: true }], rows, { label: "Estabelecimentos de saúde (CNES)" }));
    }
  }

  const status = $("ele-status");
  fetch("/api/eleicoes")
    .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then((d) => { render(d); if (status) { status.textContent = "Dados de 2024 (TSE/TRE-MA) e fontes oficiais carregados."; status.style.display = "none"; } })
    .catch(() => { if (status) status.textContent = "Não foi possível carregar os resultados agora. Tente de novo em alguns minutos."; });
})();
