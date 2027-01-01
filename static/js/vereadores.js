// Filtros da página /vereadores/: busca pelo nome, legislatura, partido e situação.
// Os cartões e os grupos já vêm prontos do Hugo (data/vereadores.json no build);
// aqui só se esconde ou se mostra o que está na página, sem inventar número.
(function () {
  "use strict";

  var estado = { q: "", legislatura: "", partido: "", situacao: "" };
  var temporizador = null;

  function byId(id) { return document.getElementById(id); }

  function normaliza(v) {
    var s = String(v == null ? "" : v);
    if (s.normalize) {
      s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }
    return s.toLowerCase().trim();
  }

  function cartoes() {
    var lista = byId("ver-lista");
    if (!lista) return [];
    return Array.prototype.slice.call(lista.querySelectorAll("a.vcard"));
  }

  function passa(c, filtros) {
    var d = c.dataset || {};
    if (filtros.q && normaliza(d.nome).indexOf(filtros.q) === -1) return false;
    if (filtros.partido && (d.partido || "") !== filtros.partido) return false;
    if (filtros.situacao && (d.situacao || "") !== filtros.situacao) return false;
    if (filtros.legislatura === "39" && d.leg39 !== "1") return false;
    if (filtros.legislatura === "38" && d.leg38 !== "1") return false;
    if (filtros.legislatura === "so38" && d.so38 !== "1") return false;
    return true;
  }

  function aplicar() {
    var lista = byId("ver-lista");
    if (!lista) return;
    var filtros = {
      q: normaliza(estado.q),
      legislatura: estado.legislatura,
      partido: estado.partido,
      situacao: estado.situacao
    };
    var temFiltro = !!(filtros.q || filtros.legislatura || filtros.partido || filtros.situacao);
    var total = 0;
    var visiveis = 0;

    cartoes().forEach(function (c) {
      total += 1;
      var ok = passa(c, filtros);
      c.hidden = !ok;
      if (ok) visiveis += 1;
    });

    var grupos = lista.querySelectorAll(".vgroup");
    Array.prototype.forEach.call(grupos, function (g) {
      var abertos = 0;
      Array.prototype.forEach.call(g.querySelectorAll("a.vcard"), function (c) {
        if (!c.hidden) abertos += 1;
      });
      g.hidden = abertos === 0;
      var cnt = g.querySelector("[data-cnt]");
      if (cnt) cnt.textContent = String(abertos);
    });

    var vazio = byId("ver-vazio");
    if (vazio) vazio.hidden = visiveis !== 0;

    var status = byId("ver-status");
    if (status) {
      if (!total) {
        status.textContent = "Nenhum perfil carregado nesta página.";
      } else if (!visiveis) {
        status.textContent = "Nenhum perfil encontrado com esses filtros (de " + total + ").";
      } else if (!temFiltro) {
        status.textContent = "Mostrando os " + total + " perfis, agrupados por situação.";
      } else {
        status.textContent = "Mostrando " + visiveis + " de " + total + " perfis com esses filtros.";
      }
    }
  }

  function syncUrl() {
    if (!window.history || !window.history.replaceState) return;
    var p = new URLSearchParams();
    if (estado.q) p.set("q", estado.q);
    if (estado.legislatura) p.set("legislatura", estado.legislatura);
    if (estado.partido) p.set("partido", estado.partido);
    if (estado.situacao) p.set("situacao", estado.situacao);
    var qs = p.toString();
    var base = window.location.pathname || "/vereadores/";
    window.history.replaceState(null, "", base + (qs ? "?" + qs : "") + (window.location.hash || ""));
  }

  function lerCampos() {
    var q = byId("ver-q");
    var l = byId("ver-legislatura");
    var p = byId("ver-partido");
    var s = byId("ver-situacao");
    estado.q = q ? String(q.value || "").trim().slice(0, 80) : "";
    estado.legislatura = l ? String(l.value || "") : "";
    estado.partido = p ? String(p.value || "") : "";
    estado.situacao = s ? String(s.value || "") : "";
  }

  function lerUrl() {
    if (!window.location || !window.location.search) return;
    var p = new URLSearchParams(window.location.search);
    estado.q = (p.get("q") || "").slice(0, 80);
    estado.legislatura = p.get("legislatura") || "";
    estado.partido = p.get("partido") || "";
    estado.situacao = p.get("situacao") || "";
    var q = byId("ver-q"); if (q) q.value = estado.q;
    var l = byId("ver-legislatura"); if (l && estado.legislatura) l.value = estado.legislatura;
    var pa = byId("ver-partido"); if (pa && estado.partido) pa.value = estado.partido;
    var s = byId("ver-situacao"); if (s && estado.situacao) s.value = estado.situacao;
  }

  function aplicarCampos() {
    lerCampos();
    syncUrl();
    aplicar();
  }

  function iniciar() {
    lerUrl();

    var form = byId("ver-filtros");
    if (form) {
      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        if (temporizador) { clearTimeout(temporizador); temporizador = null; }
        aplicarCampos();
      });
    }

    var q = byId("ver-q");
    if (q) {
      q.addEventListener("input", function () {
        if (temporizador) clearTimeout(temporizador);
        temporizador = setTimeout(function () {
          temporizador = null;
          aplicarCampos();
        }, 200);
      });
    }

    ["ver-legislatura", "ver-partido", "ver-situacao"].forEach(function (id) {
      var el = byId(id);
      if (!el) return;
      el.addEventListener("change", aplicarCampos);
    });

    var limpar = byId("ver-limpar");
    if (limpar) {
      limpar.addEventListener("click", function () {
        estado.q = ""; estado.legislatura = ""; estado.partido = ""; estado.situacao = "";
        ["ver-q", "ver-legislatura", "ver-partido", "ver-situacao"].forEach(function (id) {
          var el = byId(id);
          if (el) el.value = "";
        });
        syncUrl();
        aplicar();
        var qe = byId("ver-q");
        if (qe && qe.focus) qe.focus();
      });
    }

    aplicar();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
