(function () {
  var input = document.getElementById("con-q");
  var sel = document.getElementById("con-secao");
  var status = document.getElementById("con-status");
  var box = document.getElementById("con-resultados");
  if (!input || !box || !status) return;

  var secoes = Array.prototype.slice.call(box.querySelectorAll("[data-secao]"));
  var total = 0;
  secoes.forEach(function (s) { total += s.querySelectorAll("li").length; });

  function norm(v) {
    return String(v || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  function aplicar() {
    var q = norm(input.value.trim());
    var sec = sel ? sel.value : "";
    var visiveis = 0;
    var secsVisiveis = 0;
    secoes.forEach(function (s) {
      var nome = s.getAttribute("data-secao");
      var secOk = !sec || sec === nome;
      var itens = Array.prototype.slice.call(s.querySelectorAll("li"));
      var n = 0;
      itens.forEach(function (li) {
        var ok = secOk && (!q || norm(li.textContent).indexOf(q) >= 0);
        li.style.display = ok ? "" : "none";
        if (ok) n++;
      });
      s.style.display = n ? "" : "none";
      visiveis += n;
      if (n) secsVisiveis++;
    });
    if (!visiveis) {
      status.textContent = "Nenhum link encontrado com esse filtro.";
      return;
    }
    status.textContent =
      "Mostrando " + visiveis + " de " + total + " links" +
      (secsVisiveis === secoes.length ? "." : " em " + secsVisiveis + " seção(ões).");
  }

  input.addEventListener("input", aplicar);
  if (sel) sel.addEventListener("change", aplicar);
  aplicar();
})();
