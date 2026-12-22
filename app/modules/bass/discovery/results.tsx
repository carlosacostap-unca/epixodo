import { useState } from "react";
import { canCopy, keyOf, playable, type Entry } from "./catalog";
import { Preview } from "../guides/preview";
import { time } from "../guides/draft";
import type { Guide } from "../guides/guide";
import ui from "../../../components/workspace-screen.module.css";
import css from "./search.module.css";

function Coverage({guide}:{guide:Guide}) {
  const end = guide.sections.at(-1)!.end;
  const marked = guide.sections.reduce((sum,part)=>sum+part.segments.reduce((t,s)=>t+s.end-s.start,0),0);
  return <>
    <svg viewBox="0 0 1000 12" preserveAspectRatio="none" className={css.map} aria-hidden="true">
      {guide.sections.map(part=><g key={part.id}>
        {part.segments.map(s=><rect key={s.start} x={1000*s.start/end} width={1000*(s.end-s.start)/end}
          y="1" height="10" fill={s.chord ? "var(--mint)" : "var(--accent)"} />)}
        <rect x={1000*part.start/end} width="3" height="12" fill="var(--workspace-inset)" />
      </g>)}
    </svg>
    <small>{guide.sections.length} secc. · {time(marked)} de {time(end)} con marcas
      {marked<end && " · "+time(end-marked)+" sin guía"}</small>
  </>;
}

export type Intent = "read"|"edit"|"assist";
type Props = {
  items:Entry[]; video:string; selected?:string; busy:boolean; assistant:boolean;
  choose:(id:string)=>void; act:(entry:Entry,intent:Intent)=>void;
};

export function Results({items,video,selected,busy,assistant,choose,act}:Props) {
  const [preview,show] = useState("");
  return <ul className={css.list}>
    {items.map((item,index)=>{
      const key = keyOf(item);
      const active = selected===key;
      const direct = item.videoId===video;
      const editable = item.origin==="private" && direct;
      const {guide} = item;
      const usable = item.permissions.includes("practice");
      return <li key={key} data-selected={active}>
        <small>{item.provider} · {item.edition || "Edición sin especificar"} · Rev. {item.revision}</small>
        <h4>{item.title}</h4>
        <p>{item.artist || "Artista sin identificar"} · {item.credit}</p>
        {!direct && <p className={css.warning}>{item.videoId ? "Otro video · "+item.videoId : "Sin video"} · Revisá los tiempos</p>}
        {item.origin==="external" && <p className={css.terms}>
          {!usable ? "Solo consulta de la ficha." : canCopy(item) ? "Admite práctica y copia local." : "Práctica sin copia local."}
          {item.attributionRequired && " Crédito obligatorio."}
          {!item.permissions.includes("ai") && " Sin autorización para IA."}
        </p>}
        {guide && <Coverage guide={guide} />}
        <div className={css.actions}>
          {usable && !guide && <button className={ui.button} disabled={busy}
            onClick={()=>act(item,"read")}>Consultar guía {index+1}</button>}
          {guide && playable(item,video) && <button className={ui.button} aria-pressed={active} disabled={busy}
            onClick={()=>choose(active ? "" : key)}>{active ? "Solo video" : "Elegir guía "+(index+1)}</button>}
          {guide && <button className={css.link} aria-expanded={preview===key}
            onClick={()=>show(preview===key ? "" : key)}>{preview===key ? "Ocultar vista previa" : "Vista previa"}</button>}
          {guide && (editable || canCopy(item)) && <button className={css.link} disabled={busy}
            onClick={()=>act(item,"edit")}>{editable ? "Abrir en Acordes" : direct ? "Abrir como copia" : "Adaptar una copia"}</button>}
          {guide && assistant && direct && item.permissions.includes("ai") && <button className={css.link} disabled={busy}
            onClick={()=>act(item,"assist")}>Preparar con IA</button>}
        </div>
        {guide && preview===key && <Preview guide={guide}/>}
      </li>;
    })}
  </ul>;
}
