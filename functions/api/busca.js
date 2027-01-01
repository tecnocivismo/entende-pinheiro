// Busca no site lendo direto do D1 (pinheiro-dados): normas, texto dos
// dispositivos, proposições, sessões e atos do Diário Oficial. Filtra por tipo e ano.

const LIMITE_NORMAS = 10;
const LIMITE_PARTES = 12;
const LIMITE_DIARIO = 20;
const LIMITE_PROPS = 20;
const LIMITE_SESSOES = 10;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=120",
      "x-content-type-options": "nosniff",
    },
  });
}

function cleanWs(v) {
  return String(v == null ? "" : v).replace(/\s+/g, " ").trim();
}

function padraoBusca(q) {
  const limpo = cleanWs(q)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  let out = "";
  for (const ch of limpo) {
    if (ch === " ") out += "%";
    else if ("aeiouc".includes(ch)) out += "_";
    else if (/[a-z0-9]/.test(ch)) out += ch;
  }
  return out ? "%" + out + "%" : "";
}

function trecho(texto, q) {
  const t = cleanWs(texto);
  if (!t) return "";
  const alvo = cleanWs(q)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/\s+/)[0]
    .slice(0, 4);
  const nt = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const i = alvo ? nt.indexOf(alvo) : -1;
  if (i < 0) return t.slice(0, 220) + (t.length > 220 ? "…" : "");
  const ini = Math.max(0, i - 70);
  const fim = Math.min(t.length, ini + 250);
  return (ini > 0 ? "…" : "") + t.slice(ini, fim) + (fim < t.length ? "…" : "");
}

