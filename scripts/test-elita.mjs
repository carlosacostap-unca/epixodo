import assert from "node:assert/strict";
import { test } from "node:test";
import { daysIn, commandSchema, installments, monthly, parseMoney, validateChange } from "../app/modules/elita/model.ts";
import { newAccess, openSession, checkSession, sessionLifetime, loginSchema } from "../app/modules/elita/portal.ts";
import { changeCare, listCare, viewer, download } from "../app/modules/elita/store.ts";
import { checkedKey, putObject, storageMode } from "../app/modules/elita/storage.ts";

const id = "abcdefghijklmno";
const second = "123456789012345";
const employee = { id, kind: "person", name: "Ejemplo", rate: 500000, mode: "hourly", note: "", archived: false };
const shift = { kind: "shift", person: id, date: "2026-12-12", minutes: 210, rate: 500000, note: "" };
const payment = { kind: "document", person: id, category: "transfer", month: "2026-12", date: "2027-01-02", amount: 800000, note: "" };
const leave = { kind: "leave", person: id, type: "Vacaciones", start: "2026-12-30", end: "2027-01-04", note: "" };
const purchase = { kind: "purchase", title: "Compra", person: id, total: 100001, count: 3, date: "2026-12-01",
  first: "2026-12", returned: ["2026-12-28", null, null], note: "" };
const create = value => ({ action: "create", value });

test("importes locales y pago parcial imputado al mes trabajado", () => {
  assert.equal(parseMoney("5.000,50"), 500050);
  assert.equal(parseMoney("15.99"), 1599);
  assert.equal(parseMoney("-40"), null);
  assert.equal(parseMoney("1e5"), null);
  const rows = [employee, shift, payment, { ...payment, person: second }, { ...payment, category: "social" },
    { ...payment, category: "salary" }, purchase, { ...shift, date: "2027-01-01" }];
  const data = monthly(rows, id, "2026-12");
  assert.equal(data.minutes, 210);
  assert.equal(data.earned, 1750000);
  assert.equal(data.earned - data.paid, 950000);
  assert.equal(monthly(rows, id, "2027-01").paid, 0);
  assert.equal(data.outstanding.length, 2);
});

test("días corridos por mes y año sin solapamientos", () => {
  assert.equal(daysIn(leave),6);
  assert.equal(daysIn(leave,"2026-12"),2);
  assert.equal(daysIn(leave,"2027"),4);
  assert.equal(daysIn(leave,"2027-02"),0);
  assert.equal(daysIn({start:"2028-02-28",end:"2028-03-01"},"2028-02"),2);
  assert.match(validateChange([employee,{ ...leave, id: second }], create(leave), false), /licencia/);
  assert.equal(validateChange([employee,leave], create({ ...leave, start:"2027-01-05",end:"2027-01-06" }), false), undefined);
});

test("la suma de las cuotas respeta los centavos y no descuenta pagos", () => {
  const plan = installments(purchase);
  assert.deepEqual(plan.map(item => item.month), ["2026-12","2027-01","2027-02"]);
  assert.deepEqual(plan.map(item => item.amount),[33334,33334,33333]);
  const rows = [employee, { ...purchase, id: second, revision: "v1" }];
  assert.match(validateChange(rows, {action:"edit",id:second,revision:"v1",value:{...purchase,total:200000}}, false),/devoluciones/);
  assert.match(validateChange(rows, {action:"delete",id:second,revision:"v0"},false),/cambió/);
  assert.match(validateChange(rows, {action:"delete",id,revision:employee.revision},false),/historial/);
});

test("el servidor valida titular, adjuntos y límites", () => {
  for (const value of [shift, leave, purchase, payment]) assert.ok(commandSchema.safeParse(create(value)).success);
  assert.equal(commandSchema.safeParse(create({...shift,owner:"otra"})).success,false);
  assert.match(validateChange([],create(payment),false),/persona/);
  assert.match(validateChange([employee],create({...payment,category:"salary"}),false),/comprobante/);
  assert.match(validateChange([employee],create({...payment,amount:null}),false),/importe/);
  assert.match(validateChange([employee,{...shift,id:second}],create({...shift,minutes:1400}),false),/24 horas/);
  assert.equal(validateChange([employee],create(payment),false),undefined);
});

