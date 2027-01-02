// MCP público do Entende Pinheiro — mcp.tecnocivismo.com.br
// Somente leitura no D1 pinheiro-dados, ferramentas curadas, sem SQL livre.
// Contrato: docs/mcp/tools.json (v1).

const SITE = "https://pinheiro.tecnocivismo.com.br";
const SERVER_NAME = "entende-pinheiro";
const SERVER_VERSION = "1.1.0";
const AVISO = "Site independente, sem vínculo com a Câmara Municipal nem com a Prefeitura; não é órgão oficial.";
const R2_DOCS = "https://pub-3eda2201bb394590866d3cf4542e982c.r2.dev/documentos/";
const MAX_TEXTO = 50000;
const PROTOCOLS = ["2025-06-18", "2025-03-26", "2024-11-05"];

class BadInput extends Error {}

/* ---------- utilidades ---------- */

function slugify(v) {
  return String(v || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function likeParam(q) {
  return "%" + String(q).replace(/[\\%_]/g, "\\$&") + "%";
}

function argStr(args, name, opts) {
  opts = opts || {};
  let v = args[name];
  if (v === undefined || v === null || v === "") {
    if (opts.required) throw new BadInput("parâmetro obrigatório: " + name);
    return undefined;
  }
  if (typeof v !== "string") throw new BadInput("parâmetro " + name + " deve ser texto");
  v = v.trim();
  if (!v) {
    if (opts.required) throw new BadInput("parâmetro obrigatório: " + name);
    return undefined;
  }
  const max = opts.max || 120;
  if (v.length > max) throw new BadInput("parâmetro " + name + " excede " + max + " caracteres");
  return v;
}

function argInt(args, name, opts) {
  opts = opts || {};
  let v = args[name];
  if (v === undefined || v === null || v === "") {
    if (opts.required) throw new BadInput("parâmetro obrigatório: " + name);
    return opts.def;
  }
  if (typeof v === "string" && /^-?\d+$/.test(v.trim())) v = Number(v.trim());
  if (typeof v !== "number" || !Number.isInteger(v)) throw new BadInput("parâmetro " + name + " deve ser inteiro");
  const min = opts.min === undefined ? 0 : opts.min;
  const max = opts.max === undefined ? 1000000 : opts.max;
  if (v < min || v > max) throw new BadInput("parâmetro " + name + " deve ficar entre " + min + " e " + max);
  return v;
}

function argEnum(args, name, values, opts) {
  opts = opts || {};
  const v = argStr(args, name, { max: 60, required: opts.required });
  if (v === undefined) return undefined;
  const low = v.toLowerCase();
  if (values.indexOf(low) === -1) throw new BadInput("parâmetro " + name + " deve ser um de: " + values.join(", "));
  return low;
}

async function all(env, sql, params) {
  const stmt = env.DB.prepare(sql);
  const bound = params && params.length ? stmt.bind(...params) : stmt;
  const res = await bound.all();
  return (res && res.results) || [];
}

async function first(env, sql, params) {
  const stmt = env.DB.prepare(sql);
  const bound = params && params.length ? stmt.bind(...params) : stmt;
  return await bound.first();
}

function truncar(texto, max) {
  if (texto === null || texto === undefined) return { texto: null, truncado: false };
  const s = String(texto);
  if (s.length <= max) return { texto: s, truncado: false };
  return { texto: s.slice(0, max), truncado: true };
}

function linkNorma(id) { return SITE + "/normas/" + String(id).toLowerCase() + "/"; }
function linkSessao(s) { return SITE + "/sessoes/" + s.data + "-" + slugify(s.tipo) + "-" + String(s.numero).padStart(3, "0") + "/"; }
function linkProposicao(ident) { return SITE + "/proposicoes/" + slugify(ident || "") + "/"; }
function linkVereador(slug) { return slug ? SITE + "/vereadores/" + slug + "/" : SITE + "/vereadores/"; }

/* ---------- ferramentas ---------- */

async function buscarNormas(env, args) {
  const q = argStr(args, "q", { max: 120 });
  const tipo = argStr(args, "tipo", { max: 40 });
  const ano = argInt(args, "ano", { min: 1800, max: 2100 });
  const situacao = argStr(args, "situacao", { max: 40 });
  const limite = argInt(args, "limite", { min: 1, max: 50, def: 20 });
  const where = [];
  const p = [];
  if (q) {
    const like = likeParam(q);
    where.push("(ementa LIKE ? ESCAPE '\\' OR id LIKE ? ESCAPE '\\' OR numero LIKE ? ESCAPE '\\')");
    p.push(like, like, like);
  }
  if (tipo) { where.push("tipo = ?"); p.push(tipo); }
  if (ano !== undefined) { where.push("substr(data, 1, 4) = ?"); p.push(String(ano)); }
  if (situacao) { where.push("situacao = ?"); p.push(situacao); }
  const sql = "SELECT id, tipo, numero, data, ementa, situacao, texto_disponivel, arquivo_pdf FROM normas" +
    (where.length ? " WHERE " + where.join(" AND ") : "") +
    " ORDER BY (data IS NULL), data DESC, id LIMIT ?";
  p.push(limite);
  const rows = await all(env, sql, p);
  const itens = rows.map(function (r) {
    return Object.assign({}, r, {
      link: linkNorma(r.id),
      pdf_url: r.arquivo_pdf ? R2_DOCS + r.arquivo_pdf : null
    });
  });
  return { total_retornado: itens.length, itens: itens };
}

async function lerNorma(env, args) {
  const id = argStr(args, "id", { required: true, max: 80 });
  const r = await first(env, "SELECT * FROM normas WHERE id = ? COLLATE NOCASE", [id]);
  if (!r) throw new BadInput("norma não encontrada: " + id);
  const rel = await all(env, "SELECT tipo, destino, destino_no_banco, observacao FROM relacoes WHERE origem = ? LIMIT 40", [r.id]);
  const alter = await all(env, "SELECT rotulo, paragrafo, emenda, data_texto, substr(trecho, 1, 300) AS trecho FROM alteracoes WHERE norma_id = ? LIMIT 40", [r.id]);
  const t = truncar(r.texto_integral, MAX_TEXTO);
  return {
    norma: {
      id: r.id, tipo: r.tipo, numero: r.numero, data: r.data, ementa: r.ementa,
      situacao: r.situacao, observacao: r.observacao, texto_disponivel: r.texto_disponivel,
      link: linkNorma(r.id), pdf_url: r.arquivo_pdf ? R2_DOCS + r.arquivo_pdf : null
    },
    relacoes: rel,
    alteracoes: alter,
    texto_integral: t.texto,
    texto_truncado: t.truncado,
    texto_tamanho_total: r.texto_integral ? String(r.texto_integral).length : 0
  };
}

async function listarSessoes(env, args) {
  const ano = argInt(args, "ano", { min: 1800, max: 2100 });
  const tipo = argStr(args, "tipo", { max: 40 });
  const limite = argInt(args, "limite", { min: 1, max: 50, def: 20 });
  const where = [];
  const p = [];
  if (ano !== undefined) { where.push("substr(data, 1, 4) = ?"); p.push(String(ano)); }
  if (tipo) { where.push("tipo LIKE ? ESCAPE '\\'"); p.push(likeParam(tipo)); }
  const sql = "SELECT id, legislatura, sessao_legislativa, numero, tipo, data, hora_inicio, hora_fim, local FROM sessao" +
    (where.length ? " WHERE " + where.join(" AND ") : "") +
    " ORDER BY data DESC, id DESC LIMIT ?";
  p.push(limite);
  const rows = await all(env, sql, p);
  const itens = rows.map(function (r) { return Object.assign({}, r, { link: linkSessao(r) }); });
  return { total_retornado: itens.length, itens: itens };
}

async function lerSessao(env, args) {
  const id = argInt(args, "id", { required: true, min: 1, max: 1000000 });
  const s = await first(env, "SELECT * FROM sessao WHERE id = ?", [id]);
  if (!s) throw new BadInput("sessão não encontrada: " + id);
  const mesa = await all(env,
    "SELECT cm.cargo, v.id AS vereador_id, v.nome, (SELECT vp.site_slug FROM vereador_partido vp WHERE vp.vereador_id = v.id AND vp.site_slug IS NOT NULL LIMIT 1) AS slug " +
    "FROM cargo_mesa cm JOIN vereador v ON v.id = cm.vereador_id WHERE cm.sessao_id = ? " +
    "ORDER BY CASE cm.cargo WHEN 'Presidente' THEN 1 WHEN 'Vice-Presidente' THEN 2 WHEN '1º Secretário' THEN 3 ELSE 4 END", [id]);
  const presentes = await all(env,
    "SELECT v.id AS vereador_id, v.nome, (SELECT vp.site_slug FROM vereador_partido vp WHERE vp.vereador_id = v.id AND vp.site_slug IS NOT NULL LIMIT 1) AS slug, " +
    "(SELECT vp.partido_final FROM vereador_partido vp WHERE vp.vereador_id = v.id AND vp.partido_final IS NOT NULL LIMIT 1) AS partido " +
    "FROM presenca p JOIN vereador v ON v.id = p.vereador_id WHERE p.sessao_id = ? ORDER BY v.nome", [id]);
  const pauta = await all(env,
    "SELECT po.secao, m.id AS materia_id, m.tipo, m.subtipo, m.numero, m.ano, m.origem, m.ementa, mp.proposicao_id, pr.identificacao " +
    "FROM pauta_ocorrencia po JOIN materia m ON m.id = po.materia_id " +
    "LEFT JOIN materia_proposicao mp ON mp.materia_id = m.id " +
    "LEFT JOIN proposicoes pr ON pr.id = mp.proposicao_id " +
    "WHERE po.sessao_id = ? ORDER BY CASE po.secao WHEN 'Indicações' THEN 1 ELSE 2 END, m.id", [id]);
  const votacoes = await all(env,
    "SELECT va.id, va.materia_id, m.tipo, m.numero, m.ano, m.ementa, va.fase, va.votos_favor, va.votos_contra, va.abstencoes, va.resultado, va.observacao " +
    "FROM votacao va JOIN materia m ON m.id = va.materia_id WHERE va.sessao_id = ? ORDER BY va.id", [id]);
  const votos = await all(env,
    "SELECT vt.votacao_id, vt.voto, v.id AS vereador_id, v.nome, " +
    "(SELECT vp.partido_final FROM vereador_partido vp WHERE vp.vereador_id = v.id AND vp.partido_final IS NOT NULL LIMIT 1) AS partido " +
    "FROM voto vt JOIN vereador v ON v.id = vt.vereador_id JOIN votacao va ON va.id = vt.votacao_id " +
    "WHERE va.sessao_id = ? ORDER BY vt.votacao_id, v.nome", [id]);
  const video = await first(env, "SELECT youtube_id, url, titulo, publicado_em, duracao_seg FROM sessao_video WHERE sessao_id = ? LIMIT 1", [id]);
  const byV = {};
  for (const vv of votos) {
    if (!byV[vv.votacao_id]) byV[vv.votacao_id] = { a_favor: [], contra: [], abstencao: [] };
    const bucket = vv.voto === "A Favor" ? "a_favor" : (vv.voto === "Contra" ? "contra" : "abstencao");
    byV[vv.votacao_id][bucket].push({ vereador_id: vv.vereador_id, nome: vv.nome, partido: vv.partido });
  }
  for (const va of votacoes) {
    const b = byV[va.id] || { a_favor: [], contra: [], abstencao: [] };
    va.votos = b;
  }
  return {
    sessao: Object.assign({}, s, { link: linkSessao(s) }),
    mesa: mesa,
    presentes: presentes,
    total_presentes: presentes.length,
    pauta: pauta,
    votacoes: votacoes,
    video: video || null
  };
}

async function listarProposicoes(env, args) {
  const tipo = argStr(args, "tipo", { max: 50 });
  const ano = argInt(args, "ano", { min: 1800, max: 2100 });
  const tema = argStr(args, "tema", { max: 80 });
  const autor = argStr(args, "autor", { max: 80 });
  const limite = argInt(args, "limite", { min: 1, max: 50, def: 20 });
  const where = [];
  const p = [];
  if (tipo) { where.push("p.tipo = ?"); p.push(tipo); }
  if (ano !== undefined) { where.push("p.ano = ?"); p.push(String(ano)); }
  if (tema) { where.push("p.tema LIKE ? ESCAPE '\\'"); p.push(likeParam(tema)); }
  if (autor) {
    where.push("EXISTS (SELECT 1 FROM proposicao_autor pa JOIN autores a ON a.id = pa.autor_id WHERE pa.proposicao_id = p.id AND a.nome LIKE ? ESCAPE '\\')");
    p.push(likeParam(autor));
  }
  const sql = "SELECT p.id, p.tipo, p.identificacao, p.numero, p.ano, p.situacao, p.subtipo, p.tema, p.ementa, " +
    "(SELECT group_concat(a.nome, ', ') FROM proposicao_autor pa JOIN autores a ON a.id = pa.autor_id WHERE pa.proposicao_id = p.id) AS autores " +
    "FROM proposicoes p" + (where.length ? " WHERE " + where.join(" AND ") : "") +
    " ORDER BY CAST(p.ano AS INTEGER) DESC, p.id DESC LIMIT ?";
  p.push(limite);
  const rows = await all(env, sql, p);
  const itens = rows.map(function (r) { return Object.assign({}, r, { link: linkProposicao(r.identificacao) }); });
  return { total_retornado: itens.length, itens: itens };
}

async function lerProposicao(env, args) {
  const id = argInt(args, "id", { required: true, min: 1, max: 10000000 });
  const r = await first(env, "SELECT * FROM proposicoes WHERE id = ?", [id]);
  if (!r) throw new BadInput("proposição não encontrada: " + id);
  const autores = await all(env,
    "SELECT a.id, a.nome FROM proposicao_autor pa JOIN autores a ON a.id = pa.autor_id WHERE pa.proposicao_id = ? ORDER BY a.nome", [id]);
  const txt = await first(env, "SELECT texto, origem FROM proposicao_textos WHERE proposicao_id = ?", [id]);
  const t = truncar(txt ? txt.texto : null, MAX_TEXTO);
  const materias = await all(env,
    "SELECT m.id, m.tipo, m.subtipo, m.numero, m.ano, m.origem, m.ementa FROM materia_proposicao mp JOIN materia m ON m.id = mp.materia_id WHERE mp.proposicao_id = ? LIMIT 5", [id]);
  const votacoes = await all(env,
    "SELECT va.id, va.fase, va.resultado, va.votos_favor, va.votos_contra, va.abstencoes, s.id AS sessao_id, s.data, s.numero AS sessao_numero, s.tipo AS sessao_tipo " +
    "FROM votacao va JOIN sessao s ON s.id = va.sessao_id " +
    "WHERE va.materia_id IN (SELECT materia_id FROM materia_proposicao WHERE proposicao_id = ?) ORDER BY s.data DESC LIMIT 10", [id]);
  return {
    proposicao: Object.assign({}, r, { link: linkProposicao(r.identificacao) }),
    autores: autores,
    materias: materias,
    votacoes: votacoes,
    texto: t.texto,
    texto_origem: txt ? txt.origem : null,
    texto_truncado: t.truncado,
    texto_tamanho_total: txt ? String(txt.texto).length : 0,
    pdf_url: r.arquivo_pdf ? R2_DOCS + r.arquivo_pdf : null
  };
}

async function listarVotacoes(env, args) {
  const sessaoId = argInt(args, "sessao_id", { min: 1, max: 1000000 });
  const ano = argInt(args, "ano", { min: 1800, max: 2100 });
  const limite = argInt(args, "limite", { min: 1, max: 50, def: 20 });
  const where = [];
  const p = [];
  if (sessaoId !== undefined) { where.push("va.sessao_id = ?"); p.push(sessaoId); }
  if (ano !== undefined) { where.push("substr(s.data, 1, 4) = ?"); p.push(String(ano)); }
  const sql = "SELECT va.id, va.sessao_id, s.data AS sessao_data, s.numero AS sessao_numero, s.tipo AS sessao_tipo, va.materia_id, " +
    "m.tipo AS materia_tipo, m.numero AS materia_numero, m.ano AS materia_ano, m.ementa, va.fase, " +
    "va.votos_favor, va.votos_contra, va.abstencoes, va.resultado, va.observacao " +
    "FROM votacao va JOIN sessao s ON s.id = va.sessao_id JOIN materia m ON m.id = va.materia_id" +
    (where.length ? " WHERE " + where.join(" AND ") : "") +
    " ORDER BY s.data DESC, va.id DESC LIMIT ?";
  p.push(limite);
  const rows = await all(env, sql, p);
  const itens = rows.map(function (r) {
    return Object.assign({}, r, {
      link_sessao: SITE + "/sessoes/" + r.sessao_data + "-" + slugify(r.sessao_tipo) + "-" + String(r.sessao_numero).padStart(3, "0") + "/"
    });
  });
  return { total_retornado: itens.length, itens: itens };
}

async function votacaoNominal(env, args) {
  const id = argInt(args, "id", { required: true, min: 1, max: 10000000 });
  const r = await first(env,
    "SELECT va.*, s.data AS sessao_data, s.numero AS sessao_numero, s.tipo AS sessao_tipo, m.tipo AS materia_tipo, m.numero AS materia_numero, m.ano AS materia_ano, m.ementa " +
    "FROM votacao va JOIN sessao s ON s.id = va.sessao_id JOIN materia m ON m.id = va.materia_id WHERE va.id = ?", [id]);
  if (!r) throw new BadInput("votação não encontrada: " + id);
  const votos = await all(env,
    "SELECT vt.voto, v.id AS vereador_id, v.nome, (SELECT vp.partido_final FROM vereador_partido vp WHERE vp.vereador_id = v.id AND vp.partido_final IS NOT NULL LIMIT 1) AS partido " +
    "FROM voto vt JOIN vereador v ON v.id = vt.vereador_id WHERE vt.votacao_id = ? ORDER BY vt.voto, v.nome", [id]);
  return {
    votacao: r,
    votos: votos,
    total_votos: votos.length,
    link_sessao: SITE + "/sessoes/" + r.sessao_data + "-" + slugify(r.sessao_tipo) + "-" + String(r.sessao_numero).padStart(3, "0") + "/"
  };
}

async function vereadores(env, args) {
  const legislatura = argStr(args, "legislatura", { max: 30 });
  const partido = argStr(args, "partido", { max: 30 });
  const limite = argInt(args, "limite", { min: 1, max: 100, def: 50 });
  const where = [];
  const p = [];
  if (legislatura) {
    where.push("EXISTS (SELECT 1 FROM vereador_autor va JOIN autor_mandato am ON am.autor_id = va.autor_id WHERE va.vereador_id = v.id AND REPLACE(am.legislatura, '–', '-') = ?)");
    p.push(legislatura.replace(/–/g, "-"));
  }
  if (partido) {
    where.push("(EXISTS (SELECT 1 FROM vereador_autor va JOIN autor_mandato am ON am.autor_id = va.autor_id WHERE va.vereador_id = v.id AND UPPER(am.partido) = UPPER(?)) OR EXISTS (SELECT 1 FROM vereador_partido vp WHERE vp.vereador_id = v.id AND UPPER(vp.partido_final) = UPPER(?)))");
    p.push(partido, partido);
  }
  const sql = "SELECT v.id, v.nome, " +
    "(SELECT vp.partido_final FROM vereador_partido vp WHERE vp.vereador_id = v.id AND vp.partido_final IS NOT NULL LIMIT 1) AS partido, " +
    "(SELECT vp.site_slug FROM vereador_partido vp WHERE vp.vereador_id = v.id AND vp.site_slug IS NOT NULL LIMIT 1) AS slug, " +
    "(SELECT group_concat(DISTINCT REPLACE(am.legislatura, '–', '-')) FROM vereador_autor va JOIN autor_mandato am ON am.autor_id = va.autor_id WHERE va.vereador_id = v.id) AS legislaturas, " +
    "(SELECT count(*) FROM presenca pr WHERE pr.vereador_id = v.id) AS sessoes_presente, " +
    "(SELECT count(*) FROM voto vt WHERE vt.vereador_id = v.id) AS votos_registrados, " +
    "(SELECT count(DISTINCT pa.proposicao_id) FROM vereador_autor va JOIN proposicao_autor pa ON pa.autor_id = va.autor_id WHERE va.vereador_id = v.id) AS proposicoes " +
    "FROM vereador v" + (where.length ? " WHERE " + where.join(" AND ") : "") +
    " ORDER BY v.nome LIMIT ?";
  p.push(limite);
  const rows = await all(env, sql, p);
  const itens = rows.map(function (r) { return Object.assign({}, r, { link: linkVereador(r.slug) }); });
  return { total_retornado: itens.length, itens: itens };
}

async function diarioEdicoes(env, args) {
  const data = argStr(args, "data", { max: 10 });
  const numero = argStr(args, "numero", { max: 20 });
  const categoriaRaw = argStr(args, "categoria", { max: 20 });
  const limite = argInt(args, "limite", { min: 1, max: 50, def: 20 });
  const cat = categoriaRaw ? slugify(categoriaRaw).toUpperCase() : undefined;
  if (cat && cat.indexOf("CAMARA") !== -1) {
    const where = [];
    const p = [];
    if (data) { where.push("data = ?"); p.push(data); }
    if (numero) { where.push("numero = ?"); p.push(numero); }
    const sql = "SELECT id, numero, data, url_pdf FROM diario_camara_edicao" + (where.length ? " WHERE " + where.join(" AND ") : "") + " ORDER BY data DESC, id DESC LIMIT ?";
    p.push(limite);
    const rows = await all(env, sql, p);
    const itens = rows.map(function (r) { return Object.assign({}, r, { link: SITE + "/diario/camara/" }); });
    return { categoria: "CAMARA", total_retornado: itens.length, itens: itens };
  }
  const where = [];
  const p = [];
  if (data) { where.push("data = ?"); p.push(data); }
  if (numero) { where.push("numero = ?"); p.push(numero); }
  if (cat) { where.push("categoria = ?"); p.push(cat === "LEGISLATIVO" ? "LEGISLATIVO" : "EXECUTIVO"); }
  const sql = "SELECT id, numero, volume, data, categoria, url_pdf, arquivo FROM diario_edicao" +
    (where.length ? " WHERE " + where.join(" AND ") : "") + " ORDER BY data DESC, id DESC LIMIT ?";
  p.push(limite);
  const rows = await all(env, sql, p);
  const itens = rows.map(function (r) {
    return Object.assign({}, r, { link: SITE + "/diario/ed-" + String(r.categoria).toLowerCase() + "-" + r.numero + "/" });
  });
  return { total_retornado: itens.length, itens: itens };
}

async function diarioAto(env, args) {
  const edicaoId = argInt(args, "edicao_id", { required: true, min: 1, max: 1000000 });
  const ed = await first(env, "SELECT id, numero, volume, data, categoria, url_pdf FROM diario_edicao WHERE id = ?", [edicaoId]);
  if (!ed) throw new BadInput("edição não encontrada: " + edicaoId);
  const atos = await all(env, "SELECT id, ordem, tipo, numero_ato, ano, orgao, titulo, texto, pagina FROM diario_ato WHERE edicao_id = ? ORDER BY ordem", [edicaoId]);
  const normas = await all(env,
    "SELECT dan.ato_id, dan.norma_id, dan.relacao, dan.tipo_citado, dan.numero_citado, n.tipo, n.numero, n.data, n.situacao, n.ementa " +
    "FROM diario_ato_norma dan LEFT JOIN normas n ON n.id = dan.norma_id WHERE dan.ato_id IN (SELECT id FROM diario_ato WHERE edicao_id = ?)", [edicaoId]);
  const byAto = {};
  for (const n of normas) { (byAto[n.ato_id] = byAto[n.ato_id] || []).push(n); }
  const itens = atos.map(function (a) {
    const t = truncar(a.texto, 8000);
    return {
      id: a.id, ordem: a.ordem, tipo: a.tipo, numero_ato: a.numero_ato, ano: a.ano, orgao: a.orgao,
      titulo: a.titulo, pagina: a.pagina, texto: t.texto, texto_truncado: t.truncado, normas: byAto[a.id] || []
    };
  });
  return { edicao: ed, total_atos: itens.length, atos: itens };
}

async function eleicoes2024(env, args) {
  const cargo = argEnum(args, "cargo", ["prefeito", "vereador", "todos"], {}) || "todos";
  const limite = argInt(args, "limite", { min: 1, max: 200, def: 50 });
  const whereT = ["ano = 2024"];
  const pt = [];
  if (cargo !== "todos") { whereT.push("cargo = ?"); pt.push(cargo); }
  const totais = await all(env, "SELECT * FROM eleicao_totais WHERE " + whereT.join(" AND ") + " ORDER BY cargo", pt);
  const whereC = ["ano = 2024"];
  const pc = [];
  if (cargo !== "todos") { whereC.push("cargo = ?"); pc.push(cargo); }
  const totalRow = await first(env, "SELECT count(*) AS n FROM eleicao_candidato WHERE " + whereC.join(" AND "), pc);
  const sql = "SELECT cargo, turno, numero, nome, nome_urna, partido, coligacao, situacao, eleito, votos, pct_validos, vice_nome, vice_partido, fonte, fonte_url " +
    "FROM eleicao_candidato WHERE " + whereC.join(" AND ") + " ORDER BY votos DESC, nome LIMIT ?";
  pc.push(limite);
  const candidatos = await all(env, sql, pc);
  return {
    ano: 2024, cargo: cargo, total_candidatos: totalRow ? totalRow.n : candidatos.length,
    total_retornado: candidatos.length, totais: totais, candidatos: candidatos
  };
}

async function indicadoresMunicipio(env, args) {
  const indicador = argStr(args, "indicador", { max: 80 });
  const where = [];
  const p = [];
  if (indicador) { where.push("indicador LIKE ? ESCAPE '\\'"); p.push(likeParam(indicador)); }
  const ind = await all(env, "SELECT fonte, indicador, ano, valor, unidade, fonte_url FROM municipio_indicador" +
    (where.length ? " WHERE " + where.join(" AND ") : "") + " ORDER BY fonte, indicador, ano", p);
  const saude = await all(env,
    "SELECT tipo_unidade, esfera, gestao, atende_sus, count(*) AS unidades FROM saude_cnes GROUP BY tipo_unidade, esfera, gestao, atende_sus ORDER BY unidades DESC, tipo_unidade");
  const totalRow = await first(env, "SELECT count(*) AS n FROM saude_cnes");
  return {
    municipio: "Pinheiro (MA)", codigo_ibge: "2108603",
    indicadores: ind,
    saude_resumo: { total_unidades_cnes: totalRow ? totalRow.n : 0, por_tipo_esfera_gestao: saude,
      observacao: "Agregado do CNES: sem nomes, endereços, e-mails ou telefones de unidades." }
  };
}

async function contratos(env, args) {
  const ano = argInt(args, "ano", { min: 2000, max: 2100 });
  const fornecedor = argStr(args, "fornecedor", { max: 120 });
  const limite = argInt(args, "limite", { min: 1, max: 50, def: 20 });
  const where = [];
  const p = [];
  if (ano !== undefined) { where.push("exercicio = ?"); p.push(ano); }
  if (fornecedor) { where.push("fornecedor LIKE ? ESCAPE '\\'"); p.push(likeParam(fornecedor)); }
  const w = where.length ? " WHERE " + where.join(" AND ") : "";
  const resumo = await first(env, "SELECT count(*) AS total, COALESCE(SUM(valor), 0) AS valor_total FROM transparencia_contratos" + w, p);
  const rows = await all(env,
    "SELECT sequencial, exercicio, numero_contrato, data_assinatura, inicio_vigencia, fim_vigencia, objeto, valor, cnpj_fornecedor, fornecedor, url_detalhe, fonte " +
    "FROM transparencia_contratos" + w + " ORDER BY valor DESC LIMIT ?", p.concat([limite]));
  return {
    filtros: { ano: ano === undefined ? null : ano, fornecedor: fornecedor || null },
    total_contratos: resumo ? resumo.total : rows.length,
    valor_total: resumo ? resumo.valor_total : null,
    total_retornado: rows.length,
    itens: rows,
    link: SITE + "/contratos/"
  };
}

async function emendas(env, args) {
  const ano = argInt(args, "ano", { min: 2000, max: 2100 });
  const parlamentar = argStr(args, "parlamentar", { max: 100 });
  const limite = argInt(args, "limite", { min: 1, max: 50, def: 20 });
  const w1 = ["1=1"]; const p1 = [];
  if (ano !== undefined) { w1.push("ano = ?"); p1.push(ano); }
  if (parlamentar) { w1.push("(autor LIKE ? ESCAPE '\\' OR COALESCE(partido, '') LIKE ? ESCAPE '\\')"); p1.push(likeParam(parlamentar), likeParam(parlamentar)); }
  const r1 = await first(env, "SELECT count(*) AS total, COALESCE(SUM(valor), 0) AS valor_total, COALESCE(SUM(valor_repassado), 0) AS repassado_total FROM emendas_parlamentares WHERE " + w1.join(" AND "), p1);
  const e1 = await all(env,
    "SELECT id, ano, autor, partido, tipo, forma_repasse, numero, valor, valor_repassado, funcao, objeto, status, data, fonte, url_fonte FROM emendas_parlamentares WHERE " +
    w1.join(" AND ") + " ORDER BY ano DESC, valor DESC LIMIT ?", p1.concat([limite]));
  const w2 = ["1=1"]; const p2 = [];
  if (ano !== undefined) { w2.push("ano = ?"); p2.push(ano); }
  if (parlamentar) { w2.push("(parlamentar_nome LIKE ? ESCAPE '\\' OR COALESCE(slug, '') LIKE ? ESCAPE '\\')"); p2.push(likeParam(parlamentar), likeParam(parlamentar)); }
  const r2 = await first(env, "SELECT count(*) AS total, COALESCE(SUM(valor_investimento + valor_custeio), 0) AS valor_total FROM emendas_parlamentares_ma WHERE " + w2.join(" AND "), p2);
  const e2 = await all(env,
    "SELECT id, slug, parlamentar_nome, ano, numero, categoria, area, objeto, valor_investimento, valor_custeio, situacao, data_aceite, fonte FROM emendas_parlamentares_ma WHERE " +
    w2.join(" AND ") + " ORDER BY ano DESC, (valor_investimento + valor_custeio) DESC LIMIT ?", p2.concat([limite]));
  return {
    emendas_municipio_federais: {
      total: r1 ? r1.total : e1.length,
      valor_total: r1 ? r1.valor_total : null,
      valor_repassado_total: r1 ? r1.repassado_total : null,
      itens: e1
    },
    emendas_estaduais_ma: {
      total: r2 ? r2.total : e2.length,
      valor_total: r2 ? r2.valor_total : null,
      itens: e2
    },
    link: SITE + "/emendas/"
  };
}

async function julgamentosExternos(env, args) {
  const orgao = argStr(args, "orgao", { max: 40 });
  const tipo = argStr(args, "tipo", { max: 40 });
  const pessoa = argStr(args, "pessoa", { max: 100 });
  const resultado = argStr(args, "resultado", { max: 40 });
  const limite = argInt(args, "limite", { min: 1, max: 50, def: 20 });
  const where = [];
  const p = [];
  if (orgao) { where.push("orgao LIKE ? ESCAPE '\\'"); p.push(likeParam(orgao)); }
  if (tipo) { where.push("tipo_julgamento = ?"); p.push(tipo); }
  if (pessoa) { where.push("(pessoa_nome LIKE ? ESCAPE '\\' OR COALESCE(relator, '') LIKE ? ESCAPE '\\')"); p.push(likeParam(pessoa), likeParam(pessoa)); }
  if (resultado) { where.push("resultado LIKE ? ESCAPE '\\'"); p.push(likeParam(resultado)); }
  const w = where.length ? " WHERE " + where.join(" AND ") : "";
  const totalRow = await first(env, "SELECT count(*) AS n FROM julgamento_externo" + w, p);
  const rows = await all(env,
    "SELECT id, orgao, tipo_julgamento, natureza, numero_processo, ano_processo, numero_decisao, ano_decisao, data_julgamento, resultado, resultado_detalhe, ementa, resumo, relator, pessoa_nome, pessoa_cargo, tipo_decisao, fonte_nome, fonte_url " +
    "FROM julgamento_externo" + w + " ORDER BY data_julgamento DESC, id DESC LIMIT ?", p.concat([limite]));
  const itens = rows.map(function (r) {
    const em = truncar(r.ementa, 3000);
    const re = truncar(r.resumo, 3000);
    return Object.assign({}, r, { ementa: em.texto, resumo: re.texto, ementa_truncada: em.truncado, resumo_truncado: re.truncado });
  });
  return { total_encontrado: totalRow ? totalRow.n : itens.length, total_retornado: itens.length, itens: itens, link: SITE + "/tce/" };
}

async function secretarias(env,args){
 const q=argStr(args,"q",{max:80});
 const tipo=argEnum(args,"tipo",["secretaria","orgao"],{});
 const limite=argInt(args,"limite",{min:1,max:50,def:30});
 const where=[]; const p=[];
 if(q){const like="%"+q+"%"; where.push("(o.nome LIKE ? OR COALESCE(o.sigla,'') LIKE ? OR COALESCE(o.competencia,'') LIKE ? OR EXISTS (SELECT 1 FROM orgao_titular t WHERE t.orgao_id = o.slug AND t.nome LIKE ?))"); p.push(like,like,like,like);}
 if(tipo){where.push("o.tipo = ?"); p.push(tipo);}
 const sql="SELECT o.slug, o.nome, o.sigla, o.tipo, o.competencia, o.endereco, o.horario, o.site, o.site_extra, o.email, o.telefone, o.whatsapp, o.whatsapp_label, o.fonte, o.fonte_data, o.atualizado_em, o.observacao FROM orgao o"+(where.length?" WHERE "+where.join(" AND "):"")+" ORDER BY CASE o.tipo WHEN 'secretaria' THEN 1 ELSE 2 END, o.nome LIMIT ?";
 p.push(limite);
 const rows=await all(env,sql,p);
 const slugs=rows.map(function(r){return r.slug;});
 const tits={};
 if(slugs.length){const marks=slugs.map(function(){return "?";}).join(",");
  const tl=await all(env,"SELECT orgao_id, nome, cargo, fonte, fonte_data, data_nomeacao, base_legal, atual, observacao FROM orgao_titular WHERE orgao_id IN ("+marks+") ORDER BY atual DESC, nome",slugs);
  for(const t of tl){const o={nome:t.nome,cargo:t.cargo,fonte:t.fonte,fonte_data:t.fonte_data,data_nomeacao:t.data_nomeacao,base_legal:t.base_legal,atual:t.atual,observacao:t.observacao};(tits[t.orgao_id]=tits[t.orgao_id]||[]).push(o);}
 }
 const itens=rows.map(function(r){return Object.assign({},r,{titulares:tits[r.slug]||[],link:SITE+"/secretarias/"});});
 return {total_retornado:itens.length,itens:itens};
}

async function citacoesOrgao(env,args){
 const orgaoArg=argStr(args,"orgao",{required:true,max:80});
 const alvoTipo=argEnum(args,"alvo_tipo",["proposicao","norma"],{});
 const limite=argInt(args,"limite",{min:1,max:50,def:20});
 const cols="slug, nome, sigla, tipo, competencia, endereco, horario, site, email, telefone, whatsapp, whatsapp_label, fonte, fonte_data, observacao";
 let o=await first(env,"SELECT "+cols+" FROM orgao WHERE slug = ? COLLATE NOCASE",[orgaoArg]);
 if(!o) o=await first(env,"SELECT "+cols+" FROM orgao WHERE nome LIKE ? ORDER BY length(nome) LIMIT 1",["%"+orgaoArg+"%"]);
 if(!o) throw new BadInput("secretaria/órgão não encontrado: "+orgaoArg);
 const where=["v.orgao_id = ?"]; const p=[o.slug];
 if(alvoTipo){where.push("v.alvo_tipo = ?"); p.push(alvoTipo);}
 const w=" WHERE "+where.join(" AND ");
 const totalRow=await first(env,"SELECT count(*) AS n FROM orgao_vinculo v"+w,p);
 const rows=await all(env,"SELECT v.alvo_tipo, v.alvo_id, v.termo, v.regra, v.evidencia, p.tipo AS p_tipo, p.identificacao, p.numero AS p_numero, p.ano AS p_ano, p.situacao AS p_situacao, p.ementa AS p_ementa, n.tipo AS n_tipo, n.numero AS n_numero, n.data AS n_data, n.situacao AS n_situacao, n.ementa AS n_ementa FROM orgao_vinculo v LEFT JOIN proposicoes p ON v.alvo_tipo = 'proposicao' AND p.id = CAST(v.alvo_id AS INTEGER) LEFT JOIN normas n ON v.alvo_tipo = 'norma' AND n.id = v.alvo_id"+w+" ORDER BY v.alvo_tipo DESC, COALESCE(n.data, p.ano) DESC, CAST(v.alvo_id AS INTEGER) DESC LIMIT ?",p.concat([limite]));
 const itens=rows.map(function(r){
  if(r.alvo_tipo==="proposicao") return {tipo:"proposicao",id:Number(r.alvo_id),identificacao:r.identificacao,numero:r.p_numero,ano:r.p_ano,situacao:r.p_situacao,ementa:r.p_ementa,link:linkProposicao(r.identificacao),termo:r.termo,regra:r.regra,evidencia:r.evidencia};
  return {tipo:"norma",id:r.alvo_id,numero:r.n_numero,data:r.n_data,situacao:r.n_situacao,ementa:r.n_ementa,link:linkNorma(r.alvo_id),termo:r.termo,regra:r.regra,evidencia:r.evidencia};
 });
 return {orgao:Object.assign({},o,{link:SITE+"/secretarias/"}),total_encontrado:totalRow?totalRow.n:itens.length,total_retornado:itens.length,itens:itens};
}

/* ---------- contrato das ferramentas ---------- */

const S_LIMITE = { type: "integer", minimum: 1, maximum: 50, default: 20, description: "Quantidade máxima de itens (1 a 50; padrão 20)." };
const S_NORMA_ID = { type: "string", maxLength: 80, description: "Id da norma no acervo, ex.: L507, LOM, DL075, res-007-2026." };

const TOOLS = [
  {
    name: "buscar_normas",
    description: "Busca leis, decretos, portarias e demais normas de Pinheiro (MA) por texto, tipo, ano e situação. Retorna id, tipo, número, data, ementa, situação, link da página e PDF quando há.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: {
        q: { type: "string", maxLength: 120, description: "Texto para buscar na ementa, no número ou no id." },
        tipo: { type: "string", maxLength: 40, description: "Tipo da norma (lei_organica, lei_ordinaria, decreto, decreto_legislativo, resolucao, portaria, codigo_posturas, regimento_interno)." },
        ano: { type: "integer", minimum: 1800, maximum: 2100, description: "Ano da norma (ex.: 2026)." },
        situacao: { type: "string", maxLength: 40, description: "Situação (ex.: vigente, revogada)." },
        limite: S_LIMITE
      }
    }
  },
  {
    name: "ler_norma",
    description: "Lê uma norma pelo id: ementa, situação, relações (altera, revoga, fundamenta), alterações e texto integral (até 50 mil caracteres), com link e PDF oficial.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: { id: S_NORMA_ID },
      required: ["id"]
    }
  },
  {
    name: "listar_sessoes",
    description: "Lista sessões da Câmara de Pinheiro por ano e tipo (Ordinária, Extraordinária, Solene, Especial), com data, horário, número e link da página pública da sessão.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: {
        ano: { type: "integer", minimum: 1800, maximum: 2100, description: "Ano (ex.: 2026)." },
        tipo: { type: "string", maxLength: 40, description: "Tipo da sessão (ordinaria, extraordinaria, solene, especial)." },
        limite: S_LIMITE
      }
    }
  },
  {
    name: "ler_sessao",
    description: "Lê uma sessão da Câmara pelo id: dados da sessão, mesa diretora, presentes, pauta (indicações e ordem do dia), votações com voto nominal de cada vereador e vídeo quando há.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: { id: { type: "integer", minimum: 1, description: "Id da sessão (obtido em listar_sessoes)." } },
      required: ["id"]
    }
  },
  {
    name: "listar_proposicoes",
    description: "Lista proposições da Câmara (projetos de lei, indicações, moções, requerimentos etc.) por tipo, ano, tema e autor, com ementa, situação, autores e link.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: {
        tipo: { type: "string", maxLength: 50, description: "Tipo da proposição (ex.: projeto_lei_ordinaria, indicacao, mocao, requerimento)." },
        ano: { type: "integer", minimum: 1800, maximum: 2100, description: "Ano (ex.: 2026)." },
        tema: { type: "string", maxLength: 80, description: "Tema da proposição." },
        autor: { type: "string", maxLength: 80, description: "Nome do autor (busca parcial)." },
        limite: S_LIMITE
      }
    }
  },
  {
    name: "ler_proposicao",
    description: "Lê uma proposição pelo id: ementa, situação, autores, matérias ligadas, votações e texto quando houver (até 50 mil caracteres), com link e PDF.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: { id: { type: "integer", minimum: 1, description: "Id da proposição (obtido em listar_proposicoes)." } },
      required: ["id"]
    }
  },
  {
    name: "listar_votacoes",
    description: "Lista votações nominais da Câmara por sessão ou ano, com matéria, fase, votos a favor, contra, abstenções, resultado e link da sessão.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: {
        sessao_id: { type: "integer", minimum: 1, description: "Id da sessão (opcional)." },
        ano: { type: "integer", minimum: 1800, maximum: 2100, description: "Ano da sessão (opcional)." },
        limite: S_LIMITE
      }
    }
  },
  {
    name: "votacao_nominal",
    description: "Devolve uma votação nominal pelo id: matéria, fase, totais, resultado e o voto de cada vereador com partido.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: { id: { type: "integer", minimum: 1, description: "Id da votação (obtido em listar_votacoes ou ler_sessao)." } },
      required: ["id"]
    }
  },
  {
    name: "vereadores",
    description: "Lista os vereadores de Pinheiro por legislatura e partido, com partido, legislaturas, presenças em sessões, votos registrados, proposições de autoria e link do perfil.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: {
        legislatura: { type: "string", maxLength: 30, description: "Legislatura (ex.: 2025-2028)." },
        partido: { type: "string", maxLength: 30, description: "Sigla do partido (ex.: PSD)." },
        limite: { type: "integer", minimum: 1, maximum: 100, default: 50, description: "Quantidade máxima de itens (1 a 100; padrão 50)." }
      }
    }
  },
  {
    name: "diario_edicoes",
    description: "Lista edições do Diário Oficial de Pinheiro (Executivo, Legislativo ou Diário da Câmara) por data, número e categoria, com link do PDF oficial.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: {
        data: { type: "string", maxLength: 10, description: "Data da edição (AAAA-MM-DD)." },
        numero: { type: "string", maxLength: 20, description: "Número da edição (ex.: 0163)." },
        categoria: { type: "string", maxLength: 20, description: "EXECUTIVO, LEGISLATIVO ou CAMARA." },
        limite: S_LIMITE
      }
    }
  },
  {
    name: "diario_ato",
    description: "Lista os atos de uma edição do Diário Oficial e as normas citadas, com órgão, título, texto (até 8 mil caracteres por ato) e vínculo com normas.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: { edicao_id: { type: "integer", minimum: 1, description: "Id da edição (obtido em diario_edicoes)." } },
      required: ["edicao_id"]
    }
  },
  {
    name: "eleicoes_2024",
    description: "Resultados das eleições municipais de 2024 em Pinheiro: totais (eleitores, comparecimento, vagas) e candidatos a prefeito e vereador com votos, partido e se foi eleito.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: {
        cargo: { type: "string", enum: ["prefeito", "vereador", "todos"], default: "todos", description: "Cargo (prefeito, vereador ou todos)." },
        limite: { type: "integer", minimum: 1, maximum: 200, default: 50, description: "Quantidade máxima de candidatos (1 a 200; padrão 50)." }
      }
    }
  },
  {
    name: "indicadores_municipio",
    description: "Indicadores de Pinheiro (IBGE: população, PIB) e resumo agregado da saúde pelo CNES (unidades por tipo, esfera, gestão e se atende ao SUS; sem dados pessoais nem nomes de unidades).",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: {
        indicador: { type: "string", maxLength: 80, description: "Filtro parcial pelo nome do indicador (opcional)." }
      }
    }
  },
  {
    name: "contratos",
    description: "Contratos da Prefeitura de Pinheiro por ano e fornecedor, com número, objeto, valor, vigência, link e o total encontrado.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: {
        ano: { type: "integer", minimum: 2000, maximum: 2100, description: "Exercício (ano do contrato)." },
        fornecedor: { type: "string", maxLength: 120, description: "Nome do fornecedor (busca parcial)." },
        limite: S_LIMITE
      }
    }
  },
  {
    name: "emendas",
    description: "Emendas parlamentares para Pinheiro: federais/municipais (autor, valor, valor repassado, objeto, status) e estaduais do Maranhão (parlamentar, área, valores, situação).",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: {
        ano: { type: "integer", minimum: 2000, maximum: 2100, description: "Ano da emenda." },
        parlamentar: { type: "string", maxLength: 100, description: "Nome do parlamentar ou partido (busca parcial)." },
        limite: S_LIMITE
      }
    }
  },
  {
    name: "julgamentos_externos",
    description: "Julgamentos de órgãos de controle (TCE-MA) sobre contas, contratos e representações de Pinheiro: processo, decisão, resultado, relator, responsável e resumo.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: {
        orgao: { type: "string", maxLength: 40, description: "Órgão julgador (ex.: TCE-MA)." },
        tipo: { type: "string", maxLength: 40, description: "Tipo de julgamento (ex.: contas_governo, contas_gestao, representacao, licitacao)." },
        pessoa: { type: "string", maxLength: 100, description: "Nome do responsável ou do relator (busca parcial)." },
        resultado: { type: "string", maxLength: 40, description: "Resultado (ex.: aprovada, desaprovada)." },
        limite: S_LIMITE
      }
    }
  },
  {
    name: "secretarias",
    description: "Lista as secretarias e órgãos do Executivo de Pinheiro (MA) com competência resumida, contato, endereço, horário, site e titulares (nome, cargo e fonte), com link da página pública.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: {
        q: { type: "string", maxLength: 80, description: "Busca parcial por nome, sigla, competência ou nome de titular." },
        tipo: { type: "string", enum: ["secretaria", "orgao"], description: "Filtra por tipo: secretaria ou orgao." },
        limite: { type: "integer", minimum: 1, maximum: 50, default: 30, description: "Quantidade máxima de itens (1 a 50; padrão 30)." }
      }
    }
  },
  {
    name: "citacoes_orgao",
    description: "Lista proposições e normas que citam uma secretaria ou órgão do Executivo (pelo slug ou nome): identificação, ementa, situação, link, trecho da evidência, termo reconhecido e regra de vínculo.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: {
        orgao: { type: "string", maxLength: 80, description: "Slug ou nome da secretaria/órgão (ex.: secretaria-municipal-de-educacao ou Educação)." },
        alvo_tipo: { type: "string", enum: ["proposicao", "norma"], description: "Filtra por tipo de documento: proposicao ou norma." },
        limite: { type: "integer", minimum: 1, maximum: 50, default: 20, description: "Quantidade máxima de itens (1 a 50; padrão 20)." }
      },
      required: ["orgao"]
    }
  }
];

