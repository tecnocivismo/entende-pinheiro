(function () {
  var ICONES_ATO = {
    ato: '<path d="M6 4h9l3 3v13H6z"/><path d="M15 4v3h3"/><path d="M9 12h6M9 15h4"/>',
    decreto: '<path d="M6 4h9l3 3v13H6z"/><path d="M15 4v3h3"/><path d="M9 11h6M9 14h6"/><circle cx="11" cy="17" r="1.2"/>',
    "decreto-legislativo": '<path d="M6 4h9l3 3v13H6z"/><path d="M15 4v3h3"/><path d="M9 11h6M9 14h6M9 17h4"/>',
    portaria: '<path d="M6 4h9l3 3v13H6z"/><path d="M15 4v3h3"/><path d="M9 12h5M9 15h3"/><path d="M15 19l4-4 1.5 1.5-4 4-2 .5.5-2Z"/>',
    lei: '<path d="M4 5c2.5-.8 5.5-.8 8 0v13c-2.5-.8-5.5-.8-8 0V5ZM20 5c-2.5-.8-5.5-.8-8 0v13c2.5-.8 5.5-.8 8 0V5Z"/>',
    resolucao: '<path d="M6 4h9l3 3v13H6z"/><path d="M15 4v3h3"/><circle cx="12" cy="13" r="3.2"/><path d="M10.5 13l1.2 1.2 2-2.2"/>',
    edital: '<path d="M4 10v4l3 .6V9.4L4 10Z"/><path d="M7 9.4 17 5v14L7 14.6"/><path d="M18 9c1.2.7 2 1.8 2 3s-.8 2.3-2 3"/>',
    aviso: '<path d="M6 17h12l-1.5-2V10a4.5 4.5 0 0 0-9 0v5L6 17Z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    extrato: '<path d="M5 6h14M5 10h14M5 14h10M5 18h7"/>',
    contrato: '<path d="M6 3h9l3 3v15H6z"/><path d="M15 3v3h3"/><path d="M9 14c1.5-1.5 3-1.5 4.5 0s3 1.5 4.5 0"/>',
    homologacao: '<path d="M6 3h9l3 3v15H6z"/><path d="M15 3v3h3"/><circle cx="12" cy="14" r="3.2"/><path d="M10.4 14l1.2 1.2 2.2-2.4"/>',
    sancao: '<path d="M6 3h9l3 3v15H6z"/><path d="M15 3v3h3"/><path d="M9 14h6M9 17h4"/><path d="M16 19l3.5-3.5 1.5 1.5-3.5 3.5-2 .5.5-2Z"/>',
    posse: '<circle cx="12" cy="8" r="3"/><path d="M6 20c.8-3.5 2.8-5 6-5s5.2 1.5 6 5"/>',
    aditivo: '<path d="M6 3h9l3 3v15H6z"/><path d="M15 3v3h3"/><path d="M12 11v6M9 14h6"/>',
    termo: '<path d="M6 3h9l3 3v15H6z"/><path d="M15 3v3h3"/><path d="M9 12h6M9 15h6M9 18h4"/>',
    errata: '<path d="M5 19l1-4L16 5l3 3L9 18l-4 1Z"/><path d="M14 7l3 3"/>',
    oficio: '<rect x="4" y="6" width="16" height="12" rx="1"/><path d="M4 7l8 6 8-6"/>',
    despacho: '<path d="M4 12l16-7-5 14-3-5-8-2Z"/><path d="M12 14l8-9"/>',
    resultado: '<circle cx="12" cy="12" r="8"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>',
    notificacao: '<path d="M6 17h12l-1.5-2V10a4.5 4.5 0 0 0-9 0v5L6 17Z"/><path d="M10 20a2 2 0 0 0 4 0"/><circle cx="17" cy="6" r="1.8"/>',
    convocacao: '<rect x="4" y="6" width="16" height="14" rx="1"/><path d="M4 10h16M8 4v4M16 4v4"/>',
    decisao: '<path d="M12 4v4M7 8h10l2 4H5l2-4ZM8 12v3M16 12v3M5 15h14v3H5z"/>',
    regulamento: '<path d="M5 5h13v14H5z"/><path d="M8 8h7M8 11h7M8 14h5"/><path d="M18 7v14H7"/>',
    licenca: '<circle cx="12" cy="11" r="6"/><path d="M9 11l2 2 4-4M9 19l3-2 3 2"/>'
  };
  var ATO_TIPOS = [
    ["DECRETO LEGISLATIVO", "decreto-legislativo"], ["DECRETO", "decreto"], ["PORTARIA", "portaria"], ["LEI", "lei"],
    ["RESOLUÇÃO", "resolucao"], ["EDITAL", "edital"], ["AVISO", "aviso"], ["EXTRATO", "extrato"], ["CONTRATO", "contrato"],
    ["TERMO DE HOMOLOGAÇÃO", "homologacao"], ["TERMO DE SANÇÃO", "sancao"], ["TERMO DE POSSE", "posse"], ["TERMO DE ADITIVO", "aditivo"],
    ["TERMO", "termo"], ["ERRATA", "errata"], ["OFÍCIO", "oficio"], ["DESPACHO", "despacho"], ["RESULTADO", "resultado"],
    ["NOTIFICAÇÃO", "notificacao"], ["CONVOCAÇÃO", "convocacao"], ["DECISÃO ADMINISTRATIVA", "decisao"], ["REGULAMENTO", "regulamento"],
    ["LICENÇA DE OPERAÇÃO", "licenca"]
  ];
  function svgAto(inner) {
    return '<svg class="ic-ato" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>';
  }
  document.querySelectorAll(".ato-bloco .tag").forEach(function (tag) {
    if (tag.querySelector(".ic-ato")) return;
    var txt = (tag.textContent || "").trim().toUpperCase();
    var chave = "ato";
    for (var i = 0; i < ATO_TIPOS.length; i++) {
      var t = ATO_TIPOS[i][0];
      if (txt === t || txt.indexOf(t + " ") === 0) { chave = ATO_TIPOS[i][1]; break; }
    }
    tag.insertAdjacentHTML("afterbegin", svgAto(ICONES_ATO[chave] || ICONES_ATO.ato));
  });
})();
