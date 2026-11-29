const assert = require("node:assert/strict");
const { test } = require("node:test");
const { sendResetEmail } = require("../dist/auth/mail");

test("envia a recuperação pelo Resend e sinaliza uma rejeição do provedor", async (context) => {
  const originalKey = process.env.RESEND_API_KEY;
  const originalFrom = process.env.MAIL_FROM;
  context.after(() => {
    if (originalKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = originalKey;
    if (originalFrom === undefined) delete process.env.MAIL_FROM;
    else process.env.MAIL_FROM = originalFrom;
  });
  process.env.RESEND_API_KEY = "chave-simulada";
  process.env.MAIL_FROM = "CarciControl <acesso@example.test>";
  const send = context.mock.method(globalThis, "fetch", async () => new Response(null, { status: 200 }));
  const message = { email: "operador@example.test", url: "https://app.example.test/redefinir-senha#token=teste" };

  await sendResetEmail(message);
  const [url, options] = send.mock.calls[0].arguments;
  const payload = JSON.parse(options.body);
  assert.equal(url, "https://api.resend.com/emails");
  assert.equal(options.method, "POST");
  assert.equal(options.headers.Authorization, "Bearer chave-simulada");
  assert.equal(payload.from, process.env.MAIL_FROM);
  assert.deepEqual(payload.to, [message.email]);
  assert.ok(payload.text.includes(message.url));

  send.mock.mockImplementation(async () => new Response(null, { status: 403 }));
  await assert.rejects(sendResetEmail(message), /Resend retornou HTTP 403/);
});