function slug(v) {
  return String(v || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function slugEdicao(categoria, numero) {
  return `ed-${String(categoria || "").toLowerCase()}-${slug(numero)}`;
}

function slugSessao(r) {
  const data = String(r.data || "").slice(0, 10);
  const num = String(parseInt(r.numero, 10) || 0).padStart(3, "0");
  return `${data}-${slug(r.tipo)}-${num}`;
}

function dataBr(iso) {
  const d = String(iso || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : d;
}

const TIPO_LABEL = {
  lei_organica: "Lei Orgânica",
  codigo_posturas: "Código de Posturas",
  decreto_legislativo: "Decreto Legislativo",
  resolucao: "Resolução",
  portaria: "Portaria",
  lei_ordinaria: "Lei Ordinária",
  regimento_interno: "Regimento Interno",
};

const TIPOS_BUSCA = ["norma", "sessao", "proposicao", "diario"];

export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  const q = cleanWs(url.searchParams.get("q") || "").slice(0, 100);
  const tipoParam = (url.searchParams.get("tipo") || "").trim().toLowerCase();
  const tipo = TIPOS_BUSCA.includes(tipoParam) ? tipoParam : "";
  const anoParam = (url.searchParams.get("ano") || "").trim();
  const ano = /^\d{4}$/.test(anoParam) ? anoParam : "";
  if (q.length < 2) return json({ q, total: 0, itens: [] });
  const alvo = padraoBusca(q);
  if (!alvo) return json({ q, total: 0, itens: [] });

  const itens = [];
  const quer = (t) => !tipo || tipo === t;

  try {
    if (quer("norma")) {
      let sqlPartes = `SELECT p.id AS parte_id, p.texto, d.id AS dispositivo_id, d.rotulo, d.norma_id,
              n.numero, n.tipo, n.data, n.ementa
         FROM dispositivo_partes p
         JOIN dispositivos d ON d.id = p.dispositivo_id
         JOIN normas n ON n.id = d.norma_id
        WHERE p.texto LIKE ? ESCAPE '\\'`;
      const argsPartes = [alvo];
      if (ano) {
        sqlPartes += " AND substr(n.data, 1, 4) = ?";
        argsPartes.push(ano);
      }
      sqlPartes += " ORDER BY n.data DESC, d.ordem LIMIT ?";
      argsPartes.push(LIMITE_PARTES);
      const partes = await env.DB.prepare(sqlPartes).bind(...argsPartes).all();
      for (const r of partes.results || []) {
        itens.push({
          grupo: "Leis e normas",
          titulo: `${TIPO_LABEL[r.tipo] || r.tipo || "Norma"} ${r.numero || ""} — ${r.rotulo || ""}`.trim(),
          sub: `${cleanWs(r.ementa).slice(0, 120)}`,
          trecho: trecho(r.texto, q),
          url: `/normas/${String(r.norma_id || "").toLowerCase()}/#disp-${r.dispositivo_id}`,
        });
      }

      let sqlNormas = `SELECT id, numero, tipo, data, ementa
         FROM normas
        WHERE (ementa LIKE ? ESCAPE '\\' OR numero LIKE ? ESCAPE '\\')`;
      const argsNormas = [alvo, alvo];
      if (ano) {
        sqlNormas += " AND substr(data, 1, 4) = ?";
        argsNormas.push(ano);
      }
      sqlNormas += " ORDER BY data DESC LIMIT ?";
      argsNormas.push(LIMITE_NORMAS);
      const normas = await env.DB.prepare(sqlNormas).bind(...argsNormas).all();
      for (const r of normas.results || []) {
        const ja = itens.some((x) => x.url === `/normas/${String(r.id).toLowerCase()}/`);
        if (ja) continue;
        itens.push({
          grupo: "Leis e normas",
          titulo: `${TIPO_LABEL[r.tipo] || r.tipo || "Norma"} ${r.numero || ""}`.trim(),
          sub: cleanWs(r.ementa).slice(0, 140),
          trecho: "",
          url: `/normas/${String(r.id || "").toLowerCase()}/`,
        });
      }
    }

    if (quer("proposicao")) {
      let sql = `SELECT identificacao, tipo, ano, situacao, ementa
         FROM proposicoes
        WHERE (ementa LIKE ? ESCAPE '\\' OR identificacao LIKE ? ESCAPE '\\' OR numero LIKE ? ESCAPE '\\')`;
      const args = [alvo, alvo, alvo];
      if (ano) {
        sql += " AND ano = ?";
        args.push(ano);
      }
      sql += " ORDER BY CAST(ano AS INTEGER) DESC, id DESC LIMIT ?";
      args.push(LIMITE_PROPS);
      const props = await env.DB.prepare(sql).bind(...args).all();
      for (const r of props.results || []) {
        itens.push({
          grupo: "Proposições",
          titulo: cleanWs(r.identificacao) || "Proposição",
          sub: cleanWs(r.ementa).slice(0, 140),
          trecho: "",
          url: `/proposicoes/${slug(r.identificacao)}/`,
        });
      }
    }

    if (quer("sessao")) {
      let sql = `SELECT DISTINCT s.numero, s.tipo, s.data
         FROM sessao s
         JOIN pauta_ocorrencia po ON po.sessao_id = s.id
         JOIN materia m ON m.id = po.materia_id
         LEFT JOIN materia_proposicao mp ON mp.materia_id = m.id
         LEFT JOIN proposicoes p ON p.id = mp.proposicao_id
        WHERE (p.ementa LIKE ? ESCAPE '\\' OR m.ementa LIKE ? ESCAPE '\\' OR p.identificacao LIKE ? ESCAPE '\\')`;
      const args = [alvo, alvo, alvo];
      if (ano) {
        sql += " AND substr(s.data, 1, 4) = ?";
        args.push(ano);
      }
      sql += " ORDER BY s.data DESC LIMIT ?";
      args.push(LIMITE_SESSOES);
      const sessoes = await env.DB.prepare(sql).bind(...args).all();
      for (const r of sessoes.results || []) {
        itens.push({
          grupo: "Sessões da Câmara",
          titulo: `Sessão ${cleanWs(r.tipo)} ${r.numero}/${String(r.data || "").slice(0, 4)}`,
          sub: dataBr(r.data),
          trecho: "",
          url: `/sessoes/${slugSessao(r)}/`,
        });
      }
    }

    if (quer("diario")) {
      let sql = `SELECT a.id, a.ordem, a.tipo, a.titulo, a.numero_ato, a.texto,
              e.categoria, e.numero AS edicao_numero, e.data
         FROM diario_ato a
         JOIN diario_edicao e ON e.id = a.edicao_id
        WHERE (a.titulo LIKE ? ESCAPE '\\' OR a.texto LIKE ? ESCAPE '\\' OR a.numero_ato LIKE ? ESCAPE '\\')`;
      const args = [alvo, alvo, alvo];
      if (ano) {
        sql += " AND substr(e.data, 1, 4) = ?";
        args.push(ano);
      }
      sql += " ORDER BY e.data DESC, a.ordem LIMIT ?";
      args.push(LIMITE_DIARIO);
      const diario = await env.DB.prepare(sql).bind(...args).all();
      for (const r of diario.results || []) {
        itens.push({
          grupo: "Diário Oficial",
          titulo: `${cleanWs(r.titulo) || r.tipo || "Ato"} — Diário nº ${r.edicao_numero}`,
          sub: `${r.tipo || "Ato"}${r.numero_ato ? " · " + r.numero_ato : ""} · ${dataBr(r.data)}`,
          trecho: trecho(r.texto, q),
          url: `/diario/${slugEdicao(r.categoria, r.edicao_numero)}/#ato-${r.ordem || 0}`,
        });
      }
    }
  } catch (e) {
    return json({ q, total: 0, itens: [], erro: "Falha ao consultar a base." }, 500);
  }

  return json({ q, tipo, ano, total: itens.length, itens });
}
