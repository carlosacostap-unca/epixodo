import { useState, type RefObject } from "react";
import type { VideoSession } from "../youtube/player";
import { parseChord, type GuideError, type Section } from "./guide";
import { editMark, ms, splitMark, stamp, time, type Mark, type Part } from "./draft";
import { Timeline } from "./preview";
import ui from "../../../components/workspace-screen.module.css";
import base from "../bass.module.css";
import css from "./guides.module.css";

export function TimeField({label,value,set}:{label:string;value:string;set:(v:string)=>void}) {
  return <label className={ui.label}>{label}
    <input className={ui.control+" font-mono"} maxLength={18} value={value} placeholder="00:00"
      aria-invalid={!!value && !Number.isFinite(ms(value))}
      onChange={e=>set(e.target.value)} />
  </label>;
}

function Chord({value,set,label}:{value:string;set:(chord:string)=>void;label:string}) {
  const parsed = parseChord(value);
  return <label className={ui.label}>{label}
    <input className={ui.control} aria-label={label} value={value} maxLength={6} placeholder="Em" autoCapitalize="off"
      autoComplete="off" spellCheck={false} aria-invalid={!parsed} onChange={e=>set(e.target.value)}/>
    <span className={css.note}>{parsed?.label ?? "Revisá el acorde"}</span>
  </label>;
}

type Props = {
  part:Part; change:(next:Part)=>void; playerRef:RefObject<VideoSession|null>;
  withVideo:boolean; section?:Section; issue?:GuideError;
};

export function MarkEditor({part,change,section,playerRef,withVideo,issue}:Props) {
  const [cursor,setCursor] = useState(part.start);
  const [manual,setManual] = useState(false);
  const [chord,setChord] = useState("Em");
  const [error,fail] = useState("");
  const fromVideo = withVideo && !manual;
  const last = part.segments.at(-1);

  function apply(action:()=>Part) {
    try { change(action()); fail(""); }
    catch (e) { fail(e instanceof Error ? e.message : "Revisá los tiempos."); }
  }
  function record(symbol?:string|null) {
    const position = fromVideo ? playerRef.current?.positionMs() : ms(cursor);
    if (position==null) return fail("Esperá a que el video esté listo o escribí el tiempo a mano.");
    apply(()=>stamp(part,position,symbol));
  }
  function edit(i:number,patch:Partial<Mark>) {
    apply(()=>editMark(part,i,patch));
  }

  return <div className={ui.panel+" "+css.panel}>
    <div className={css.spread}>
      <h3 className={ui.panelTitle}>{part.name || "Sección sin nombre"}</h3>
      {withVideo && <label className={css.switch}>
        <input type="checkbox" checked={fromVideo} onChange={e=>setManual(!e.target.checked)}/> Usar tiempo del video
      </label>}
    </div>
    <div className={css.pad}>
      <Chord label="Próximo acorde" value={chord} set={setChord}/>
      {!fromVideo && <TimeField label="Tiempo de marca" value={cursor} set={setCursor}/>}
      <div className={css.row}>
        <button className={ui.button+" "+ui.primary} onClick={()=>record(chord)}>Marcar acorde</button>
        <button className={ui.button} onClick={()=>record(null)}>Marcar silencio</button>
        <button className={ui.button} onClick={()=>record()}>Fijar final</button>
      </div>
    </div>
    <div className={css.row} role="group" aria-label="Acordes frecuentes">
      {["Em","C","G","D","Am","F"].map(symbol=><button key={symbol} className={css.key}
        aria-pressed={symbol===chord} onClick={()=>setChord(symbol)}>{symbol}</button>)}
    </div>
    <p className={base.caption}>Escribí un acorde de A a G, con ♯, #, ♭ o b si hace falta. Para menor agregá m.
      {fromVideo ? " Marcá al escuchar cada cambio." : " Indicá los segundos (8,5) o minutos y segundos (00:08.500)."}
      {" "}Cada marca cierra la anterior. Usá «Fijar final» para cerrar la última.</p>
    {error && <p role="alert">{error}</p>}
    {section && <Timeline section={section}/>}
    {last && !last.end && <p role="status" className={css.success}>
      {last.chord ?? "Silencio"} desde {last.start} · Esperando otra marca o el final.
    </p>}
    {!!part.segments.length && <div className={css.marks}>
      <p className={base.kicker}>Marcas · {part.segments.length}</p>
      {part.segments.map((mark,i)=><div key={i} role="group" aria-label={"Marca "+(i+1)} className={css.mark}>
        <div className={css.markFields}>
          {mark.chord===null ? <span className={css.rest}>Silencio</span> :
            <Chord label={"Acorde "+(i+1)} value={mark.chord} set={chord=>edit(i,{chord})}/>}
          <TimeField label={"Inicio "+(i+1)} value={mark.start} set={start=>edit(i,{start})}/>
          <TimeField label={"Fin "+(i+1)} value={mark.end} set={end=>edit(i,{end})}/>
        </div>
        <div className={css.row}>
          {withVideo && <button className={css.link} onClick={()=>playerRef.current?.seek(ms(mark.start)/1000)}>Ir a {mark.start}</button>}
          <button className={css.link} onClick={()=>edit(i,{chord:mark.chord===null ? chord : null})}>
            {mark.chord===null ? "Usar acorde" : "Hacer silencio"}</button>
          <button className={css.link} onClick={()=>apply(()=>splitMark(part,i))}>Dividir</button>
          <button className={css.link} onClick={()=>apply(()=>({...part,segments:part.segments.filter((_,j)=>i!==j)}))}>Borrar marca</button>
        </div>
        {issue?.row===i && mark.end && <p role="alert">{issue.message}</p>}
      </div>)}
      <p className={base.caption}>Mover el inicio también mueve el fin anterior si las marcas se tocan.
        Para dejar un hueco, acortá el fin anterior. Dividir corta el tramo por la mitad.
        {section && " La sección termina en "+time(section.end)+"."}</p>
    </div>}
  </div>;
}
