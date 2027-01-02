const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../functions/api/newsletter.js'), 'utf8')
  .replace('export async function onRequest', 'async function onRequest') +
  '\nglobalThis.__handler = onRequest;';

function load(fetchImpl, env = { RESEND_API_KEY: 're_test' }) {
  const calls = [];
  const context = vm.createContext({
    Response,
    URL,
    JSON,
    fetch: async (url, options) => {
      calls.push({ url: String(url), options });
      if (fetchImpl) return fetchImpl(url, options);
      return new Response(JSON.stringify({ id: 'x' }), { status: 200, headers: { 'content-type': 'application/json' } });
    },
  });
  vm.runInContext(source, context, { filename: 'newsletter.js' });
  return { handler: context.__handler, calls, env };
}

function headers(init = { 'content-type': 'application/json' }) {
  const map = {};
  for (const [k, v] of Object.entries(init)) map[k.toLowerCase()] = v;
  return { get: (name) => map[String(name).toLowerCase()] ?? null };
}

function post(body, extra = {}) {
  return {
    method: 'POST',
    headers: headers(),
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
    ...extra,
  };
}

test('recusa método que não é POST', async () => {
  const { handler, calls } = load();
  const res = await handler({ request: { method: 'GET', headers: headers({}) }, env: { RESEND_API_KEY: 're_test' } });
  assert.equal(res.status, 405);
  assert.equal(calls.length, 0);
});

test('valida e-mail e não chama o Resend quando inválido', async () => {
  const { handler, calls } = load();
  const res = await handler({ request: post({ email: 'não é e-mail' }), env: { RESEND_API_KEY: 're_test' } });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).ok, false);
  assert.equal(calls.length, 0);
});

test('campo-isca preenchido responde ok sem chamar o Resend', async () => {
  const { handler, calls } = load();
  const res = await handler({ request: post({ email: 'pessoa@exemplo.com', website: 'http://spam' }), env: { RESEND_API_KEY: 're_test' } });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);
  assert.equal(calls.length, 0);
});

test('inscreve o e-mail na lista General e dispara o boas-vindas', async () => {
  const { handler, calls } = load();
  const res = await handler({ request: post({ email: ' Pessoa@Exemplo.com ' }), env: { RESEND_API_KEY: 're_test' } });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'https://api.resend.com/contacts');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.headers.authorization, 'Bearer re_test');
  const body = JSON.parse(calls[0].options.body);
  assert.equal(body.email, 'pessoa@exemplo.com');
  assert.equal(body.unsubscribed, false);
  assert.deepEqual(body.segments, [{ id: '747b5883-0023-471e-83c1-ddd20d4a4a3d' }]);
  assert.equal(calls[1].url, 'https://api.resend.com/events/send');
  assert.equal(calls[1].options.method, 'POST');
  assert.equal(calls[1].options.headers.authorization, 'Bearer re_test');
  const ev = JSON.parse(calls[1].options.body);
  assert.equal(ev.event, 'newsletter.inscrito');
  assert.equal(ev.email, 'pessoa@exemplo.com');
});

test('contato já existente conta como inscrição feita e não reenvia boas-vindas', async () => {
  const { handler, calls } = load(async () => new Response('{"message":"contact already exists"}', { status: 409 }));
  const res = await handler({ request: post({ email: 'pessoa@exemplo.com' }), env: { RESEND_API_KEY: 're_test' } });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);
  assert.equal(calls.length, 1);
});

test('falha no evento de boas-vindas não derruba a inscrição', async () => {
  const { handler, calls } = load(async (url) => {
    if (String(url).includes('/events/send')) return new Response('erro', { status: 500 });
    return new Response(JSON.stringify({ id: 'x' }), { status: 201, headers: { 'content-type': 'application/json' } });
  });
  const res = await handler({ request: post({ email: 'pessoa@exemplo.com' }), env: { RESEND_API_KEY: 're_test' } });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);
  assert.equal(calls.length, 2);
});

test('erro do Resend devolve mensagem genérica, sem detalhes internos', async () => {
  const { handler } = load(async () => new Response('{"message":"internal detail"}', { status: 500 }));
  const res = await handler({ request: post({ email: 'pessoa@exemplo.com' }), env: { RESEND_API_KEY: 're_test' } });
  assert.equal(res.status, 502);
  const data = await res.json();
  assert.equal(data.ok, false);
  assert.doesNotMatch(JSON.stringify(data), /internal|Resend/i);
});

test('sem chave configurada avisa que está fora do ar', async () => {
  const { handler, calls } = load(null, {});
  const res = await handler({ request: post({ email: 'pessoa@exemplo.com' }), env: {} });
  assert.equal(res.status, 503);
  assert.equal(calls.length, 0);
});
