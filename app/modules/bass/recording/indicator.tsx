import { useSyncExternalStore } from "react";
import type { Capture } from "./capture";
import { clock } from "../practice";
import styles from "./recording.module.css";

export function Indicator({capture,inline=false}:{capture:Capture;inline?:boolean}) {
  const state = useSyncExternalStore(capture.subscribe,capture.snapshot,capture.snapshot);
  if (state.phase!=="recording" && state.phase!=="finishing") return null;
  return <div className={styles.indicator} data-inline={inline}>
    <span role="status">{state.phase==="finishing" ? "Finalizando…" : "Grabando"}
      <small>{state.processed ? "Amplificada" : "Limpia"}</small></span>
    <time>{clock(Math.floor(state.seconds))}</time>
    <button disabled={state.phase==="finishing"} onClick={()=>capture.stop()}>Detener grabación</button>
  </div>;
}
