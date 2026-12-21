import { useMemo, useSyncExternalStore } from "react";
import { lessonVersion } from "../course";
import { clock } from "../practice";
import type { Take } from "./capture";
import type { Deck } from "./player";
import { compatible, label } from "./review";
import css from "./recording.module.css";
import ui from "../../../components/workspace-screen.module.css";

function timestamp(seconds:number) {
  return clock(Math.floor(seconds))+"."+Math.floor((seconds%1)*10);
}

function Wave({deck}:{deck:Deck}) {
  const {wave,length,position,playing,error,loading,track} = useSyncExternalStore(deck.subscribe,deck.snapshot,deck.snapshot);
  const path = useMemo(()=>{
    const peak = Math.max(.005,...wave.flat().map(Math.abs));
    return wave.map(([low,high],i)=>"M"+i+" "+(40-high/peak*38)+"V"+(41-low/peak*38)).join("");
  },[wave]);
  if (loading) return <p role="status">Preparando audio…</p>;
  if (error) return <p role="alert">{error}</p>;
  if (!length) return null;
  const offset = track?.example ? 0 : track?.take.passage?.offset;
  return <>
    <div className={css.wave}>
      <svg viewBox="0 0 360 80" aria-hidden="true" preserveAspectRatio="none">
        <path d={path} fill="none" stroke="currentColor" strokeWidth=".74" />
      </svg>
      {offset!==undefined && offset<length && <span className={css.start} style={{left:offset/length*100+"%"}} />}
      <span className={css.head} style={{left:position/length*100+"%"}} />
      <input aria-label="Posición de escucha" type="range" min="0" max={length} step=".05" value={position}
        aria-valuetext={timestamp(position)+" de "+timestamp(length)} onChange={e=>deck.seek(e.target.valueAsNumber)} />
    </div>
    <div className={css.row}>
      <button className={ui.button+" "+ui.primary} onClick={()=>playing ? deck.pause() : deck.play()}>
        {playing ? "Pausar escucha" : "Reproducir"}</button>
      <time>{timestamp(position)} / {timestamp(length)}</time>
      {offset!==undefined && offset<length && <button className={css.link} onClick={()=>deck.seek(offset)}>Ir al primer pulso</button>}
    </div>
  </>;
}

export default function Comparison({deck,a,b}:{deck:Deck;a:Take;b?:Take}) {
  const track = useSyncExternalStore(deck.subscribe,()=>deck.snapshot().track,()=>undefined);
  const passage = a.passage;
  const lesson = passage && lessonVersion(passage.id,passage.version);
  const aligned = compatible(passage,b?.passage);
  return <section aria-label="Escucha comparada" className={css.compare}>
    <div className={css.row} role="group" aria-label="Alternar audio">
      <button aria-pressed={!track?.example && track?.take.id===a.id}
        onClick={()=>void deck.select({take:a,example:false})}>Toma A</button>
      <button disabled={!lesson} aria-pressed={!!track?.example}
        onClick={()=>void deck.select({take:a,example:true})}>Ejemplo de A</button>
      <button disabled={!b} aria-pressed={!track?.example && !!b && track?.take.id===b.id}
        onClick={()=>b && void deck.select({take:b,example:false})}>Toma B</button>
    </div>
    <p>{track?.example ? "Ejemplo · "+lesson?.title : label(track?.take ?? a)}</p>
    <Wave deck={deck} />
    <p className={css.hint}>{!lesson || (b && !aligned) ?
      "Escucha por separado. Falta el inicio musical o cambió la lección, la versión, el tramo o el tempo." :
      "La línea punteada marca el primer pulso. Al alternar se conserva la posición musical. Ajustala si percibís retardo."}</p>
  </section>;
}
