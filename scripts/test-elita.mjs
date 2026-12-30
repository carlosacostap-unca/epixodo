import assert from "node:assert/strict";
import { test } from "node:test";
import { daysIn, commandSchema, installments, monthly, parseMoney, validateChange } from "../app/modules/elita/model.ts";
import { newAccess, openSession, checkSession, sessionLifetime, loginSchema } from "../app/modules/elita/portal.ts";
import { listCare, viewer, download } from "../app/modules/elita/store.ts";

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
