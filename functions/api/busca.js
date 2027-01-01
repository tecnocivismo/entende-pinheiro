// Busca no site lendo direto do D1 (pinheiro-dados): normas, texto dos
// dispositivos e atos do Diário Oficial. Sem tabela de índice: usa LIKE com
// as vogais trocadas por "_" para casar também as formas acentuadas.

const LIMITE_NORMAS = 10;
const LIMITE_PARTES = 12;
const LIMITE_DIARIO = 20;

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

function slugEdicao(categoria, numero) {
  const limpo = String(numero || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `ed-${String(categoria || "").toLowerCase()}-${limpo}`;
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

export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  const q = cleanWs(url.searchParams.get("q") || "").slice(0, 100);
  if (q.length < 2) return json({ q, total: 0, itens: [] });
  const alvo = padraoBusca(q);
  if (!alvo) return json({ q, total: 0, itens: [] });

  const itens = [];

  try {
    const partes = await env.DB.prepare(
      `SELECT p.id AS parte_id, p.texto, d.id AS dispositivo_id, d.rotulo, d.norma_id,
              n.numero, n.tipo, n.data, n.ementa
         FROM dispositivo_partes p
         JOIN dispositivos d ON d.id = p.dispositivo_id
         JOIN normas n ON n.id = d.norma_id
        WHERE p.texto LIKE ? ESCAPE '\\'
        ORDER BY n.data DESC, d.ordem
        LIMIT ?`
    )
      .bind(alvo, LIMITE_PARTES)
      .all();
    for (const r of partes.results || []) {
      itens.push({
        grupo: "Leis e normas",
        titulo: `${TIPO_LABEL[r.tipo] || r.tipo || "Norma"} ${r.numero || ""} — ${r.rotulo || ""}`.trim(),
        sub: `${cleanWs(r.ementa).slice(0, 120)}`,
        trecho: trecho(r.texto, q),
        url: `/normas/${String(r.norma_id || "").toLowerCase()}/#disp-${r.dispositivo_id}`,
      });
    }

    const normas = await env.DB.prepare(
      `SELECT id, numero, tipo, data, ementa
         FROM normas
        WHERE ementa LIKE ? ESCAPE '\\' OR numero LIKE ? ESCAPE '\\'
        ORDER BY data DESC
        LIMIT ?`
    )
      .bind(alvo, alvo, LIMITE_NORMAS)
      .all();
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

    const diario = await env.DB.prepare(
      `SELECT a.id, a.ordem, a.tipo, a.titulo, a.numero_ato, a.texto,
              e.categoria, e.numero AS edicao_numero, e.data
         FROM diario_ato a
         JOIN diario_edicao e ON e.id = a.edicao_id
        WHERE a.titulo LIKE ? ESCAPE '\\' OR a.texto LIKE ? ESCAPE '\\' OR a.numero_ato LIKE ? ESCAPE '\\'
        ORDER BY e.data DESC, a.ordem
        LIMIT ?`
    )
      .bind(alvo, alvo, alvo, LIMITE_DIARIO)
      .all();
    for (const r of diario.results || []) {
      itens.push({
        grupo: "Diário Oficial",
        titulo: `${cleanWs(r.titulo) || r.tipo || "Ato"} — Diário nº ${r.edicao_numero}`,
        sub: `${r.tipo || "Ato"}${r.numero_ato ? " · " + r.numero_ato : ""} · ${r.data}`,
        trecho: trecho(r.texto, q),
        url: `/diario/${slugEdicao(r.categoria, r.edicao_numero)}/#ato-${r.ordem || 0}`,
      });
    }
  } catch (e) {
    return json({ q, total: 0, itens: [], erro: "Falha ao consultar a base." }, 500);
  }

  return json({ q, total: itens.length, itens });
}
