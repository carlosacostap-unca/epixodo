import { metrics, type Attempt, type Correction, type PracticeReport } from "./evaluation";
import styles from "./bass.module.css";
import ui from "../../components/workspace-screen.module.css";

function percent(value: number | null) {
  return value === null ? "Sin datos" : Math.round(value*100) + "%";
}

export function ReportSummary({ report }: { report: PracticeReport }) {
  const scores = metrics(report);
  const labels = {notes:"Notas",rhythm:"Ritmo",rests:"Silencios",continuity:"Continuidad"};
  const range = report.first === report.last ? "Compás " + (report.first+1) : "Compases " + (report.first+1) + "–" + (report.last+1);
  return <div className={styles.report}>
    <div className="flex flex-wrap items-baseline justify-between gap-1">
      <strong>General · {scores.overall === null ? "Sin datos" : scores.overall + "%"}</strong>
      <span className={styles.caption}>{range} · {report.bpm.toLocaleString("es-AR")} BPM</span>
    </div>
    <dl className={styles.metrics}>
      {(Object.keys(labels) as (keyof typeof labels)[]).map(key => <div key={key}>
        <dt>{labels[key]}</dt><dd>{percent(scores[key])}</dd>
        {scores[key] !== null && <progress aria-label={labels[key]} max={1} value={scores[key]} />}
      </div>)}
    </dl>
    <p className={styles.caption}>Cobertura {percent(scores.coverage)} · {report.unknown} sin evaluar · Racha de {report.streak} · {report.missed} omisiones · {report.extra} ataques extra</p>
    {!report.calibrated && <p className={styles.caption}>Calibrá el ritmo para obtener el puntaje de tiempo y el general.</p>}
    {scores.coverage < .8 && <p className={styles.caption}>Faltó señal fiable en más del 20 % del tramo. Probá más lento.</p>}
  </div>;
}

export function feedback(c: Correction) {
  if (c.result === "unknown") return "Señal incierta. Sin evaluar.";
  if (c.result === "ringing") return c.extra ? "Tocaste durante el silencio." : "La cuerda siguió sonando. Apagala al entrar en el silencio.";
  if (c.result === "missed") return "Faltó tocar " + c.expected + ".";
  if (!c.received) return "Silencio respetado.";
  const pitch = c.pitchOk ? c.expected + " correcta." : "Se esperaba " + c.expected + " y sonó " + c.received + ".";
  const timing = c.offset === undefined ? "" : c.timely ? " A tiempo." :
    " Te " + (c.offset < 0 ? "adelantaste " : "atrasaste ") + Math.abs(c.offset) + " ms.";
  return pitch + timing + (c.extra ? " Tocaste " + c.extra + (c.extra === 1 ? " vez" : " veces") + " de más." : "");
}

export function Review({ attempt, attached, attach, repeat, original }: {
  attempt: Attempt; attached?: PracticeReport | null; original?: boolean;
  attach?: (value: PracticeReport | null) => void; repeat: (bar: number) => void;
}) {
  const { report, corrections, repeatBar } = attempt;
  const selected = attached === report;
  return <section className={styles.review} aria-label="Informe del último intento">
    <h3 className={styles.kicker}>{original ? "Informe del tramo original" : "Última vuelta evaluada"}</h3>
    <ReportSummary report={report} />
    {repeatBar !== undefined && <p className="text-sm">{feedback(corrections.find(c =>
      c.bar === repeatBar && c.result !== "correct" && c.result !== "unknown")!)}</p>}
    <details>
      <summary>Revisar cada posición</summary>
      <ol>{corrections.map(c => <li key={c.bar+"-"+c.column}>
        <b>Compás {c.bar+1} · {c.column+1}</b> {feedback(c)}
      </li>)}</ol>
    </details>
    <div className={styles.row}>
      {repeatBar !== undefined && <button className={ui.button} onClick={()=>repeat(repeatBar)}>Repetir compás {repeatBar+1}</button>}
      {attach ? <button className={ui.button} aria-pressed={selected} onClick={()=>attach(selected ? null : report)}>
        {selected ? "Quitar informe" : attached ? "Reemplazar informe adjunto" : "Adjuntar informe"}
      </button> : <p className={styles.caption}>Para guardar este informe, comenzá la práctica y adjuntalo antes de terminar.</p>}
    </div>
    {attached && <p className={styles.caption}>{selected ? "Informe adjunto." : "Conservás el informe anterior."} Tu autoevaluación se elige al terminar.</p>}
  </section>;
}
