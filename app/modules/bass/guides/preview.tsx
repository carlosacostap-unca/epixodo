import { parseChord, type Guide, type Section } from "./guide";
import { preview, time } from "./draft";
import css from "./guides.module.css";
import base from "../bass.module.css";

export function Timeline({section}:{section:Section}) {
  return <div className={css.roll} role="list" aria-label={"Vista previa de "+section.name}>
    {preview(section).map(piece=>{
      const parsed = piece.chord ? parseChord(piece.chord) : null;
      const label = piece.chord===null ? "Silencio" : "Sin marcar";
      const width = (piece.end-piece.start)/(section.end-section.start);
      return <div role="listitem" key={piece.start} className={css.piece}
        data-kind={parsed?.quality ?? (piece.chord===null ? "rest" : "gap")}
        style={{flexGrow:width*100,flexBasis:0}}>
        <strong>{parsed?.symbol ?? label}</strong>
        {parsed && <span>{parsed.label}</span>}
        <span>{time(piece.start)} – {time(piece.end)}</span>
      </div>;
    })}
  </div>;
}

export function Preview({guide}:{guide:Guide}) {
  return <div className={css.preview}>
    <h3>{guide.title}</h3>
    <p className={base.caption}>{guide.source} · {guide.videoId ? "YouTube · "+guide.videoId : "Sin video"}</p>
    {guide.sections.map((part,i)=><div key={part.id}>
      <h4>{i+1}. {part.name} · {time(part.start)} – {time(part.end)}</h4>
      <Timeline section={part} />
    </div>)}
  </div>;
}

export function download(guide:Guide) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(guide)],{type:"application/json;charset=utf-8"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = guide.title+"-acordes.json";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