const TOOL_FN = {
  buscar_normas: buscarNormas,
  ler_norma: lerNorma,
  listar_sessoes: listarSessoes,
  ler_sessao: lerSessao,
  listar_proposicoes: listarProposicoes,
  ler_proposicao: lerProposicao,
  listar_votacoes: listarVotacoes,
  votacao_nominal: votacaoNominal,
  vereadores: vereadores,
  diario_edicoes: diarioEdicoes,
  diario_ato: diarioAto,
  eleicoes_2024: eleicoes2024,
  indicadores_municipio: indicadoresMunicipio,
  contratos: contratos,
  emendas: emendas,
  julgamentos_externos: julgamentosExternos,
  secretarias: secretarias,
  citacoes_orgao: citacoesOrgao
};

/* ---------- execução e envelope ---------- */

const CACHE = globalThis.__mcpCache || (globalThis.__mcpCache = new Map());
const CACHE_TTL_MS = 5 * 60 * 1000;

function envelope(payload) {
  return {
    fonte: "Entende Pinheiro — acervo público de Pinheiro (MA)",
    fonte_url: SITE,
    atualizado_em: new Date().toISOString(),
    aviso: AVISO
  };
}

async function callTool(env, name, args) {
  const key = name + "|" + JSON.stringify(args || {});
  const now = Date.now();
  const hit = CACHE.get(key);
  if (hit && hit.exp > now) return hit.value;
  const fn = TOOL_FN[name];
  if (!fn) throw new BadInput("ferramenta desconhecida: " + name);
  const data = await fn(env, args || {});
  const body = Object.assign(envelope(data), data);
  const result = { content: [{ type: "text", text: JSON.stringify(body) }] };
  if (CACHE.size > 300) CACHE.clear();
  CACHE.set(key, { exp: now + CACHE_TTL_MS, value: result });
  return result;
}

