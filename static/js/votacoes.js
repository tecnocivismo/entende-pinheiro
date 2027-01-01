// Votações da Câmara - desenha a página /votacoes/ a partir de
// /api/votacoes e /api/votacoes/opcoes (banco D1 pinheiro-dados).
// Só formata o que a API devolve; nenhum número é inventado aqui.
(function () {
  "use strict";

  var POR_PAGINA = 24;

  var CLASSE_RESULTADO = {
    "Aprovado": "ok",
    "Rejeitado": "rej",
    "Adiado votação": "an",
    "Em votação": "ver",
    "Em discussão": "ver"
  };

  var estado = {
    q: "",
    resultado: "",
    vereador: "",
    total: 0,
    carregadas: 0,
    token: 0,
    carregando: false
  };
  var temporizador = null;

  function byId(id) { return document.getElementById(id); }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function num(v) {
    var x = Number(v);
    return isFinite(x) && x > 0 ? Math.floor(x) : 0;
  }
  function plural(n, um, varios) {
    return n === 1 ? um : varios;
  }
  function fmtData(v) {
    var s = String(v || "");
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return m[3] + "/" + m[2] + "/" + m[1];
    return s;
  }

  function cartao(it, selVereador) {
    var d = String(it.data || "");
    var iso = /^(\d{4})-(\d{2})-(\d{2})/.test(d);
    var dataHtml = "";
    if (iso) {
      dataHtml = '<span class="date-badge" title="' + esc(fmtData(d)) + '"><b>' +
        esc(d.slice(8, 10)) + "</b><span>" + esc(d.slice(5, 7) + "/" + d.slice(0, 4)) + "</span></span>";
    } else if (d) {
      dataHtml = '<span class="date-badge"><span>' + esc(fmtData(d)) + "</span></span>";
    }

    var sessaoTxt = it.sessao ? "Sessão " + it.sessao : "Sessão";
    var sessaoHtml = it.sessao_slug
      ? '<a class="vot-sessao" href="/sessoes/' + encodeURIComponent(it.sessao_slug) + '/">' + esc(sessaoTxt) + " →</a>"
      : '<span class="vot-sessao">' + esc(sessaoTxt) + "</span>";

    var materiaTxt = it.materia || "Matéria sem identificação";
    var materiaHtml = it.proposicao_slug
      ? '<a href="/proposicoes/' + encodeURIComponent(it.proposicao_slug) + '/">' + esc(materiaTxt) + "</a>"
      : esc(materiaTxt);

    var resultado = it.resultado || "";
    var classeRes = CLASSE_RESULTADO[resultado] || "neutro";
    var chips = "";
    if (resultado) chips += '<span class="chip ' + classeRes + '">' + esc(resultado) + "</span>";
    if (it.fase) chips += '<span class="chip neutro">' + esc(it.fase) + "</span>";

    var favor = num(it.favor), contra = num(it.contra), abst = num(it.abstencoes);
    var placar = '<span class="vot-placar"><b>' + favor + "</b> a favor" +
      " · <b>" + contra + "</b> contra · <b>" + abst + "</b> " + plural(abst, "abstenção", "abstenções") + "</span>";

    var nominal = Array.isArray(it.nominal) ? it.nominal : [];
    var grupos = { favor: [], contra: [], abst: [] };
    nominal.forEach(function (v) {
      var voto = String(v.voto || "");
      if (voto === "A Favor") grupos.favor.push(v);
      else if (voto === "Contra") grupos.contra.push(v);
      else if (voto === "Abstenção") grupos.abst.push(v);
    });

    function grupo(cls, titulo, arr) {
      if (!arr.length) return "";
      var nomes = arr.map(function (v) {
        var on = selVereador && v.slug === selVereador ? " on" : "";
        return '<a class="vot-voto' + on + '" href="/vereadores/' + encodeURIComponent(v.slug) + '/">' + esc(v.nome) + "</a>";
      }).join("");
      return '<div class="vot-grupo ' + cls + '"><span class="vot-gt">' + esc(titulo) +
        " <b>" + arr.length + '</b></span><div class="vot-nomes">' + nomes + "</div></div>";
    }

    var votosHtml = grupo("favor", "A favor", grupos.favor) +
      grupo("contra", "Contra", grupos.contra) +
      grupo("abst", plural(grupos.abst.length, "Abstenção", "Abstenções"), grupos.abst);

    if (!votosHtml) {
      votosHtml = '<p class="vot-sem">Sem votos por nome registrados nesta votação.</p>';
    }

    return '<article class="vot-card">' +
      '<div class="vot-top">' + dataHtml + sessaoHtml + "</div>" +
      '<h2 class="vot-materia">' + materiaHtml + "</h2>" +
      '<div class="vot-chips">' + chips + placar + "</div>" +
      '<div class="vot-votos">' + votosHtml + "</div>" +
      "</article>";
  }

  function filtrosAtivos() {
    return !!(estado.q || estado.resultado || estado.vereador);
  }

  function urlApi(offset) {
    var p = new URLSearchParams();
    p.set("limit", String(POR_PAGINA));
    p.set("offset", String(offset));
    if (estado.q) p.set("q", estado.q);
    if (estado.resultado) p.set("resultado", estado.resultado);
    if (estado.vereador) p.set("vereador", estado.vereador);
    return "/api/votacoes?" + p.toString();
  }

  function syncUrl() {
    if (!window.history || !window.history.replaceState) return;
    var p = new URLSearchParams();
    if (estado.q) p.set("q", estado.q);
    if (estado.resultado) p.set("resultado", estado.resultado);
    if (estado.vereador) p.set("vereador", estado.vereador);
    var qs = p.toString();
    var base = window.location.pathname || "/votacoes/";
    window.history.replaceState(null, "", base + (qs ? "?" + qs : "") + (window.location.hash || ""));
  }

  function status(texto) {
    var el = byId("vot-status");
    if (!el) return;
    el.textContent = texto;
    el.style.display = "";
  }

  function atualizaBotao() {
    var btn = byId("vot-mais");
    if (!btn) return;
    var restam = estado.total - estado.carregadas;
    if (restam > 0) {
      btn.hidden = false;
      btn.style.display = "";
      btn.disabled = false;
      btn.textContent = "Carregar mais votações (" + restam + " " + plural(restam, "restante", "restantes") + ")";
    } else {
      btn.hidden = true;
      btn.style.display = "none";
    }
  }

  function carregar(anexar) {
    if (anexar && estado.carregando) return;
    var meuToken = ++estado.token;
    estado.carregando = true;
    var lista = byId("vot-lista");
    var btn = byId("vot-mais");
    if (!anexar) {
      estado.carregadas = 0;
      estado.total = 0;
      if (lista) lista.innerHTML = "";
      status("Carregando votações…");
      if (btn) { btn.hidden = true; btn.style.display = "none"; }
    } else if (btn) {
      btn.disabled = true;
    }
    var offset = anexar ? estado.carregadas : 0;

    fetch(urlApi(offset))
      .then(function (resp) {
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        return resp.json();
      })
      .then(function (d) {
        if (meuToken !== estado.token) return;
        estado.carregando = false;
        estado.total = num(d.total);
        var itens = Array.isArray(d.itens) ? d.itens : [];
        var html = itens.map(function (it) { return cartao(it, estado.vereador); }).join("");
        var alvo = byId("vot-lista");
        if (!alvo) return;
        if (anexar && alvo.insertAdjacentHTML) alvo.insertAdjacentHTML("beforeend", html);
        else if (anexar) alvo.innerHTML += html;
        else alvo.innerHTML = html;
        estado.carregadas += itens.length;

        if (!estado.carregadas) {
          alvo.innerHTML = '<div class="vazio"><p><b>Nenhuma votação encontrada com esses filtros.</b></p>' +
            '<p>Tente limpar a busca ou escolher outro vereador ou resultado.</p></div>';
          status("Nenhuma votação encontrada com esses filtros.");
        } else {
          status("Mostrando " + estado.carregadas + " de " + estado.total + " " +
            plural(estado.total, "votação", "votações") +
            (filtrosAtivos() ? " com esses filtros." : " registradas no sistema da Câmara."));
        }
        atualizaBotao();
      })
      .catch(function () {
        if (meuToken !== estado.token) return;
        estado.carregando = false;
        if (anexar) {
          status("Não foi possível carregar mais votações agora. Tente de novo em instantes.");
          atualizaBotao();
        } else {
          var alvo = byId("vot-lista");
          if (alvo) alvo.innerHTML = "";
          var btn2 = byId("vot-mais");
          if (btn2) { btn2.hidden = true; btn2.style.display = "none"; }
          status("Não foi possível carregar as votações agora. Recarregue a página em instantes.");
        }
      });
  }

  function preencherSelect(id, itens, primeiro) {
    var sel = byId(id);
    if (!sel) return;
    var html = '<option value="">' + esc(primeiro) + "</option>";
    (itens || []).forEach(function (x) {
      var valor = x && typeof x === "object" ? x.valor : x;
      var rotulo = x && typeof x === "object" ? x.rotulo : x;
      html += '<option value="' + esc(valor) + '">' + esc(rotulo) + "</option>";
    });
    sel.innerHTML = html;
  }

  function lerUrl() {
    if (!window.location || !window.location.search) return;
    var p = new URLSearchParams(window.location.search);
    estado.q = (p.get("q") || "").slice(0, 100);
    estado.resultado = p.get("resultado") || "";
    estado.vereador = p.get("vereador") || "";
    var q = byId("vot-q");
    if (q) q.value = estado.q;
    var r = byId("vot-resultado");
    if (r && estado.resultado) r.value = estado.resultado;
    var v = byId("vot-vereador");
    if (v && estado.vereador) v.value = estado.vereador;
  }

  function aplicarCampos() {
    var q = byId("vot-q");
    var r = byId("vot-resultado");
    var v = byId("vot-vereador");
    estado.q = q ? String(q.value || "").trim().slice(0, 100) : "";
    estado.resultado = r ? String(r.value || "") : "";
    estado.vereador = v ? String(v.value || "") : "";
  }

  function iniciar() {
    lerUrl();

    var form = byId("vot-filtros");
    if (form) {
      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        if (temporizador) { clearTimeout(temporizador); temporizador = null; }
        aplicarCampos();
        syncUrl();
        carregar(false);
      });
    }

    var q = byId("vot-q");
    if (q) {
      q.addEventListener("input", function () {
        if (temporizador) clearTimeout(temporizador);
        temporizador = setTimeout(function () {
          temporizador = null;
          aplicarCampos();
          syncUrl();
          carregar(false);
        }, 350);
      });
    }

    ["vot-resultado", "vot-vereador"].forEach(function (id) {
      var el = byId(id);
      if (!el) return;
      el.addEventListener("change", function () {
        aplicarCampos();
        syncUrl();
        carregar(false);
      });
    });

    var limpar = byId("vot-limpar");
    if (limpar) {
      limpar.addEventListener("click", function () {
        estado.q = "";
        estado.resultado = "";
        estado.vereador = "";
        var qe = byId("vot-q"); if (qe) qe.value = "";
        var re = byId("vot-resultado"); if (re) re.value = "";
        var ve = byId("vot-vereador"); if (ve) ve.value = "";
        syncUrl();
        carregar(false);
      });
    }

    var mais = byId("vot-mais");
    if (mais) {
      mais.addEventListener("click", function () { carregar(true); });
    }

    // As opções dos filtros vêm da API; se falharem, a lista principal ainda carrega.
    fetch("/api/votacoes/opcoes")
      .then(function (resp) {
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        return resp.json();
      })
      .then(function (d) {
        preencherSelect("vot-resultado", d.resultados || [], "Todos os resultados");
        preencherSelect("vot-vereador", d.vereadores || [], "Todos os vereadores");
        var r = byId("vot-resultado");
        if (r && estado.resultado) r.value = estado.resultado;
        var v = byId("vot-vereador");
        if (v && estado.vereador) v.value = estado.vereador;
      })
      .catch(function () { /* filtros ficam só com "Todos" */ })
      .then(function () { carregar(false); });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
