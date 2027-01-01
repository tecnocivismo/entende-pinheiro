(function () {
  var form = document.getElementById("relato-form");
  if (!form) return;
  var status = document.getElementById("relato-status");
  var el = form.elements;

  function setStatus(msg, ok) {
    if (!status) return;
    status.textContent = msg;
    status.className = "nstatus " + (ok ? "ok" : "error");
  }

  function comprimir(file) {
    return new Promise(function (resolve, reject) {
      if (!file) return resolve("");
      if (!/^image\//.test(file.type)) return reject(new Error("Escolha um arquivo de imagem."));
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var max = 1280;
        var w = img.width;
        var h = img.height;
        if (w > max || h > max) {
          var escala = Math.min(max / w, max / h);
          w = Math.round(w * escala);
          h = Math.round(h * escala);
        }
        var canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("Não consegui abrir a foto."));
      };
      img.src = url;
    });
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var btn = form.querySelector("button[type=submit]");
    var dados = {
      tipo: el["tipo"].value,
      bairro: el["bairro"].value,
      descricao: el["descricao"].value,
      nome: el["nome"].value,
      website: el["website"].value
    };
    if (!dados.tipo || dados.bairro.trim().length < 2 || dados.descricao.trim().length < 10) {
      setStatus("Preencha o tipo, o bairro e descreva o problema.", false);
      return;
    }
    if (btn) btn.disabled = true;
    setStatus("Enviando...", true);
    var arquivo = el["foto"] && el["foto"].files && el["foto"].files[0];
    comprimir(arquivo)
      .then(function (dataUrl) {
        if (dataUrl) dados.foto = dataUrl;
        return fetch("/api/relato", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(dados)
        });
      })
      .then(function (res) {
        return res
          .json()
          .catch(function () {
            return { ok: false, error: "Não foi possível enviar agora." };
          })
          .then(function (j) {
            return { ok: res.ok && j.ok, j: j };
          });
      })
      .then(function (r) {
        if (r.ok) {
          form.reset();
          setStatus(r.j.mensagem || "Relato recebido. Ele será revisado antes de aparecer na lista.", true);
        } else {
          setStatus((r.j && r.j.error) || "Não foi possível enviar agora. Tente de novo daqui a pouco.", false);
        }
      })
      .catch(function (err) {
        setStatus((err && err.message) || "Não foi possível enviar agora. Tente de novo daqui a pouco.", false);
      })
      .then(function () {
        if (btn) btn.disabled = false;
      });
  });
})();