/* ---------- limite de taxa (por isolado; reforçado por regra na zona) ---------- */

const RL = globalThis.__mcpRL || (globalThis.__mcpRL = new Map());

function checkRate(ip) {
  const now = Date.now();
  const day = new Date(now).toISOString().slice(0, 10);
  let e = RL.get(ip);
  if (!e) { e = { minuteStart: now, minute: 0, day: day, dayCount: 0 }; RL.set(ip, e); }
  if (now - e.minuteStart >= 60000) { e.minuteStart = now; e.minute = 0; }
  if (e.day !== day) { e.day = day; e.dayCount = 0; }
  e.minute += 1;
  e.dayCount += 1;
  if (RL.size > 5000) {
    for (const kv of RL) { if (now - kv[1].minuteStart > 86400000) RL.delete(kv[0]); }
  }
  if (e.minute > 60) return { ok: false, status: 429, retry: 60, motivo: "limite de 60 requisições por minuto" };
  if (e.dayCount > 10000) return { ok: false, status: 429, retry: 3600, motivo: "limite de 10.000 requisições por dia" };
  return { ok: true };
}

/* ---------- HTTP / MCP ---------- */

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, mcp-session-id, mcp-protocol-version, accept, authorization",
  "access-control-max-age": "86400"
};

function jsonResponse(body, status, extra) {
  const headers = Object.assign({ "content-type": "application/json; charset=utf-8" }, CORS, extra || {});
  return new Response(JSON.stringify(body, null, 2), { status: status || 200, headers: headers });
}

