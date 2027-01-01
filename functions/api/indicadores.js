// Indicadores de Pinheiro (IBGE 2108603) — porte do Retrato Cidadão e do
// Entende-Contas. Faz só GET para o endereço fixo da Plataforma Municipal,
// sem aceitar parâmetros além de `parte`, e valida o formato da resposta.
// Todo indicador traz a própria fonte, o ano e o período; o site só exibe.

const BASE = "https://plataformamunicipal.com.br/api/v1/municipios/2108603";
const MAX_BODY_BYTES = 2_000_000;

function ehObjeto(v) {
  return Boolean(v) && typeof v === "object" && !Array.isArray(v);
}

const PARTES = {
  "": {
    url: BASE,
    valido: (p) => ehObjeto(p) && ehObjeto(p.indicadores),
  },
  fiscal: {
    url: `${BASE}/fiscal`,
    valido: (p) => ehObjeto(p) && ehObjeto(p.indicadores),
  },
  emendas: {
    url: `${BASE}/emendas`,
    valido: (p) => ehObjeto(p) && Array.isArray(p.parlamentares),
  },
};

function jsonResponse(payload, status, cache = "no-store") {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cache,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function lerCorpo(response) {
  const declarado = Number(response.headers.get("Content-Length"));
  if (Number.isFinite(declarado) && declarado > MAX_BODY_BYTES) {
    throw new Error("Resposta excede o limite");
  }
  if (!response.body) throw new Error("Resposta sem corpo");
  const reader = response.body.getReader();
  const partes = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new Error("Resposta excede o limite");
    }
    partes.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const parte of partes) {
    bytes.set(parte, offset);
    offset += parte.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export async function onRequest({ request }) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        Allow: "GET, OPTIONS",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  }

  if (request.method !== "GET") {
    return jsonResponse({ erro: "Método não permitido" }, 405);
  }

  const url = new URL(request.url);
  for (const chave of url.searchParams.keys()) {
    if (chave !== "parte") {
      return jsonResponse({ erro: "Parâmetros não permitidos" }, 400);
    }
  }
  const parte = (url.searchParams.get("parte") || "").trim().toLowerCase();
  const alvo = PARTES[parte];
  if (!alvo) return jsonResponse({ erro: "Rota não encontrada" }, 404);

  try {
    const response = await fetch(alvo.url, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      return jsonResponse({ erro: "Fonte de dados indisponível" }, 502);
    }
    const tipo = response.headers.get("Content-Type") || "";
    if (!/^application\/(?:json|[a-z0-9.+-]+\+json)(?:\s*;|$)/i.test(tipo)) {
      return jsonResponse({ erro: "Fonte de dados indisponível" }, 502);
    }
    const texto = await lerCorpo(response);
    const payload = JSON.parse(texto);
    if (!alvo.valido(payload)) {
      return jsonResponse({ erro: "Fonte de dados indisponível" }, 502);
    }
    return jsonResponse(payload, 200, "public, max-age=300");
  } catch {
    return jsonResponse({ erro: "Falha ao buscar dados" }, 502);
  }
}