test("DNI solo con enlace privado, sesión temporal y revocación", async () => {
  const access = await newAccess("12345678");
  const input = loginSchema.parse({id,token:access.token,dni:"12.345.678"});
  assert.equal(await openSession({...input,dni:"12345679"},access),null);
  assert.equal(await openSession({...input,token:"otra"},access),null);
  const now = Date.now();
  const session = await openSession(input,access,now);
  assert.ok(checkSession(session,id,access,now));
  assert.ok(!checkSession(session,second,access,now));
  assert.ok(!checkSession(session,id,access,now + sessionLifetime*1000));
  assert.ok(!checkSession(session,id,await newAccess(input.dni),now));
  assert.ok(!session.includes(access.token));
});

test("solo se entrega el legajo habilitado y se vuelven a verificar las descargas", async () => {
  process.env.POCKETBASE_URL = "https://pb.test";
  process.env.POCKETBASE_ADMIN_TOKEN = "test-only";
  const original = globalThis.fetch;
  const access = await newAccess("87654321");
  const session = await openSession({ id, token: access.token, dni: "87654321" }, access);
  const row = { id, owner: "owner1", person: "", portal: access, data: {...employee}, revision: crypto.randomUUID() };
  delete row.data.id;
  globalThis.fetch = async url => {
    assert.equal(url.origin,"https://pb.test");
    if (url.pathname.endsWith("/elita_records")) return Response.json({
      fields:[{name:"attachment",type:"file",protected:true}],listRule:null,viewRule:null,createRule:null,updateRule:null,deleteRule:null,
    });
    if (url.pathname.endsWith("/"+id)) return Response.json(row);
    const filter = url.searchParams.get("filter");
    assert.ok(filter.includes('owner = "owner1"') && filter.includes('person = "' + id + '"'));
    return Response.json({items:filter.includes(second) ? [] : [row],totalPages:1});
  };
  try {
    assert.equal(await viewer(session,second),null);
    const grant = await viewer(session,id);
    assert.deepEqual(grant,{owner:"owner1",person:id});
    assert.ok(!JSON.stringify(await listCare(grant)).includes(access.token));
    await assert.rejects(download(grant,second),e=>e.status===404);
    row.portal = null;
    assert.equal(await viewer(session,id),null);
  } finally { globalThis.fetch = original; }
});

const settings = {
  ELITA_S3_ENDPOINT: "e2.test", ELITA_S3_REGION: "us-east-1", ELITA_S3_BUCKET: "elita-test",
  ELITA_S3_ACCESS_KEY_ID: "test-id", ELITA_S3_SECRET_ACCESS_KEY: "test-secret",
  POCKETBASE_URL: "https://pb.test", POCKETBASE_ADMIN_TOKEN: "test-only",
};
function configure(t) {
  const previous = { ...process.env };
  const original = globalThis.fetch;
  t.after(() => {
    for (const key of Object.keys(settings)) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
    globalThis.fetch = original;
  });
  Object.assign(process.env, settings);
}

test("IDrive requiere HTTPS, configuración completa y claves privadas del legajo", t => {
  configure(t);
  assert.equal(storageMode(), "s3");
  const key = `personal/${second}/${id}/2026/10/recibos/${crypto.randomUUID()}.pdf`;
  assert.equal(checkedKey(second, id, key), key);
  assert.throws(() => checkedKey(id, id, key));
  assert.throws(() => checkedKey(second, second, key));
  assert.throws(() => checkedKey(second, id, key + "/../otro.pdf"));
  assert.equal(commandSchema.safeParse(create({ ...payment, objectKey: key })).success, false);
  for (const url of ["http://e2.test", "https://e2.test/otro", "https://user@e2.test", "https://e2.test/?key=a"]) {
    process.env.ELITA_S3_ENDPOINT = url;
    assert.equal(storageMode(), "invalid");
  }
  delete process.env.ELITA_S3_ENDPOINT;
  assert.equal(storageMode(), "invalid");
  for (const key of Object.keys(settings)) if (key.startsWith("ELITA_S3_")) delete process.env[key];
  assert.equal(storageMode(), "pocketbase");
});

test("la subida declara los bytes del PDF incluso si Next.js reconstruye el cuerpo como stream", async t => {
  configure(t);
  const file = new File(["%PDF-1.7\n", new Uint8Array([0, 255, 128]), "áé"], "Ejemplo.pdf");
  let sent;
  globalThis.fetch = async request => {
    sent = new Request(request.url, {
      method: request.method, headers: request.headers, body: request.body, duplex: "half",
    });
    return new Response();
  };
  await putObject(second, payment, "pdf", file, false);
  assert.equal(sent.method, "PUT");
  assert.equal(sent.headers.get("content-length"), String(file.size));
  assert.equal(sent.headers.get("content-type"), "application/pdf");
  assert.deepEqual(await sent.arrayBuffer(), await file.arrayBuffer());
});

