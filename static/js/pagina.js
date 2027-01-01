(function () {
  var btn = document.querySelector(".totop");
  if (btn) {
    var atualiza = function () {
      if (window.scrollY > 600) btn.classList.add("on");
      else btn.classList.remove("on");
    };
    window.addEventListener("scroll", atualiza, { passive: true });
    atualiza();
    btn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  var blocos = document.querySelectorAll(".ato-bloco");
  if (blocos.length) {
    blocos.forEach(function (bloco) {
      var p = bloco.querySelector(".txt");
      if (!p) return;
      var tmp = document.createElement("div");
      tmp.innerHTML = p.innerHTML.replace(/<br\s*\/?>/gi, "\n");
      var texto = (tmp.textContent || "").replace(/\n{3,}/g, "\n\n").trim();
      if (texto.length <= 320) return;
      var corte = texto.indexOf(" ", 240);
      if (corte < 0) corte = 240;
      var inicio = texto.slice(0, corte).replace(/[ ,;:.]+$/, "");
      var resto = texto.slice(corte).trim();
      p.textContent = "";
      var curto = document.createElement("span");
      curto.className = "txt-curto";
      curto.textContent = inicio + "… ";
      p.appendChild(curto);
      var det = document.createElement("details");
      det.className = "ato-mais";
      var sum = document.createElement("summary");
      sum.textContent = "Ler o texto inteiro";
      det.appendChild(sum);
      var corpo = document.createElement("div");
      corpo.className = "txt-resto";
      corpo.textContent = resto;
      det.appendChild(corpo);
      p.appendChild(det);
    });

    if (blocos.length >= 4) {
      var nav = document.createElement("nav");
      nav.className = "diario-toc";
      nav.setAttribute("aria-label", "Atos desta edição");
      blocos.forEach(function (b) {
        if (!b.id) return;
        var h = b.querySelector("h3");
        if (!h) return;
        var a = document.createElement("a");
        a.href = "#" + b.id;
        var t = (h.textContent || "").trim();
        if (t.length > 56) t = t.slice(0, 55).replace(/\s+\S*$/, "") + "…";
        a.textContent = t;
        nav.appendChild(a);
      });
      if (nav.children.length) {
        var primeiro = blocos[0];
        primeiro.parentNode.insertBefore(nav, primeiro);
      }
    }
  }

  var secoes = document.querySelectorAll(".prose h2.blk");
  if (secoes.length >= 3 && document.querySelector(".sess-hero")) {
    var nav2 = document.createElement("nav");
    nav2.className = "diario-toc toc-sessao";
    nav2.setAttribute("aria-label", "Nesta sessão");
    secoes.forEach(function (h, i) {
      if (!h.id) h.id = "bloco-" + (i + 1);
      var a = document.createElement("a");
      a.href = "#" + h.id;
      a.textContent = (h.textContent || "").trim().replace(/\s*\d+$/, "");
      nav2.appendChild(a);
    });
    var prose = secoes[0].parentNode;
    prose.insertBefore(nav2, prose.firstChild);
  }
})();
