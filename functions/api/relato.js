// Recebe relatos de problemas do site (/problemas/relatar/) e grava na tabela
// mapa_problemas do D1 (pinheiro-dados) com status "a revisar" e publicado = 0.
// O relato só aparece na lista pública depois de aprovado manualmente.

const MAX_BODY = 1500000;
const MAX_FOTO = 900000;
const MAX_DESC = 1500;
const MAX_BAIRRO = 80;
const MAX_NOME = 80;
const LIMITE_ENVIOS = 3; // por IP a cada 10 minutos
const JANELA_MIN = 10;

const TIPOS = {
  buraco: "Buraco",
  lixo: "Lixo",
  iluminacao: "Iluminação",
  agua: "Água",
  esgoto: "Esgoto",
  outro: "Outros",
};

const FOTO_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=\s]+$/;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

function cleanWs(v) {
  return String(v == null ? "" : v).replace(/\s+/g, " ").trim();
}

function cleanText(v) {
  return String(v == null ? "" : v)
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function hojeFortaleza() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Fortaleza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

async function hashIp(ip) {
  const data = new TextEncoder().encode(ip);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function b64(bytes) {
  let s = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(s);
}

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: { allow: "POST, OPTIONS", "x-content-type-options": "nosniff" },
    });
  }
  if (request.method !== "POST") {
    return json({ ok: false, error: "Método não permitido." }, 405);
  }
  if (!env || !env.DB) {
    return json({ ok: false, error: "O envio está fora do ar agora. Tente de novo daqui a pouco." }, 503);
  }

  const ct = (request.headers.get("content-type") || "").toLowerCase();
  let body = {};
  let foto = "";

  try {
    if (ct.includes("application/json")) {
      const raw = await request.text();
      if (raw.length > MAX_BODY) {
        return json({ ok: false, error: "A foto é grande demais. Escolha uma menor." }, 413);
      }
      body = JSON.parse(raw);
      foto = typeof body.foto === "string" ? body.foto.trim() : "";
    } else if (ct.includes("application/x-www-form-urlencoded")) {
      const raw = await request.text();
      if (raw.length > MAX_BODY) {
        return json({ ok: false, error: "Envio grande demais." }, 413);
      }
      body = Object.fromEntries(new URLSearchParams(raw));
    } else if (ct.includes("multipart/form-data")) {
      const form = await request.formData();
      for (const [k, v] of form.entries()) {
        if (k === "foto") {
          if (v && typeof v === "object" && v.size > 0) {
            if (v.size > 1000000) {
              return json({ ok: false, error: "A foto é grande demais. Escolha uma menor." }, 413);
            }
            const bytes = new Uint8Array(await v.arrayBuffer());
            const mime =
              v.type === "image/png" ? "image/png" : v.type === "image/webp" ? "image/webp" : "image/jpeg";
            foto = `data:${mime};base64,${b64(bytes)}`;
          }
        } else if (typeof v === "string") {
          body[k] = v;
        }
      }
    } else {
      return json({ ok: false, error: "Formato inválido." }, 415);
    }
  } catch (_) {
    return json({ ok: false, error: "Não foi possível ler os dados." }, 400);
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ ok: false, error: "Dados inválidos." }, 400);
  }

  // Campo-isca: robôs preenchem, pessoas não veem.
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return json({ ok: true });
  }

  const tipo = cleanWs(body.tipo).toLowerCase();
  if (!TIPOS[tipo]) {
    return json({ ok: false, error: "Escolha o tipo de problema." }, 400);
  }
  const bairro = cleanWs(body.bairro);
  if (bairro.length < 2 || bairro.length > MAX_BAIRRO) {
    return json({ ok: false, error: "Informe o bairro." }, 400);
  }
  const descricao = cleanText(body.descricao);
  if (descricao.length < 10) {
    return json({ ok: false, error: "Descreva o problema com um pouco mais de detalhe." }, 400);
  }
  if (descricao.length > MAX_DESC) {
    return json({ ok: false, error: `A descrição pode ter no máximo ${MAX_DESC} caracteres.` }, 400);
  }
  const nome = cleanWs(body.nome).slice(0, MAX_NOME) || null;

  if (foto) {
    if (foto.length > MAX_FOTO) {
      return json({ ok: false, error: "A foto é grande demais. Escolha uma menor." }, 413);
    }
    if (!FOTO_RE.test(foto)) {
      return json({ ok: false, error: "A foto precisa ser uma imagem JPEG, PNG ou WebP." }, 400);
    }
  }

  try {
    const ip = request.headers.get("cf-connecting-ip") || "";
    const ipHash = ip ? await hashIp(ip) : null;

    if (ipHash) {
      const r = await env.DB.prepare(
        "SELECT count(*) AS n FROM mapa_problemas WHERE ip_hash = ? AND criado_em >= datetime('now', ?)"
      )
        .bind(ipHash, `-${JANELA_MIN} minutes`)
        .first();
      if (r && Number(r.n) >= LIMITE_ENVIOS) {
        return json(
          { ok: false, error: "Muitos envios em pouco tempo. Espere alguns minutos e tente de novo." },
          429
        );
      }
    }

    const maxRow = await env.DB.prepare(
      "SELECT COALESCE(MAX(CAST(substr(codigo, 4) AS INTEGER)), 0) AS n FROM mapa_problemas WHERE codigo LIKE 'MC-%'"
    ).first();
    const codigo = "MC-" + String((Number(maxRow && maxRow.n) || 0) + 1).padStart(4, "0");

    let titulo = descricao.split("\n")[0].trim();
    if (titulo.length > 90) {
      titulo = titulo.slice(0, 89).replace(/\s+\S*$/, "").replace(/[ ,;:.]$/, "") + "…";
    }
    if (!titulo) titulo = `${TIPOS[tipo]} em ${bairro}`;

    await env.DB.prepare(
      `INSERT INTO mapa_problemas
         (codigo, titulo, descricao, categoria, bairro, status, data_relato, publicado, nome, foto, ip_hash, origem)
       VALUES (?, ?, ?, ?, ?, 'a revisar', ?, 0, ?, ?, ?, 'site')`
    )
      .bind(
        codigo,
        titulo,
        descricao,
        TIPOS[tipo],
        bairro,
        hojeFortaleza(),
        nome,
        foto || null,
        ipHash
      )
      .run();

    return json({
      ok: true,
      mensagem: "Relato recebido. Ele será revisado antes de aparecer na lista.",
    });
  } catch (_) {
    return json(
      { ok: false, error: "Não foi possível enviar agora. Tente de novo daqui a pouco." },
      500
    );
  }
}