function discovery(url) {
  return {
    name: SERVER_NAME,
    title: "Entende Pinheiro — MCP público",
    description: "Acervo público de Pinheiro (MA): leis e normas, Câmara (sessões, proposições, votações, vereadores), Diário Oficial, eleições, indicadores, contratos, emendas, julgamentos de contas, secretarias e órgãos do Executivo e citações por órgão. Somente leitura, ferramentas curadas, sem dados pessoais.",
    version: SERVER_VERSION,
    protocol: "mcp",
    transport: { type: "streamable-http", endpoint: url.origin + "/mcp", method: "POST" },
    tools: TOOLS.map(function (t) { return t.name; }),
    docs: "https://github.com/tecnocivismo/entende-pinheiro/blob/main/docs/mcp/README.md",
    site: SITE,
    read_only: true,
    rate_limit: { por_minuto: 60, por_dia: 10000 },
    aviso: AVISO
  };
}

function initResult(params) {
  let version = "2025-06-18";
  if (params && typeof params.protocolVersion === "string" && PROTOCOLS.indexOf(params.protocolVersion) !== -1) {
    version = params.protocolVersion;
  }
  return {
    protocolVersion: version,
    capabilities: { tools: { listChanged: false } },
    serverInfo: { name: SERVER_NAME, title: "Entende Pinheiro — MCP público", version: SERVER_VERSION },
    instructions: "Servidor MCP somente leitura do acervo público de Pinheiro (MA), do site independente Entende Pinheiro. Use tools/list para ver as ferramentas curadas (normas, sessões, proposições, votações, vereadores, Diário Oficial, eleições, indicadores, contratos, emendas, julgamentos externos, secretarias e órgãos do Executivo, citações por órgão). Cada resposta traz fonte, fonte_url, atualizado_em e aviso de que o site não é órgão oficial. Sem SQL livre e sem dados pessoais. Limite: 60 requisições/minuto e 10.000/dia por IP. Para o texto completo e o contexto cidadão, abra o link de pinheiro.tecnocivismo.com.br que acompanha cada item."
  };
}

