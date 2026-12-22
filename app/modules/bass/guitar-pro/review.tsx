import { useMemo, useState } from "react";
import { milliseconds, suggestion, type Piece, type Staff } from "./model";
import ui from "../../../components/workspace-screen.module.css";
import base from "../bass.module.css";
import css from "./room.module.css";

const names = ["Do","Do♯","Re","Re♯","Mi","Fa","Fa♯","Sol","Sol♯","La","La♯","Si"];
const pitch = (n: number) => names[n % 12] + (Math.floor(n / 12) - 1);
function instrument(p: Staff) {
  if (p.percussion) return "Percusión";
  if (p.program >= 32 && p.program < 40) return [
    "Bajo acústico","Bajo eléctrico · dedos","Bajo eléctrico · púa","Bajo sin trastes",
    "Bajo slap 1","Bajo slap 2","Bajo sintetizado 1","Bajo sintetizado 2",
  ][p.program - 32];
  return (p.program >= 24 && p.program < 32 ? "Guitarra · " : "") + "MIDI " + (p.program + 1);
}

function Preview({ piece, part }: { piece: Piece; part: number }) {
  const staff = piece.parts[part];
  const { attacks, holds, chords, techniques } = useMemo(() => {
    const current = piece.events.filter(e => e.part === part);
    return {
      attacks: current.filter(e => e.kind === "attack").sort((a,b) => a.start - b.start),
      holds: current.filter(e => e.kind === "hold").length,
      chords: [...new Set(current.filter(e => e.kind === "chord").map(e => e.chord))],
      techniques: [...new Set(current.flatMap(e => e.effects))],
    };
  }, [piece, part]);
  const first = attacks[0];
  const visit = first && piece.visits[first.visit];
  const time = first && milliseconds(piece, first.start);
  const sample = attacks.slice(0,8).filter(e => e.visit === first.visit);
  const starts = [...new Set(sample.map(e => e.start))];
  return <div className={css.preview}>
    <p className={base.kicker}>Vista previa · {staff.name}</p>
    <h4 className={ui.panelTitle}>{attacks.length} ataques · {holds} ligaduras</h4>
    {first && <p>Entrada en el compás {visit.bar + 1}{time != null && " · " + (time/1000).toLocaleString("es-AR") + " s"}</p>}
    {first?.string && !staff.percussion && staff.tuning.length <= 8 ?
      <div className={css.strings} role="img" aria-label={"Primeras posiciones. " +
        sample.map(e => "Cuerda " + e.string + ", traste " + e.fret).join(". ")}>
        {staff.tuning.map((note,i) => <div key={i} className={css.string}>
          <span>{pitch(note)}</span>
          <div>{starts.map(start => <span key={start}>{sample.find(e => e.start === start && e.string === i+1)?.fret}</span>)}</div>
        </div>)}
      </div> : first && <p className={base.caption}>Primeras notas MIDI · {sample.map(e => e.midi).join(" · ")}</p>}
    {first?.string && <p className={base.caption}>Primera nota · {pitch(first.midi!)} · cuerda {first.string} · traste {first.fret}</p>}
    <p>{chords.length ? "Acordes escritos · " + chords.join(" · ") : "Sin acordes escritos"}</p>
    {techniques.length > 0 && <p className={base.caption}>Técnicas · {techniques.join(", ")}</p>}
  </div>;
}

export default function Review({ piece, confirm, disabled, children }: {
  children: React.ReactNode;
  piece: Piece; confirm: (part: number) => void; disabled: boolean;
}) {
  const suggested = suggestion(piece.parts);
  const [inspect, setInspect] = useState(piece.selected ?? suggested ?? 0);
  const part = piece.parts[inspect];
  const first = piece.bars[0];
  const tracks = new Set(piece.parts.map(p => p.track)).size;
  return <>
    <div>
      <p className={base.kicker}>GP{piece.format} · {piece.revision ? "Copia local" : "Temporal"}</p>
      <h3 className={base.title}>{piece.title}</h3>
      {piece.artist && <p>{piece.artist}</p>}
      <p className={css.stats}>
        {piece.tempo[0]?.start === 0 ? piece.tempo[0].bpm + " BPM" : "Tempo desconocido"} · {first.numerator}/{first.denominator}
        {" · "}{piece.bars.length} compases · {piece.visits.length} apariciones · {tracks} {tracks === 1 ? "pista" : "pistas"}
      </p>
    </div>
    {children}
    <div className={css.grid}>
      <div>
        <h4 className={ui.panelTitle}>Pistas</h4>
        <p className={base.caption}>{!piece.parts.some(p => !p.issue) ? "Podés escuchar la pieza. No hay un bajo compatible de cuatro cuerdas para retirar." :
          suggested === null ? "Hay varios bajos compatibles. Elegí cuál querés usar." : "Revisá la sugerencia o explorá otra pista."}</p>
        <div className={css.parts}>
          {piece.parts.map((p,i) => <button key={i} aria-pressed={inspect === i} onClick={() => setInspect(i)}
            ref={inspect === i ? reveal : undefined}>
            <span className={css.index}>{String(p.track+1).padStart(2,"0")}{p.staff > 0 && "." + (p.staff + 1)}</span>
            <span><strong>{p.name}</strong>
              {piece.selected === i ? <em>Confirmada</em> : i === suggested && <em>Sugerida</em>}
              <small>{instrument(p)}{!p.percussion && !!p.tuning.length &&
                " · " + p.tuning.length + " cuerdas · " + [...p.tuning].reverse().map(pitch).join(" ")}</small>
              {!!p.capo && <small>Capo en el traste {p.capo}</small>}
              {!!p.transpose && <small>Transposición de {p.transpose} semitonos</small>}
              {p.issue && !p.percussion && <small>{p.issue}</small>}
            </span>
          </button>)}
        </div>
      </div>
      <div className={css.stack}>
        <Preview piece={piece} part={inspect} />
        {part.issue ? <p className={base.caption}>Sin selección de bajo · {part.issue}</p> :
          piece.selected !== inspect && <button className={ui.button+" "+ui.primary} disabled={disabled}
            onClick={() => confirm(inspect)}>Confirmar pista de bajo</button>}
        {piece.selected !== null && <p className={css.success}>Pista confirmada · {piece.parts[piece.selected].name}</p>}
      </div>
    </div>
    {piece.warnings.map(message => <p className={base.caption} key={message}>{message}</p>)}
  </>;
}

function reveal(button: HTMLButtonElement | null) {
  const list = button?.parentElement;
  if (!button || !list) return;
  const top = button.getBoundingClientRect().top - list.getBoundingClientRect().top;
  if (top < 0 || top + button.offsetHeight > list.clientHeight) list.scrollTop += top;
}
