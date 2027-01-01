(function () {
  var input = document.getElementById("busca-q");
  var status = document.getElementById("busca-status");
  var box = document.getElementById("busca-resultados");
  if (!input || !box) return;

  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    return e;
  }

  function limpar() {
    while (box.firstChild) box.removeChild(box.firstChild);
  }

  function render(data) {
    limpar();
    var itens = (data && data.itens) || [];
    if (!itens.length) {
      status.textContent = "Nenhum resultado encontrado para “" + (data.q || "") + "”.";
      return;
    }
    status.textContent = itens.length + " resultado(s) para “" + data.q + "”.";
    var grupoAtual = "";
    var lista = null;
    itens.forEach(function (item) {
      if (item.grupo !== grupoAtual) {
        grupoAtual = item.grupo;
        box.appendChild(el("h2", "busca-grupo", grupoAtual));
        lista = el("div", "plist busca-lista");
        lista.style.setProperty("--cols", "minmax(0,1fr)");
        box.appendChild(lista);
      }
      var a = el("a", "busca-item");
      a.href = item.url;
      a.appendChild(el("strong", "busca-titulo", item.titulo));
      if (item.sub) a.appendChild(el("span", "busca-sub", item.sub));
      if (item.trecho) a.appendChild(el("span", "busca-trecho", item.trecho));
      var linha = el("div", "plist-row");
      linha.appendChild(a);
      lista.appendChild(linha);
    });
  }

  function buscar(q) {
    if (!q || q.trim().length < 2) {
      status.textContent = "Digite pelo menos duas letras.";
      limpar();
      return;
    }
    status.textContent = "Buscando…";
    fetch("/api/busca?q=" + encodeURIComponent(q))
      .then(function (r) { return r.json(); })
      .then(render)
      .catch(function () {
        status.textContent = "Não foi possível buscar agora. Tente de novo.";
      });
  }

  var params = new URLSearchParams(window.location.search);
  var q = params.get("q") || "";
  if (q) {
    input.value = q;
    buscar(q);
  } else {
    status.textContent = "Digite pelo menos duas letras.";
  }
})();
