"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import ui from "../../components/workspace-screen.module.css";
import { getTodayDateOnly } from "../../lib/tasks";
import { categories, changeMonth, daysIn, installments, monthly, shiftAmount, type CopyCommand, type Entry } from "./model";
import { dateLabel, Editor, hours, money, periodLabel, primary, type Edit, type Save } from "./editor";
import s from "./styles.module.css";

const tabs = ["Comprobantes", "Horas", "Licencias", "Cuotas"] as const;
const sum = (rows: { amount: number }[]) => rows.reduce((n, item) => n + item.amount, 0);
type Invite = { id: string; token: string };
const portal = "/api/elita/portal";

async function result(response: Response) {
  const json = await response.json();
  if (!response.ok) throw new Error(json.error || "No se pudo completar la operación.");
  return json;
}

function message(error: unknown) {
  return error instanceof Error ? error.message : "No se pudo conectar. Volvé a intentar.";
}

export default function ElitaScreen({ owner }: { owner?: string }) {
  const [rows, setRows] = useState<Entry[]>([]);
  const [storage, setStorage] = useState<"s3" | "pocketbase" | "invalid">();
  const [copying, setCopying] = useState(false);
  const [selected, select] = useState("");
  const [today, setToday] = useState("");
  const [month, setMonth] = useState("");
  const [tab, setTab] = useState<typeof tabs[number]>("Comprobantes");
  const [edit, setEdit] = useState<Edit>();
  const [invite, setInvite] = useState<Invite>();
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState(false);
  const endpoint = owner ? "/api/elita" : portal;
  const headers = useCallback((key?: string): Record<string,string> => owner ?
    { "X-Workspace-Owner": owner } : { "X-Elita-Person": key || "" }, [owner]);

  const load = useCallback(async (key?: string) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(endpoint, { headers: headers(key), cache: "no-store" });
      if (!owner && !response.ok) { setLoaded(false); setRows([]); }
      const data = await result(response);
      setRows(data.rows);
      if (owner) setStorage(data.storage);
      setLoaded(true);
    } catch (reason) { setError(message(reason)); }
    finally { setBusy(false); }
  }, [owner, endpoint, headers]);

  useEffect(() => {
    function initialize() {
      const date = getTodayDateOnly();
      setToday(date);
      setMonth(date.slice(0, 7));
      if (owner) { void load(); return; }
      const match = /^#([a-zA-Z0-9]{15})\.([a-zA-Z0-9_-]{43})$/.exec(location.hash);
      setInvite(match ? { id: match[1], token: match[2] } : undefined);
    }
    initialize();
    function changed() { location.reload(); }
    if (!owner) window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, [owner, load]);

  useEffect(() => {
    if (owner || !loaded || !invite) return;
    // Restore the locked screen when the session expires and re-check access when returning to the portal.
    const timeout = window.setTimeout(() => {
      setRows([]);
      setLoaded(false);
      setError("Ingresá nuevamente para ver tu legajo.");
    }, 8 * 60 * 60 * 1000);
    function checkAccess() {
      if (document.visibilityState === "visible") void load(invite?.id);
    }
    document.addEventListener("visibilitychange", checkAccess);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", checkAccess);
    };
  }, [owner, loaded, invite, load]);

  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const dni = new FormData(e.currentTarget).get("dni");
    setBusy(true);
    setError("");
    try {
      await result(await fetch(portal, { method: "POST", headers: { ...headers(invite?.id), "Content-Type": "application/json" },
        body: JSON.stringify({ ...invite, dni }) }));
      await load(invite?.id);
    } catch (reason) { setError(message(reason)); }
    finally { setBusy(false); }
  }

  async function logout() {
    setBusy(true);
    try {
      const response = await fetch(portal, { method: "DELETE", headers: headers(invite?.id) });
      if (!response.ok) throw new Error();
      setError("");
    } catch { setError("No se pudo cerrar la sesión en el servidor. Cerrá el navegador."); }
    finally { setRows([]); setLoaded(false); setBusy(false); }
  }

  async function save(command: Save | CopyCommand, file?: File) {
    const body = new FormData();
    body.set("command", JSON.stringify(command));
    if (file) body.set("file", file);
    const data = await result(await fetch(endpoint, { method: "POST", headers: headers(), body }));
    const next: Entry | undefined = data.entry;
    setRows(previous => next ? [...previous.filter(r => r.id !== next.id), next] : previous.filter(r => r.id !== data.removed));
    setError(data.warning || "");
    if (command.action === "copy") return;
    if (next?.kind === "person") select(next.id);
    if (next?.kind === "document") { setMonth(next.month); setTab("Comprobantes"); }
    if (next?.kind === "shift") setMonth(next.date.slice(0,7));
    if (next?.kind === "leave") setMonth(next.start.slice(0,7));
    if (next?.kind === "purchase" && edit?.kind !== "return") setMonth(next.first);
    return data.link ? location.origin + "/mi-legajo#" + data.link : undefined;
  }

  async function download(row: Entry) {
    setError("");
    try {
      const response = await fetch(endpoint + "?file=" + row.id, { headers: headers(invite?.id), cache: "no-store" });
      if (!response.ok) {
        if (response.status === 401 && !owner) { setRows([]); setLoaded(false); }
        throw new Error("No se pudo descargar. Revisá tu acceso.");
      }
      const anchor = document.createElement("a");
      anchor.href = URL.createObjectURL(await response.blob());
      anchor.download = row.filename;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(anchor.href), 30000);
    } catch (reason) { setError(message(reason)); }
  }

  if (!owner && !loaded) return <main className={ui.screen + " " + s.login}>
    <form className={s.welcome + " " + s.fields} onSubmit={login}>
      <span className={s.kicker}>Epixodo · Personal al cuidado de Elita</span>
      <h1>Mi legajo</h1>
      {invite ? <>
        <p className={s.dim}>Consultá tus pagos, descargá tus comprobantes y revisá el detalle de cada mes.</p>
        <label>Número de DNI<input autoComplete="off" inputMode="numeric" name="dni" required maxLength={16} placeholder="Sin puntos" /></label>
        <button className={primary} disabled={busy}>{busy ? "Ingresando…" : "Ingresar"}</button>
        <p className={s.dim}>Tu enlace es personal. No lo compartas.</p>
      </> : <p>{today ? "Abrí el enlace privado que te compartieron para acceder a tu información." : "Cargando…"}</p>}
      {error && <p role="alert" className={s.warning}>{error}</p>}
    </form>
  </main>;

  const pending = rows.filter(r => r.kind === "document" && r.storage === "pocketbase");
  async function copyFiles() {
    if (busy || copying || !owner || !window.confirm("¿Copiar los comprobantes de todas tus fichas a IDrive e2? Los originales se conservarán en PocketBase.")) return;
    setCopying(true);
    try {
      for (const { id, revision } of pending) await save({ action: "copy", id, revision });
    } catch (reason) { setError(message(reason)); }
    finally { setCopying(false); }
  }

  const people = rows.filter((r): r is Entry<"person"> => r.kind === "person")
    .sort((a,b) => Number(a.archived) - Number(b.archived) || a.name.localeCompare(b.name, "es"));
  const worker = people.find(p => p.id === selected) ?? people[0];
  const data = monthly(rows, worker?.id || "", month);
  const { shifts, documents, leaves, purchases, paid, earned, minutes, outstanding } = data;
  const hourly = worker?.mode === "hourly";
  const due = hourly ? earned - paid : 0;
  const year = month.slice(0,4);
  const leaveDays = (period: string) => leaves.reduce((n,l) => n + daysIn(l,period),0);
  const shownLeaves = leaves.filter(l => history || daysIn(l,month)).sort((a,b) => b.start.localeCompare(a.start));
  const shownPurchases = purchases.filter(p => history || p.date.startsWith(month) ||
    installments(p).some(i => i.month === month || i.returned?.startsWith(month))).sort((a,b) => b.date.localeCompare(a.date));
  const canEdit = !!owner && !worker?.archived;
  function controls(row: Entry) {
    return canEdit && <div className={s.buttons}>
      <button onClick={() => setEdit({ kind: row.kind, row })}>Editar</button>
      <button className={s.remove} onClick={() => setEdit({ kind: "delete", row })}>Eliminar</button>
    </div>;
  }
  const historyButton = <button className={ui.button} onClick={() => setHistory(!history)}>{history ? "Solo este mes" : "Ver historial"}</button>;
  const newTransfer = <button className={primary} onClick={() => setEdit({ kind: "document", category: "transfer" })}>+ Transferencia</button>;
  const hourStats = <div className={s.stats}>
    <div><span>Horas del mes</span><strong>{hours(minutes)}</strong></div>
    <div><span>Por jornadas</span><strong>{money(earned)}</strong></div>
    <div><span>Transferido</span><strong>{money(paid)}</strong></div>
    {hourly && <div><span>{due < 0 ? "Transferido de más" : "Pendiente de pago"}</span><strong>{money(Math.abs(due))}</strong></div>}
  </div>;

  return <main className={ui.screen + " " + s.main}><div className={s.frame}>
    <header className={s.line}>
      <div><p className={s.kicker}>{owner ? "Epixodo · Personal" : "Personal al cuidado de Elita"}</p>
        <h1>{owner ? "Personal al cuidado de Elita" : "Mi legajo"}</h1></div>
      <div className={s.buttons}>
        <button className={ui.button} disabled={busy || copying} onClick={() => void load(invite?.id)}>{busy ? "Cargando…" : "Actualizar"}</button>
        {owner ? loaded && <button className={primary} onClick={() => setEdit({kind:"person"})}>+ Agregar persona</button> :
          <button className={ui.button} onClick={logout}>Salir</button>}
      </div>
    </header>
    {error && <p className={s.warning} role="alert">{error}</p>}
    {owner && loaded && storage === "invalid" && <p role="alert" className={s.warning}>
      Revisá las variables de IDrive e2 en el servidor para poder subir archivos.</p>}
    {owner && loaded && storage === "s3" && pending.length > 0 && <section className={s.line}>
      <p className={s.dim}>Comprobantes anteriores en PocketBase · {pending.length} por copiar entre todas tus fichas</p>
      <button className={ui.button} disabled={busy || copying} onClick={copyFiles}>
        {copying ? "Copiando y verificando…" : "Copiar a IDrive e2"}</button>
    </section>}
    {loaded && !worker && owner && <section className={s.welcome}>
      <h2>Empezá por una persona</h2>
      <p className={s.dim}>Elegí la modalidad mensual o por hora. Desde cada ficha podés guardar los comprobantes y crear un acceso personal de consulta.</p>
      <button className={primary} onClick={() => setEdit({kind:"person"})}>Crear primera ficha</button>
    </section>}
    {worker && <div className={owner ? s.columns : s.single}>
      {owner && <aside className={s.people}>
        <h2>Personal <span>{people.length}</span></h2>
        <div>{people.map(p => <button key={p.id} aria-pressed={p.id === worker.id} onClick={() => {
          select(p.id); setTab("Comprobantes"); setHistory(false); setError("");
        }}>
          <b>{p.name.split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase()}</b>
          <span>{p.name}<small>{p.archived ? "Archivada" : p.mode === "monthly" ? "Mensual" : "Por hora"}</small></span>
        </button>)}</div>
      </aside>}
      <div className={s.detail}>
        <section className={s.identity}>
          <div className={s.line}>
            <div><h2>{worker.name}</h2><p className={s.dim}>{hourly ? "Por hora" : "Mensual con recibo"}
              {hourly && worker.rate ? " · " + money(worker.rate) + " / hora" : ""}{worker.archived && " · Archivada"}</p></div>
            {owner && <div className={s.buttons}>
              <button onClick={() => setEdit({ kind: "person", row: worker })}>Editar ficha</button>
              {!rows.some(r=>r.kind !== "person" && r.person === worker.id) && <button className={s.remove} onClick={() => setEdit({kind:"delete",row:worker})}>Eliminar ficha</button>}
              {!worker.archived && <button className={ui.button} onClick={() => setEdit({kind:"access",row:worker})}>
                {worker.shared ? "Gestionar acceso" : "Dar acceso"}</button>}
            </div>}
          </div>
          {worker.note && <p className={s.dim}>{worker.note}</p>}
          <div className={s.month}>
            <button aria-label="Mes anterior" disabled={month === "1000-01"} onClick={() => setMonth(changeMonth(month,-1))}>‹</button>
            <select aria-label="Mes del legajo" value={month.slice(5)} onChange={e => setMonth(year + "-" + e.target.value)}>
              {Array.from({length:12}, (_,i) => {
                const m = String(i + 1).padStart(2,"0");
                return <option key={m} value={m}>{periodLabel(year + "-" + m).split(" ")[0]}</option>;
              })}
            </select>
            <input aria-label="Año del legajo" type="number" min={1000} max={9999} key={year} defaultValue={year}
              onBlur={e => {
                if (/^[1-9]\d{3}$/.test(e.target.value)) setMonth(e.target.value + month.slice(4));
                else e.target.value = year;
              }}
              onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} />
            <button aria-label="Mes siguiente" disabled={month === "9999-12"} onClick={() => setMonth(changeMonth(month,1))}>›</button>
            <button onClick={() => setMonth(today.slice(0,7))}>Hoy</button>
          </div>
        </section>
        <nav className={s.tabs} aria-label="Secciones del legajo">
          {tabs.map(t => <button key={t} aria-pressed={tab===t} onClick={()=>{setTab(t);setHistory(false);}}>{t}</button>)}
        </nav>
        {tab === "Comprobantes" && <>
          {hourly ? hourStats : <div className={s.stats}>
            <div><span>Transferido</span><strong>{money(paid)}</strong></div>
            <div><span>Archivos del mes</span><strong>{documents.filter(d=>d.filename).length}</strong></div>
            <div><span>Licencia del mes</span><strong>{leaveDays(month)} días</strong></div>
            <div><span>Cuotas del mes sin devolver</span><strong>{money(sum(outstanding.filter(i=>i.month===month)))}</strong></div>
          </div>}
          <div className={s.line}><h2>Comprobantes del mes</h2>{canEdit && newTransfer}</div>
          {owner && storage && storage !== "invalid" && <p className={s.dim}>
            Los adjuntos nuevos se guardan en {storage === "s3" ? "IDrive e2" : "PocketBase"}.</p>}
          {(Object.keys(categories) as (keyof typeof categories)[]).sort((a,b) => hourly ? Number(b==="transfer") - Number(a==="transfer") : 0).map(category => {
            const docs = documents.filter(d => d.category === category).sort((a,b)=>b.date.localeCompare(a.date));
            if (hourly && category !== "transfer" && !docs.length) return null;
            return <section className={s.card} key={category}>
              <div className={s.line}><h3>{categories[category]}</h3>
                {canEdit && category !== "transfer" && <button onClick={()=>setEdit({kind:"document",category})}>+ Adjuntar</button>}
              </div>
              {!docs.length && <p className={s.dim}>Sin registros este mes.</p>}
              {docs.map(d => <div className={s.record} key={d.id}>
                <div className={s.line}><span>{dateLabel(d.date)}</span>{d.amount && <strong>{money(d.amount)}</strong>}</div>
                {d.note && <p>{d.note}</p>}
                {d.filename ? <button className={s.download} onClick={()=>void download(d)}>↓ Descargar · {d.filename}</button> :
                  <p className={s.warning}>Falta adjuntar el archivo.</p>}
                {owner && d.storage && <small className={s.dim}>{d.storage === "s3" ? "IDrive e2" : "PocketBase"}</small>}
                {controls(d)}
              </div>)}
            </section>;
          })}
        </>}
        {tab === "Horas" && <>
          {hourStats}
          <div className={s.line}><h2>Jornadas</h2>{canEdit && <div className={s.buttons}>{newTransfer}
            <button className={ui.button} onClick={()=>setEdit({kind:"shift"})}>+ Cargar horas</button></div>}</div>
          {!shifts.length && <p className={s.dim}>Sin jornadas registradas este mes.</p>}
          {shifts.sort((a,b)=>b.date.localeCompare(a.date)).map(row => <article className={s.card} key={row.id}>
            <div className={s.line}><h3>{dateLabel(row.date)}</h3><strong>{money(shiftAmount(row))}</strong></div>
            <p>{hours(row.minutes)} · {money(row.rate)} por hora</p>
            {row.note && <p>{row.note}</p>}{controls(row)}
          </article>)}
        </>}
        {tab === "Licencias" && <>
          <div className={s.stats}>
            <div><span>Días del mes</span><strong>{leaveDays(month)}</strong></div>
            <div><span>Vacaciones en {year}</span><strong>{leaves.filter(l=>l.type==="Vacaciones").reduce((n,l)=>n+daysIn(l,year),0)} días</strong></div>
            <div><span>Total en {year}</span><strong>{leaveDays(year)} días</strong></div>
          </div>
          <div className={s.line}><h2>{history ? "Todas las licencias" : "Licencias del mes"}</h2><div className={s.buttons}>
            {historyButton}{canEdit && <button className={primary} onClick={()=>setEdit({kind:"leave"})}>+ Licencia</button>}</div></div>
          {!shownLeaves.length && <p className={s.dim}>Sin licencias en este período.</p>}
          {shownLeaves.map(l => <article className={s.card} key={l.id}>
            <div className={s.line}><h3>{l.type}</h3><strong>{daysIn(l)} días corridos</strong></div>
            <p>{dateLabel(l.start)} al {dateLabel(l.end)}</p>{l.note && <p>{l.note}</p>}{controls(l)}
          </article>)}
        </>}
        {tab === "Cuotas" && <>
          <div className={s.stats}>
            <div><span>Cuotas pendientes del mes</span><strong>{money(sum(outstanding.filter(i=>i.month===month)))}</strong></div>
            <div><span>Devuelto en el mes</span><strong>{money(sum(purchases.flatMap(installments).filter(i=>i.returned?.startsWith(month))))}</strong></div>
            <div><span>Total por devolver</span><strong>{money(sum(outstanding))}</strong></div>
          </div>
          <div className={s.line}><h2>{history ? "Todas las compras" : "Compras y cuotas del mes"}</h2><div className={s.buttons}>
            {historyButton}{canEdit && <button className={primary} onClick={()=>setEdit({kind:"purchase"})}>+ Compra</button>}</div></div>
          {!shownPurchases.length && <p className={s.dim}>Sin compras ni cuotas en este período.</p>}
          {shownPurchases.map(p => <article className={s.card} key={p.id}>
            <div className={s.line}><h3>{p.title}</h3><strong>{money(p.total)}</strong></div>
            <p className={s.dim}>{dateLabel(p.date)} · {p.returned.filter(Boolean).length} de {p.count} devueltas</p>
            {p.note && <p>{p.note}</p>}
            {installments(p).map((i,index) => <div key={i.month} className={s.installment} data-current={month===i.month}>
              <div><strong>{index+1}/{p.count} · {periodLabel(i.month)}</strong><p>{money(i.amount)}</p></div>
              <div>{i.returned ? <p className={s.good}>Devuelta el {dateLabel(i.returned)}</p> : <p className={s.dim}>Pendiente</p>}
                {canEdit && <button onClick={()=>setEdit({kind:"return",row:p,index})}>{i.returned ? "Corregir" : "Registrar devolución"}</button>}</div>
            </div>)}
            {controls(p)}
          </article>)}
        </>}
      </div>
    </div>}
    {edit && owner && <Editor edit={edit} person={worker} today={today} month={month} due={due} save={save} close={()=>setEdit(undefined)} />}
  </div></main>;
}
