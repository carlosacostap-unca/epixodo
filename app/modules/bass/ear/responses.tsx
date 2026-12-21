import { useState, type CSSProperties } from "react";
import { noteAt } from "../practice";
import { format, location, note, openStrings, positions, type Question } from "./music";
import { outcomes, type Result } from "./round";
import ui from "../../../components/workspace-screen.module.css";
import base from "../bass.module.css";
import css from "./ear.module.css";

function describeRhythm(hits:number[]) {
  return hits.map((hit,i)=>(i%2 ? "y" : i/2+1)+" "+(hit ? "ataque" : "silencio")).join(", ");
}

function Rhythm({hits,compare}:{hits:number[];compare?:number[]}) {
  return <span className={css.pattern} aria-hidden="true">
    {hits.map((hit,i)=><span key={i} data-different={compare && hit!==compare[i]}>
      <small>{i%2 ? "y" : i/2+1}</small>
      <b>{hit ? "●" : "–"}</b>
    </span>)}
  </span>;
}

function Board({q,submit}:{q:Question;submit:(answer:number[])=>void}) {
  const [line,setLine] = useState<number[]>([]);
  const length = q.answer.length;
  const full = line.length===length;
  return <div>
    <p className={css.caption}>{q.mode==="intervals" ? "Partí de "+note(q.sounds[0])+" y elegí la segunda nota." :
      q.mode==="roots" ? "Ubicá la fundamental en cualquier octava." :
      length>1 ? "Elegí las "+length+" notas en el orden en que sonaron." : "Elegí una posición con la misma altura y octava."}</p>
    <div className={css.scroll}>
      <div className={base.neck}>
        {Array.from({length:13},(_,i)=><span key={i}>{i}</span>)}
        {[1,2,3,4].map(string=>Array.from({length:13},(_,fret)=>{
          const midi = openStrings[4-string]+fret;
          const value = q.mode==="roots" ? midi%12 : midi;
          return <button key={string+"-"+fret} aria-label={location(string,fret)+" · "+note(midi)}
            aria-pressed={line.at(-1)===value} style={{"--gauge":string+"px"} as CSSProperties}
            onClick={()=>setLine(full ? [value] : [...line,value])}>
            <span>{noteAt(midi).letter}</span>
          </button>;
        }))}
      </div>
    </div>
    <div className={css.row}>
      <output>{line.length ? line.map(n=>q.mode==="roots" ? noteAt(n).name : note(n)).join(" · ") : "Sin selección"}</output>
      <button className={ui.button} disabled={!line.length} onClick={()=>setLine(line.slice(0,-1))}>Deshacer</button>
      <button className={ui.button+" "+ui.primary} disabled={!full} onClick={()=>submit(line)}>Responder</button>
    </div>
  </div>;
}

export function Answers({q,submit,play,ready,calibrated}:{
  q:Question;submit:(answer:number[])=>void;play:(mode:"tap"|"instrument")=>void;ready:boolean;calibrated:boolean;
}) {
  const [board,setBoard] = useState(false);
  const timed = q.mode==="rhythm";
  const canPlay = ready && (!timed || calibrated);
  return <div className={css.answer}>
    <div className={css.row}>
      <h3 className={ui.panelTitle}>Tu respuesta</h3>
      {timed ? <button className={ui.button} onClick={()=>play("tap")}>Marcar el ritmo</button> :
        <button className={ui.button} aria-pressed={board} onClick={()=>setBoard(!board)}>
          {board ? "Ver opciones" : "Usar diapasón"}</button>}
      <button className={ui.button} disabled={!canPlay} onClick={()=>play("instrument")}>Responder con el bajo</button>
    </div>
    <p className={css.caption}>{!ready ? "Para usar tu bajo, conectalo y calibrá la entrada antes de la ronda." :
      timed && !calibrated ? "Para medir el ritmo con el bajo, usá «Calibrar ritmo» en Práctica. Podés marcarlo a mano." :
      timed ? "Con el bajo, repetí los ataques en una sola cuerda tras cuatro pulsos." :
      q.mode==="intervals" ? "Con el bajo, tocá la segunda nota a partir de "+note(q.sounds[0])+"." :
      q.mode==="roots" ? "Con el bajo, tocá solo la fundamental en cualquier octava." :
      "Con el bajo, tocá una nota por vez y apagá las cuerdas entre ataques."}</p>
    {timed && <p>● Ataque · – Silencio. Cada par ocupa un pulso. Para marcarlo, usá el botón o la barra espaciadora.</p>}
    {board ? <Board q={q} submit={submit} /> :
      <div className={css.options}>
        {q.options.map((choice,i)=><button key={i} aria-label={timed ?
          "Patrón "+(i+1)+" · "+describeRhythm(choice) : undefined}
          onClick={()=>submit(choice)}>
          <small aria-hidden="true">{"ABCD"[i]}</small>
          {timed ? <Rhythm hits={choice} /> : format(q,choice)}
        </button>)}
      </div>}
  </div>;
}