function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id === undefined ? null : id, error: { code: code, message: message } };
}

async function handleRpc(env, msg) {
  if (!msg || typeof msg !== "object" || Array.isArray(msg) || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return rpcError(msg && typeof msg === "object" ? msg.id : null, -32600, "Requisição JSON-RPC inválida");
  }
  const isNotif = msg.id === undefined || msg.id === null;
  const method = msg.method;
  const params = msg.params && typeof msg.params === "object" ? msg.params : {};
  if (method === "notifications/initialized" || method === "notifications/cancelled" || method.indexOf("notifications/") === 0) {
    return null;
  }
  let out;
  if (method === "initialize") {
    out = { jsonrpc: "2.0", id: msg.id, result: initResult(params) };
  } else if (method === "ping") {
    out = { jsonrpc: "2.0", id: msg.id, result: {} };
  } else if (method === "tools/list") {
    out = { jsonrpc: "2.0", id: msg.id, result: { tools: TOOLS } };
  } else if (method === "tools/call") {
    const name = params.name;
    if (typeof name !== "string" || !TOOL_FN[name]) {
      out = rpcError(msg.id, -32602, "Ferramenta desconhecida: " + String(name).slice(0, 60));
    } else {
      const args = params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments) ? params.arguments : {};
      try {
        const result = await callTool(env, name, args);
        out = { jsonrpc: "2.0", id: msg.id, result: result };
      } catch (e) {
        if (e instanceof BadInput) {
          out = { jsonrpc: "2.0", id: msg.id, result: { content: [{ type: "text", text: JSON.stringify({ erro: e.message }) }], isError: true } };
        } else {
          console.error("mcp_tool_error", name, e && e.message);
          out = { jsonrpc: "2.0", id: msg.id, result: { content: [{ type: "text", text: JSON.stringify({ erro: "Falha ao consultar o acervo." }) }], isError: true } };
        }
      }
    }
  } else {
    out = rpcError(msg.id, -32601, "Método não suportado: " + method);
  }
  return isNotif ? null : out;
}

