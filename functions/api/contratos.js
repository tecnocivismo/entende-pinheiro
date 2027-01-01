// Contratos da Prefeitura de Pinheiro lidos direto do D1 (pinheiro-dados).
// Tabela transparencia_contratos: uma linha por contrato do CSV oficial do
// Portal da Transparência da Prefeitura, coletado em 01/01/2027.

const LIMITE = 60;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=300",
      "x-content-type-options": "nosniff",
    },
  });
}

function clean(v, max) {
  return String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, max);
}

function padraoBusca(q) {
  const limpo = String(q)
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

export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  const q = clean(url.searchParams.get("q"), 80);
  const anoParam = clean(url.searchParams.get("ano"), 4);
  const ano = /^\d{4}$/.test(anoParam) ? anoParam : "";
  const vista = (url.searchParams.get("vista") || "fornecedores").toLowerCase() === "contratos" ? "contratos" : "fornecedores";

  const where = [];
  const args = [];
  if (ano) {
    where.push("exercicio = ?");
    args.push(Number(ano));
  }
  const alvo = q ? padraoBusca(q) : "";
  if (alvo) {
    where.push("(fornecedor LIKE ? ESCAPE '\\' OR cnpj_fornecedor LIKE ? ESCAPE '\\' OR numero_contrato LIKE ? ESCAPE '\\' OR objeto LIKE ? ESCAPE '\\')");
    args.push(alvo, alvo, alvo, alvo);
  }
  const wsql = where.length ? " WHERE " + where.join(" AND ") : "";

  try {
    const total = await env.DB.prepare(
      "SELECT count(*) AS n, coalesce(round(sum(valor), 2), 0) AS soma FROM transparencia_contratos" + wsql
    ).bind(...args).first();
    const nforn = await env.DB.prepare(
      "SELECT count(*) AS n FROM (SELECT DISTINCT cnpj_fornecedor FROM transparencia_contratos" + wsql + ")"
    ).bind(...args).first();
    const anos = await env.DB.prepare(
      "SELECT exercicio, count(*) AS n, round(sum(valor), 2) AS soma FROM transparencia_contratos GROUP BY exercicio ORDER BY exercicio"
    ).all();

    let itens = [];
    if (vista === "fornecedores") {
      const r = await env.DB.prepare(
        "SELECT fornecedor, cnpj_fornecedor, count(*) AS n, round(sum(valor), 2) AS soma, " +
          "min(data_assinatura) AS primeiro, max(data_assinatura) AS ultimo " +
          "FROM transparencia_contratos" + wsql +
          " GROUP BY fornecedor, cnpj_fornecedor ORDER BY soma DESC LIMIT ?"
      ).bind(...args, LIMITE).all();
      itens = r.results || [];
    } else {
      const r = await env.DB.prepare(
        "SELECT sequencial, exercicio, numero_contrato, data_assinatura, inicio_vigencia, fim_vigencia, " +
          "objeto, valor, cnpj_fornecedor, fornecedor, url_detalhe " +
          "FROM transparencia_contratos" + wsql +
          " ORDER BY data_assinatura DESC, valor DESC LIMIT ?"
      ).bind(...args, LIMITE).all();
      itens = r.results || [];
    }

    return json({
      q,
      ano,
      vista,
      total: { n: total ? total.n : 0, soma: total ? total.soma : 0 },
      fornecedores: nforn ? nforn.n : 0,
      anos: (anos.results || []).map((a) => ({ ano: a.exercicio, n: a.n, soma: a.soma })),
      itens,
    });
  } catch (e) {
    return json({ erro: "Falha ao consultar a base." }, 500);
  }
}