test("el diagnóstico de la subida solo expone motivos conocidos al titular", async t => {
  configure(t);
  const file = new File(["%PDF-test"], "Ejemplo.pdf");
  const upload = () => putObject(second, payment, "pdf", file, false);
  for (const [status, code] of [[403, "AccessDenied"], [400, "AuthorizationHeaderMalformed"],
    [411, "MissingContentLength"], [403, "SignatureDoesNotMatch"], [403, "UnexpectedSensitiveCode"]]) {
    globalThis.fetch = async () => new Response(
      `<Error><Code>${code}</Code><Message>private-example</Message></Error>`, { status },
    );
    await assert.rejects(upload, e => {
      assert.equal(e.status, 502);
      assert.ok(e.ownerMessage.includes("PUT " + status));
      assert.equal(e.ownerMessage.includes(code), code !== "UnexpectedSensitiveCode");
      assert.ok(!e.message.includes(code));
      assert.ok(!JSON.stringify(e).includes("private-example"));
      return true;
    });
  }
  globalThis.fetch = async () => { throw new TypeError("private-example", { cause: { code: "ENOTFOUND" } }); };
  await assert.rejects(upload, e => e.ownerMessage.includes("DNS") && !e.message.includes("DNS"));
});

test("la migración solo cambia la referencia después de verificar la copia y conserva el original", async t => {
  configure(t);
  const owner = "owner0000000001";
  const grant = { owner, person: id };
  const pdf = "%PDF-1.4\nEjemplo";
  const doc = { id: second, owner, person: id, revision: crypto.randomUUID(), data: payment,
    attachment: "archivo.pdf", filename: "Privado.pdf" };
  const objects = new Map();
  let corrupt = true, rejectWrite = false, denyAccess = false;
  globalThis.fetch = async (url, options) => {
    if (url instanceof Request) {
      const path = new URL(url.url);
      assert.equal(path.origin, "https://e2.test");
      assert.ok(path.pathname.startsWith(`/elita-test/personal/${owner}/${id}/2026/12/transferencias/`));
      assert.ok(!path.pathname.includes("Privado"));
      assert.match(url.headers.get("authorization"), /^AWS4-HMAC-SHA256 Credential=test-id\//);
      assert.equal(url.redirect, "error");
      if (denyAccess) return new Response("provider detail", { status: 403 });
      if (url.method === "PUT") objects.set(path.pathname, await url.text());
      if (url.method === "DELETE") objects.delete(path.pathname);
      if (url.method === "GET") return new Response(corrupt ? "corrupt" : objects.get(path.pathname));
      return new Response();
    }
    assert.equal(url.origin, "https://pb.test");
    if (url.pathname.endsWith("/elita_records")) return Response.json({
      fields:[{name:"attachment",type:"file",protected:true}],listRule:null,viewRule:null,createRule:null,updateRule:null,deleteRule:null,
    });
    if (url.pathname.endsWith("/files/token")) return Response.json({ token: "test" });
    if (url.pathname.endsWith("/archivo.pdf")) return new Response(pdf);
    if (options.method === "PATCH") {
      if (rejectWrite) return Response.json({ data: {} }, { status: 400 });
      Object.assign(doc, JSON.parse(options.body));
      return Response.json(doc);
    }
    return Response.json({ items: [doc], totalPages: 1 });
  };
  const command = { action: "copy", id: second, revision: doc.revision };
  assert.equal(await (await download(grant, second)).text(), pdf);
  await assert.rejects(changeCare(owner, command), e => e.status === 502);
  assert.equal(objects.size, 0);
  assert.equal(doc.data.objectKey, undefined);
  corrupt = false;
  rejectWrite = true;
  await assert.rejects(changeCare(owner, command), /PocketBase 400/);
  assert.equal(objects.size, 0);
  rejectWrite = false;
  const result = await changeCare(owner, command);
  assert.equal(result.entry.storage, "s3");
  assert.equal(objects.size, 1);
  assert.equal(doc.attachment, "archivo.pdf");
  assert.ok(!JSON.stringify(result).includes(doc.data.objectKey));
  assert.equal((await listCare(grant))[0].storage, undefined);
  assert.equal(await (await download(grant, second)).text(), pdf);
  await assert.rejects(changeCare(owner, command), e => e.status === 409);
  denyAccess = true;
  await assert.rejects(download(grant, second), e => e.status === 502 && !e.message.includes("provider detail"));
  delete process.env.ELITA_S3_REGION;
  await assert.rejects(download(grant, second), e => e.status === 503);
});
