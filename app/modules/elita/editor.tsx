import { useEffect, useRef, useState, type FormEvent } from "react";
import { categories, commandSchema, installments, leaveTypes, maxFile, parseMoney, values, type Command, type Entry, type Value } from "./model";
import ui from "../../components/workspace-screen.module.css";
import s from "./styles.module.css";

export const money = (minor: number) => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" }).format(minor / 100);
export const dateLabel = (day: string) => day.split("-").reverse().join("/");
export const periodLabel = (month: string) => new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric" }).format(new Date(month + "-01T12:00:00"));
export const hours = (minutes: number) => Math.floor(minutes / 60) + " h" + (minutes % 60 ? " " + minutes % 60 + " min" : "");
const price = (amount?: number | null) => amount ? (amount / 100).toFixed(2).replace(".", ",") : "";
export const primary = ui.button + " " + ui.primary;
export type Edit = { kind: Value["kind"]; category?: keyof typeof categories; row?: Entry }
  | { kind: "access" | "delete"; row: Entry } | { kind: "return"; row: Entry<"purchase">; index: number };
export type Save = Command | { action: "access"; id: string; revision: string; dni: string | null };
const titles = { person: "Persona", document: "Comprobante", leave: "Licencia", purchase: "Compra en cuotas",
  shift: "Jornada", access: "Acceso al legajo", delete: "Eliminar registro", return: "Devolución de cuota" };

