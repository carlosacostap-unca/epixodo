import { useEffect, useRef, useState, type RefObject } from "react";
import { GuidePicker } from "./play-along";
import { clock } from "../practice";
import { videoId } from "./link";
import { openVideo, type VideoSession, type VideoSnapshot } from "./player";
import ui from "../../../components/workspace-screen.module.css";
import styles from "../bass.module.css";
import css from "./room.module.css";

type Props = {
  owner:string;
  initialVideo:string|null;
  preferred?:string;
  playerRef: RefObject<VideoSession | null>;
  stopMusic: () => void;
  leave: () => void;
  createGuide: (id?:string) => void;
};
const labels = {
  loading: "Preparando video", ready: "Listo para tocar", playing: "Reproduciendo",
  paused: "En pausa", buffering: "Cargando video", ended: "Video terminado",
};

export function VideoScreen({ playerRef, stopMusic, video, session, retry, practice }: Pick<Props,"playerRef"|"stopMusic"> & {
  practice?:Pick<Props,"owner"|"preferred"> & {review:()=>void};
  video: string; session: number; retry: () => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [failure, setFailure] = useState("");
  const [small, setSmall] = useState(false);
  const [snapshot, update] = useState<VideoSnapshot>();

  useEffect(() => {
    const node = frame.current!;
    const player = openVideo(node, { video, session, update, error: setFailure, onPlay: stopMusic });
    playerRef.current = player;
    let inView = false;
    function check() {
      const insufficient = node.clientWidth < 200 || node.clientHeight < 200 || window.innerHeight < 200;
      setSmall(insufficient);
      player.visible(!insufficient && inView && !document.hidden);
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= 0.5;
      check();
    }, { threshold: [0, 0.5, 1] });
    const size = new ResizeObserver(check);
    observer.observe(node);
    size.observe(node);
    window.addEventListener("resize", check);
    window.addEventListener("offline", player.offline);
    window.addEventListener("pagehide", player.pause);
    document.addEventListener("visibilitychange", check);
    node.scrollIntoView({block:"nearest"});
    return () => {
      observer.disconnect();
      size.disconnect();
      window.removeEventListener("resize", check);
      window.removeEventListener("offline", player.offline);
      window.removeEventListener("pagehide", player.pause);
      document.removeEventListener("visibilitychange", check);
      playerRef.current = null;
      player.destroy();
    };
  }, [playerRef, stopMusic, video, session]);

  const state = snapshot?.state ?? "loading";
  return <div className={css.screen}>
    <div>
    <div className={css.frame} ref={frame} hidden={!!failure} />
    {failure ? <div className={css.failure}>
      <p role="alert">{failure}</p>
      <button className={ui.button} onClick={retry}>Reintentar carga</button>
    </div> : <>
      {small && <p className={styles.caption} role="status">Ampliá la ventana o girá el dispositivo para ver el reproductor.</p>}
      <div className={css.status}>
        <span role="status">{labels[state]}</span>
        {snapshot && <span className="font-mono">{clock(Math.floor(snapshot.seconds || 0))}</span>}
        {snapshot && snapshot.rates.length > 1 && <label className="ml-auto">Velocidad
          <select aria-label="Velocidad del video" className={ui.control + " ml-2 px-2"} value={snapshot.rate}
            onChange={e => playerRef.current?.speed(Number(e.target.value))}>
            {snapshot.rates.map(rate => <option key={rate} value={rate}>{String(rate).replace(".",",")}×</option>)}
          </select>
        </label>}
      </div>
    </>}
    </div>
    {!failure && snapshot && practice && <GuidePicker {...practice}
      video={video} sample={snapshot} frame={frame} playerRef={playerRef} />}
  </div>;
}

export default function VideoRoom({ playerRef, stopMusic, leave, createGuide, owner, initialVideo, preferred }: Props) {
  const [link, setLink] = useState(initialVideo ? "https://youtu.be/"+initialVideo : "");
  const [invalid, setInvalid] = useState(false);
  const [current, setCurrent] = useState<{video:string; session:number}>();
  const id = videoId(link);
  function load(video: string) {
    stopMusic();
    setCurrent(previous => ({video, session:(previous?.session ?? 0) + 1}));
    setLink("");
    setInvalid(false);
  }
  useEffect(() => {
    function clear() {
      playerRef.current?.destroy();
      setCurrent(undefined);
      setLink("");
      setInvalid(false);
    }
    window.addEventListener("epixodo:logout",clear);
    return () => window.removeEventListener("epixodo:logout",clear);
  }, [playerRef]);

  return <section aria-label="Práctica con YouTube" className={ui.panel+" "+css.room} data-active={!!current}>
    <div className={css.tools}>
      <p className={styles.kicker}>Práctica libre</p>
      <h2 className={styles.title}>Tocá con YouTube</h2>
      <p className={styles.caption}>Elegí un video para acompañar con tu bajo. La rutina queda en pausa y la grabación está desactivada.</p>
      <form className={css.form} onSubmit={event => {
        event.preventDefault();
        if (id) load(id);
        else setInvalid(true);
      }}>
        <label className={ui.label}>Enlace de YouTube
          <input type="text" inputMode="url" autoComplete="off" spellCheck={false}
            className={ui.control+" w-full px-3"} placeholder="https://youtu.be/…"
            aria-invalid={invalid} aria-describedby="video-help"
            value={link} onChange={e => { setLink(e.target.value); setInvalid(false); }} />
        </label>
        <div id="video-help">
          {invalid && <p role="alert">Pegá un enlace HTTPS de un video de YouTube, youtu.be o Shorts.</p>}
          {id && <p className={css.preview}>Video · {id}</p>}
          <p className={styles.caption}>Al cargar el video, tu navegador se conecta con YouTube y comparte tu IP y el origen del sitio. Se aplican los{" "}
            <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">términos de YouTube</a> y la{" "}
            <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">política de privacidad de Google</a>.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={ui.button+" "+ui.primary}>{current ? "Cambiar video" : "Cargar video"}</button>
          {link && <button type="button" className={ui.button} onClick={() => {setLink(""); setInvalid(false);}}>Cancelar</button>}
        </div>
      </form>
      {current && <div className="mb-3"><button className={ui.button} onClick={()=>createGuide(current.video)}>Crear guía de acordes</button></div>}
      <button className={css.back} onClick={leave}>← Volver a la práctica</button>
    </div>
    {current ? <VideoScreen key={current.session} {...current} playerRef={playerRef} stopMusic={stopMusic}
      retry={() => load(current.video)} practice={{owner,preferred:initialVideo===current.video ? preferred : undefined,
        review:()=>createGuide()}} /> : <div className={css.tip}>
      <div className={css.strings} aria-hidden="true"><i /><i /><i /><i /></div>
      <h3 className={ui.panelTitle}>Escuchá tu bajo y el video</h3>
      <p className={styles.caption}>Con auriculares, conectá el cable USB y activá «Escuchar mi bajo». Ajustá el volumen del video desde YouTube.</p>
      <p className={styles.caption}>También podés tocar sin conectar el bajo ni dar permiso al micrófono.</p>
    </div>}
  </section>;
}