async function selfTest(env) {
  const out = {};
  const run = async function (name, args) {
    const t0 = Date.now();
    try {
      const r = await callTool(env, name, args);
      const text = r.content[0].text;
      let parsed = null;
      try { parsed = JSON.parse(text); } catch (_) {}
      out[name] = {
        ok: !r.isError,
        ms: Date.now() - t0,
        bytes: text.length,
        erro: parsed && parsed.erro ? parsed.erro : undefined
      };
      if (parsed && parsed.erro) out[name].ok = false;
      else if (!out[name].erro) {
        if ('itens' in parsed) out[name].itens = parsed.itens.length;
        else if ('atos' in parsed) out[name].atos = parsed.atos.length;
        else if ('votacoes' in parsed) out[name].votacoes = parsed.votacoes.length;
        else if ('candidatos' in parsed) out[name].candidatos = parsed.candidatos.length;
        else if ('total_atos' in parsed) out[name].total_atos = parsed.total_atos;
        else if ('norma' in parsed) out[name].norma = parsed.norma.id;
        else if ('sessao' in parsed) out[name].sessao = parsed.sessao.id;
        else if ('proposicao' in parsed) out[name].proposicao = parsed.proposicao.id;
        else if ('votacao' in parsed) out[name].votacao = parsed.votacao.id;
      }
    } catch (e) {
      out[name] = { ok: false, erro: e instanceof BadInput ? e.message : "falha interna" };
    }
  };
  const n = await first(env, "SELECT id FROM normas ORDER BY data DESC LIMIT 1");
  const s = await first(env, "SELECT id FROM sessao ORDER BY data DESC LIMIT 1");
  const p = await first(env, "SELECT id FROM proposicoes ORDER BY id DESC LIMIT 1");
  const v = await first(env, "SELECT id FROM votacao ORDER BY id DESC LIMIT 1");
  const e = await first(env, "SELECT id FROM diario_edicao ORDER BY id DESC LIMIT 1");
  await run("buscar_normas", { limite: 1 });
  await run("ler_norma", { id: n ? n.id : "LOM" });
  await run("listar_sessoes", { limite: 1 });
  await run("ler_sessao", { id: s ? s.id : 1 });
  await run("listar_proposicoes", { limite: 1 });
  await run("ler_proposicao", { id: p ? p.id : 1 });
  await run("listar_votacoes", { limite: 1 });
  await run("votacao_nominal", { id: v ? v.id : 1 });
  await run("vereadores", { limite: 1 });
  await run("diario_edicoes", { limite: 1 });
  await run("diario_ato", { edicao_id: e ? e.id : 1 });
  await run("eleicoes_2024", { cargo: "prefeito", limite: 1 });
  await run("indicadores_municipio", {});
  await run("contratos", { limite: 1 });
  await run("emendas", { limite: 1 });
  await run("julgamentos_externos", { limite: 1 });
  await run("secretarias", { limite: 1 });
  await run("citacoes_orgao", { orgao: "secretaria-municipal-de-educacao", limite: 1 });
  return out;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    const ip = request.headers.get("cf-connecting-ip") || "unknown";

    if (path === "/") {
      return jsonResponse({
        name: SERVER_NAME,
        title: "Entende Pinheiro — MCP público",
        version: SERVER_VERSION,
        description: "Acervo público de Pinheiro (MA), somente leitura, para pessoas e agentes de IA.",
        endpoints: {
          mcp: url.origin + "/mcp",
          discovery: url.origin + "/.well-known/mcp.json",
          tools: url.origin + "/.well-known/mcp-tools.json",
          health: url.origin + "/health"
        },
        site: SITE,
        aviso: AVISO
      });
    }

    if (path === "/.well-known/mcp.json" || path === "/.well-known/mcp") {
      return jsonResponse(discovery(url));
    }

    if (path === "/.well-known/mcp-tools.json" || path === "/tools.json") {
      return jsonResponse({
        name: SERVER_NAME, version: SERVER_VERSION, generated_at: "2027-01-02",
        aviso: AVISO, tools: TOOLS
      });
    }

    if (path === "/health") {
      const rl = checkRate(ip);
      if (!rl.ok) return jsonResponse({ ok: false, erro: rl.motivo }, 429, { "retry-after": String(rl.retry) });
      try {
        const t = await first(env, "SELECT count(*) AS n FROM normas");
        const base = { ok: true, db: "ok", normas: t ? t.n : null, tools: TOOLS.length, version: SERVER_VERSION, time: new Date().toISOString() };
        if (url.searchParams.get("full") === "1") {
          base.selftest = await selfTest(env);
          base.selftest_ok = Object.keys(base.selftest).every(function (k) { return base.selftest[k].ok; });
        }
        return jsonResponse(base);
      } catch (e) {
        return jsonResponse({ ok: false, db: "erro" }, 503);
      }
    }

    if (path === "/mcp") {
      if (request.method === "GET") {
        return new Response(JSON.stringify(rpcError(null, -32000, "Use POST para JSON-RPC (Streamable HTTP).")), {
          status: 405,
          headers: Object.assign({ "content-type": "application/json; charset=utf-8", "allow": "POST" }, CORS)
        });
      }
      if (request.method !== "POST") {
        return new Response(null, { status: 405, headers: Object.assign({ "allow": "POST" }, CORS) });
      }
      const rl = checkRate(ip);
      if (!rl.ok) {
        return new Response(JSON.stringify(rpcError(null, -32029, "Limite de uso excedido: " + rl.motivo + ". Tente de novo em " + rl.retry + " segundos.")), {
          status: 429,
          headers: Object.assign({ "content-type": "application/json; charset=utf-8", "retry-after": String(rl.retry) }, CORS)
        });
      }
      let body;
      try { body = await request.json(); } catch (e) {
        return jsonResponse(rpcError(null, -32700, "JSON inválido"), 400);
      }
      if (Array.isArray(body)) {
        const results = [];
        for (const msg of body) {
          const r = await handleRpc(env, msg);
          if (r) results.push(r);
        }
        if (!results.length) return new Response(null, { status: 202, headers: CORS });
        return jsonResponse(results, 200);
      }
      const out = await handleRpc(env, body);
      if (!out) return new Response(null, { status: 202, headers: CORS });
      const extra = {};
      if (body && body.method === "initialize" && out.result) extra["mcp-protocol-version"] = out.result.protocolVersion;
      return jsonResponse(out, 200, extra);
    }

    return jsonResponse({ erro: "rota não encontrada" }, 404);
  }
};

export { TOOLS };