export function Editor({ edit, person, month, today, due, close, save }: {
  edit: Edit; person?: Entry<"person">; month: string; today: string; due: number;
  close: () => void; save: (command: Save, file?: File) => Promise<string | undefined>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const row = edit.row;
  const [mode, setMode] = useState(row?.kind === "person" ? row.mode : "monthly");
  const [category, setCategory] = useState(row?.kind === "document" ? row.category :
    edit.kind === "document" && edit.category ? edit.category : "transfer");
  const day = today.startsWith(month) ? today : month + "-01";
  const buy = row?.kind === "purchase" ? row : undefined;
  const fixed = buy?.returned.some(Boolean);
  const document = row?.kind === "document" ? row : undefined;
  const shift = row?.kind === "shift" ? row : undefined;
  const leave = row?.kind === "leave" ? row : undefined;
  const worker = row?.kind === "person" ? row : undefined;
  useEffect(() => { dialog.current?.showModal(); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? "").trim();
    const amount = (name: string, required = true) => {
      const raw = field(name);
      const cents = parseMoney(raw);
      if (!cents && (required || raw)) throw new Error("Ingresá un importe mayor que cero, con hasta dos decimales.");
      return cents;
    };
    const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
    setBusy(true);
    setError("");
    try {
      const id = person?.id ?? "";
      const note = field("note");
      const date = field("date");
      let command: Save;
      let file: File | undefined;
      if (edit.kind === "access") {
        command = { action: "access", id: edit.row.id, revision: edit.row.revision, dni: action === "revoke" ? null : field("dni") };
      } else if (edit.kind === "delete") {
        command = { action: "delete", id: edit.row.id, revision: edit.row.revision };
      } else {
        let value: Value;
        if (edit.kind === "person") {
          value = { kind: "person", name: field("name"), mode, rate: amount("rate", false), archived: data.has("archived"), note };
        } else if (edit.kind === "shift") {
          const minutes = Number(field("hours")) * 60 + Number(field("minutes"));
          if (minutes < 1 || minutes > 1440) throw new Error("Ingresá entre 1 minuto y 24 horas.");
          value = { kind: "shift", person: id, date, minutes, rate: amount("rate")!, note };
        } else if (edit.kind === "document") {
          const upload = data.get("file");
          if (upload instanceof File && upload.size) file = upload;
          if (file && file.size > maxFile) throw new Error("El archivo supera los 10 MB.");
          value = { kind: "document", person: id, category, month: field("month"), date, amount: amount("amount", category === "transfer"), note };
        } else if (edit.kind === "leave") {
          value = { kind: "leave", person: id, type: field("type") as typeof leaveTypes[number], start: field("start"), end: field("end"), note };
        } else if (edit.kind === "purchase") {
          const count = Number(field("count"));
          value = { kind: "purchase", person: id, title: field("title"), date, first: field("first"), count,
            total: amount("total")!, returned: Array.from({ length: count }, (_, i) => buy?.returned[i] ?? null), note };
        } else {
          if (edit.kind !== "return") throw new Error("Revisá el tipo de registro.");
          const previous = values(edit.row);
          if (previous.kind !== "purchase") throw new Error("No se encontró la compra.");
          value = { ...previous, returned: previous.returned.map((paid, i) => i === edit.index ? action === "undo" ? null : date : paid) };
        }
        command = row ? { action: "edit", id: row.id, revision: row.revision, value } : { action: "create", value };
        if (!commandSchema.safeParse(command).success) throw new Error("Revisá las fechas, los importes y los campos obligatorios.");
      }
      const url = await save(command, file);
      if (url) setLink(url);
      else close();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo guardar.");
    } finally { setBusy(false); }
  }

  return <dialog ref={dialog} className={s.dialog} aria-labelledby="editor-title"
    onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
    <div className={s.line}>
      <h2 id="editor-title">{titles[edit.kind]}</h2>
      <button type="button" className={s.icon} disabled={busy} onClick={close} aria-label="Cerrar">×</button>
    </div>
    {edit.kind !== "person" && <p className={s.dim}>{person?.name}</p>}
    {link ? <div className={s.fields}>
      <p>Compartí este enlace únicamente con {person?.name}. Al abrirlo, solo tendrá que ingresar su DNI.</p>
      <label>Enlace privado<input value={link} readOnly onFocus={e => e.target.select()} /></label>
      <p className={s.dim}>Guardalo ahora. Si lo perdés, generá otro para invalidar el anterior.</p>
      <button className={primary} onClick={async () => {
        try { await navigator.clipboard.writeText(link); setCopied(true); } catch { setError("Seleccioná el enlace y copialo manualmente."); }
      }}>{copied ? "Copiado" : "Copiar enlace"}</button>
      <button className={ui.button} onClick={close}>Listo</button>
      {error && <p role="alert">{error}</p>}
    </div> : <form onSubmit={submit}><fieldset disabled={busy} className={s.fields}>
      {edit.kind === "access" && <>
        <p>Podrá consultar su legajo por mes y descargar sus archivos. Las notas también serán visibles.</p>
        <label>DNI de la persona<input name="dni" inputMode="numeric" pattern="[0-9]{7,8}" placeholder="7 u 8 dígitos sin puntos" required autoComplete="off" /></label>
        {row?.shared && <p className={s.warning}>Generar otro enlace o revocar el acceso invalida el enlace anterior y sus sesiones.</p>}
      </>}
      {edit.kind === "delete" && <p>¿Querés eliminar este registro{row?.filename ? " y su archivo" : ""}? No se puede deshacer.</p>}
      {edit.kind === "person" && <>
        <label>Nombre y apellido<input name="name" required maxLength={120} defaultValue={worker?.name} /></label>
        <label>Modalidad<select value={mode} onChange={e => setMode(e.target.value as typeof mode)}>
          <option value="monthly">Mensual con recibo</option><option value="hourly">Por hora</option>
        </select></label>
        {mode === "hourly" && <label>Tarifa habitual por hora ($)<input name="rate" inputMode="decimal" placeholder="Opcional" defaultValue={price(worker?.rate)} /></label>}
        {worker && <label className={s.inline}><input type="checkbox" name="archived" defaultChecked={worker.archived} />Archivar y revocar el acceso al legajo</label>}
      </>}
      {edit.kind === "document" && <>
        <label>Tipo de comprobante<select value={category} onChange={e => setCategory(e.target.value as typeof category)}>
          {Object.entries(categories).map(([key, text]) => <option value={key} key={key}>{text}</option>)}
        </select></label>
        <div className={s.two}>
          <label>Mes al que corresponde<input type="month" name="month" required defaultValue={document?.month ?? month} /></label>
          <label>Fecha del comprobante<input type="date" name="date" required defaultValue={document?.date ?? today} /></label>
        </div>
        <label>Importe ($){category !== "transfer" && " · opcional"}<input name="amount" inputMode="decimal" required={category === "transfer"}
          defaultValue={price(document?.amount ?? (!row && category === "transfer" && due > 0 ? due : null))} /></label>
        <label>{row?.filename ? "Reemplazar archivo" : "Archivo"}<input type="file" name="file" accept=".pdf,.jpg,.jpeg,.png,.webp"
          required={!row?.filename && category !== "transfer"} /></label>
        <p className={s.dim}>{row?.filename ? "Actual · " + row.filename + ". " : ""}PDF, JPG, PNG o WebP de hasta 10 MB.
          {category === "transfer" && " Podés adjuntar el comprobante más adelante."}</p>
      </>}
      {edit.kind === "shift" && <>
        <label>Fecha de la jornada<input type="date" name="date" required defaultValue={shift?.date ?? day} /></label>
        <div className={s.two}>
          <label>Horas<input type="number" name="hours" min={0} max={24} defaultValue={Math.floor((shift?.minutes ?? 0)/60)} required /></label>
          <label>Minutos<input type="number" name="minutes" min={0} max={59} defaultValue={(shift?.minutes ?? 0)%60} required /></label>
        </div>
        <label>Tarifa de esta jornada por hora ($)<input name="rate" inputMode="decimal" required defaultValue={price(shift?.rate ?? person?.rate)} /></label>
      </>}
      {edit.kind === "leave" && <>
        <label>Tipo de licencia<select name="type" defaultValue={leave?.type}>{leaveTypes.map(t => <option key={t}>{t}</option>)}</select></label>
        <div className={s.two}>
          <label>Desde<input type="date" name="start" defaultValue={leave?.start ?? day} required /></label>
          <label>Hasta inclusive<input type="date" name="end" defaultValue={leave?.end ?? day} required /></label>
        </div>
        <p className={s.dim}>Se cuentan días corridos, incluidos el primero y el último.</p>
      </>}
      {edit.kind === "purchase" && <>
        <label>Descripción de la compra<input name="title" maxLength={120} required defaultValue={buy?.title} /></label>
        <div className={s.two}>
          <label>Fecha de compra<input type="date" name="date" required defaultValue={buy?.date ?? day} /></label>
          <label>Primera cuota<input type="month" name="first" required defaultValue={buy?.first ?? month} readOnly={fixed} /></label>
          <label>Total en pesos ($)<input inputMode="decimal" name="total" required defaultValue={price(buy?.total)} readOnly={fixed} /></label>
          <label>Cantidad de cuotas<input type="number" name="count" required min={1} max={120} defaultValue={buy?.count ?? 3} readOnly={fixed} /></label>
        </div>
        <p className={s.dim}>{fixed ? "Ya hay devoluciones. El plan de cuotas está bloqueado." : "Se divide el total en cuotas mensuales. No se descuenta del sueldo."}</p>
      </>}
      {edit.kind === "return" && <>
        <p>{edit.row.title} · Cuota {edit.index + 1} de {edit.row.count} · {money(installments(edit.row)[edit.index].amount)}</p>
        <label>Fecha de devolución<input type="date" name="date" min={edit.row.date} max={today} required defaultValue={edit.row.returned[edit.index] ?? today} /></label>
      </>}
      {!(["access","delete","return"].includes(edit.kind)) && <label>Nota visible en el legajo<textarea name="note" rows={2} maxLength={500} defaultValue={row?.note} /></label>}
      {error && <p className={s.warning} role="alert">{error}</p>}
      <div className={s.buttons}>
        <button type="button" className={ui.button} onClick={close}>Cancelar</button>
        <button className={edit.kind === "delete" ? ui.button + " " + ui.danger : primary}>
          {busy ? "Guardando…" : edit.kind === "delete" ? "Eliminar" : edit.kind === "access" ? row?.shared ? "Renovar enlace" : "Generar enlace" : "Guardar"}</button>
      </div>
      {edit.kind === "access" && row?.shared && <button className={ui.button + " " + ui.danger} value="revoke" formNoValidate>Revocar acceso</button>}
      {edit.kind === "return" && edit.row.returned[edit.index] && <button className={ui.button} value="undo" formNoValidate>Dejar pendiente</button>}
    </fieldset></form>}
  </dialog>;
}