export function Solution({result,listen}:{result:Result;listen:(sounds:number[],mode:Question["mode"])=>void}) {
  const {question:q,outcome,received} = result;
  const timed = q.mode==="rhythm";
  const targets = q.mode==="roots" ? q.sounds : [...new Set(q.sounds)];
  const correct = format(q,q.answer);
  const wrong = outcome==="wrong" && received;
  const response = wrong && (q.mode==="roots" ? [received[0]+36] :
    q.mode==="intervals" ? [q.sounds[0],...received] : received);
  return <div className={css.answer}>
    <h3 className={ui.panelTitle}>{outcome==="solo" ? "¡Acertaste!" : outcome==="helped" ? "Lo lograste con ayuda" :
      outcome==="wrong" ? "Para repasar" : "Pregunta omitida"} · {timed ? "Ritmo" : correct}</h3>
    <p>{q.explanation}</p>
    {timed && <div className={css.difference}>
      <span>Patrón correcto<span className="sr-only"> · {describeRhythm(q.answer)}</span></span>
      <Rhythm hits={q.answer} />
      {wrong && <>
        <span>Tu respuesta<span className="sr-only"> · {describeRhythm(received)}</span></span>
        <Rhythm hits={received} compare={q.answer} />
      </>}
    </div>}
    {wrong && !timed && <p>Tu respuesta · {q.mode==="intervals" ? note(received[0])+" · " : ""}{format(q,received)}</p>}
    <div className={css.row}>
      <button className={ui.button} onClick={()=>listen(q.sounds,q.mode)}>Escuchar solución</button>
      {response && <button className={ui.button} onClick={()=>listen(response,timed ? "rhythm" : "phrases")}>Escuchar mi respuesta</button>}
    </div>
    {!timed && <div className={css.locations}>
      {targets.map(midi=><div className={css.row} key={midi}>
        <b>{note(midi)}</b>
        {positions(midi).map(p=><button key={p.string} onClick={()=>listen([midi],"notes")}>
          <span aria-hidden="true">▶ </span>{location(p.string,p.fret)}
        </button>)}
      </div>)}
    </div>}
  </div>;
}

export function Summary({results,repeat}:{results:Result[];repeat:(q:Question)=>void}) {
  return <>
    <h2 className={base.title}>Resumen de la ronda</h2>
    <div className={css.totals}>
      {Object.entries(outcomes).map(([key,label])=>{
        const count = results.filter(r=>r.outcome===key).length;
        return <p key={key}><strong>{count}</strong>{count===1 ? single(key,label) : label}</p>;
      })}
    </div>
    <ol className={css.results}>
      {results.map(({question:q,outcome},i)=><li key={i}>
        <b>{i+1}. {format(q,q.answer)}</b><span>{single(outcome,outcomes[outcome])}</span>
        <button className={ui.button} aria-label={"Repetir pregunta "+(i+1)} onClick={()=>repeat(q)}>Repetir</button>
      </li>)}
    </ol>
  </>;
}

function single(key:string,label:string) {
  return key==="wrong" ? "Error" : key==="skipped" ? "Omitida" : label;
}
