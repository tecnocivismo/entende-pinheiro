const RESEND_CONTACTS = "https://api.resend.com/contacts";
const RESEND_EVENTS = "https://api.resend.com/events/send";
const WELCOME_EVENT = "newsletter.inscrito";
const DEFAULT_SEGMENT_ID = "747b5883-0023-471e-83c1-ddd20d4a4a3d";
const MAX_BODY = 4096;
const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;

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

// Dispara o e-mail de boas-vindas (automação no Resend). É cortesia:
// se falhar, a inscrição continua valendo.
async function notifyWelcome(key, email) {
  try {
    const opts = {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ event: WELCOME_EVENT, email }),
    };
    if (typeof AbortSignal !== "undefined" && AbortSignal.timeout) {
      opts.signal = AbortSignal.timeout(10000);
    }
    await fetch(RESEND_EVENTS, opts);
  } catch (_) {}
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

  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return json({ ok: false, error: "Envie os dados como JSON." }, 415);
  }

  let raw;
  try {
    raw = await request.text();
  } catch (_) {
    return json({ ok: false, error: "Não foi possível ler os dados." }, 400);
  }
  if (typeof raw !== "string" || raw.length > MAX_BODY) {
    return json({ ok: false, error: "Requisição inválida." }, 413);
  }

  let body;
  try {
    body = JSON.parse(raw);
  } catch (_) {
    return json({ ok: false, error: "Dados inválidos." }, 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ ok: false, error: "Dados inválidos." }, 400);
  }

  // Campo-isca: robôs preenchem, pessoas não veem.
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return json({ ok: true });
  }

  if (typeof body.email !== "string") {
    return json({ ok: false, error: "Digite seu e-mail." }, 400);
  }
  const email = body.email.trim().toLowerCase();
  if (email.length < 6 || email.length > 320 || !EMAIL_RE.test(email)) {
    return json({ ok: false, error: "Confira o e-mail e tente de novo." }, 400);
  }

  const key = env && env.RESEND_API_KEY;
  if (!key) {
    return json(
      { ok: false, error: "A inscrição está fora do ar agora. Tente de novo daqui a pouco." },
      503
    );
  }
  const segmentId = (env && env.RESEND_SEGMENT_ID) || DEFAULT_SEGMENT_ID;

  let res;
  try {
    const opts = {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        email,
        unsubscribed: false,
        segments: [{ id: segmentId }],
      }),
    };
    if (typeof AbortSignal !== "undefined" && AbortSignal.timeout) {
      opts.signal = AbortSignal.timeout(10000);
    }
    res = await fetch(RESEND_CONTACTS, opts);
  } catch (_) {
    return json(
      { ok: false, error: "A inscrição está fora do ar agora. Tente de novo daqui a pouco.", code: "network" },
      502
    );
  }

  if (res.ok) {
    await notifyWelcome(key, email);
    return json({ ok: true });
  }

  let detail = "";
  try {
    detail = await res.text();
  } catch (_) {}

  if (res.status === 409 || ((res.status === 400 || res.status === 422) && /already[\s_-]?exists|contact already/i.test(detail))) {
    return json({ ok: true });
  }
  if (res.status === 429) {
    return json(
      { ok: false, error: "Muitos pedidos em pouco tempo. Espere alguns minutos e tente de novo." },
      429
    );
  }
  return json(
    { ok: false, error: "A inscrição está fora do ar agora. Tente de novo daqui a pouco.", code: res.status },
    502
  );
}
