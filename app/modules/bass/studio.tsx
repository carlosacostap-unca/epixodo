import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import ui from "../../components/workspace-screen.module.css";
import { blocks, catalogue, goal, lessons, lessonVersion, levels, type Lesson } from "./course";
import { clock, position, results, type HistoryPage, type Progress } from "./practice";
import { Exercise, Fretboard, useInstruments } from "./instruments";
import { BandRoom } from "./band-room";
import SongLibrary from "./songs/song-library";
import EarTraining from "./ear/training";
import VideoRoom from "./youtube/room";
import type { EditorStart } from "./discovery/catalog";
import type { VideoSession } from "./youtube/player";
import Connection from "./connection";
import RecordingDesk from "./recording/desk";
import { ReportSummary } from "./report";
import { useSession } from "./use-session";
import styles from "./bass.module.css";

const Guides = dynamic(()=>import("./guides/room"),{loading:()=> <p role="status">Abriendo las guías…</p>});
const GuitarPro = dynamic(()=>import("./guitar-pro/room"),{loading:()=> <p role="status">Abriendo Guitar Pro…</p>});
const primary = ui.button + " " + ui.primary;
const dateText = (date: string) => date.split("-").reverse().join("/");
type Session = ReturnType<typeof useSession>;
type Report = { summary: Progress; history: HistoryPage };

function History({ report, page, change }: { report: Report; page: number; change: (page: number) => void }) {
  const { summary, history } = report;
  return <section className={ui.panel + " p-5"}>
    <h2 className={ui.panelTitle}>Historial de práctica</h2>
    <p className={styles.caption}>Tiempo acumulado · {Math.floor(summary.total / 3600)} h {Math.floor(summary.total / 60) % 60} min {summary.total % 60} s</p>
    {!history.items.length && <p className="mt-6">Acá vas a ver cada práctica que guardes.</p>}
    <ol className="mt-3 divide-y divide-(--workspace-border)">
      {history.items.map(item => <li className="py-4" key={item.session_key}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">{lessonVersion(item.lesson_id,item.lesson_version)?.title ?? item.lesson_id}</h3>
          <span className="text-sm text-(--accent)">{results[item.assessment]}</span>
        </div>
        <p className={styles.caption}>{dateText(item.practice_date)} · {clock(item.active_seconds)} min · {item.tempo_bpm} BPM</p>
        {item.practice_report && <ReportSummary report={item.practice_report} />}
        {item.notes && <p className="mt-2 text-sm whitespace-pre-wrap wrap-anywhere">{item.notes}</p>}
      </li>)}
    </ol>
    {history.totalPages > 1 && <div className="mt-4 flex items-center justify-between gap-2">
      <button className={ui.button} disabled={page === 1} onClick={() => change(page-1)}>Anterior</button>
      <span>{page} / {history.totalPages}</span>
      <button className={ui.button} disabled={page >= history.totalPages} onClick={() => change(page+1)}>Siguiente</button>
    </div>}
  </section>;
}

function Finish({ session, lesson }: { session: Session; lesson: Lesson }) {
  const draft = session.draft!;
  const { data, submitted } = draft;
  return <section className={ui.panel + " mx-auto grid max-w-2xl gap-5 p-5 sm:p-7"}>
    <div>
      <p className={styles.kicker}>Cierre de práctica</p>
      <h2 className={styles.title}>{lesson.title}</h2>
      <p className={styles.caption}>{dateText(data.practice_date)} · {clock(data.active_seconds)} min · {data.tempo_bpm} BPM</p>
    </div>
    {data.practice_report && <div>
      <h3 className={styles.kicker}>Informe adjunto</h3>
      <ReportSummary report={data.practice_report} />
      {!submitted && <button className={ui.button} onClick={()=>session.update({practice_report:null})}>Quitar informe</button>}
    </div>}
    <fieldset disabled={submitted}>
      <legend className="font-semibold">¿Cómo te fue?</legend>
      <p className="mt-1 text-sm">{lesson.criterion}</p>
      <p className={styles.caption}>Vos evaluás tu avance. El tiempo se guarda con cualquier opción.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {(Object.keys(results) as (keyof typeof results)[]).map(assessment => <button key={assessment}
          aria-pressed={data.assessment === assessment} className={data.assessment === assessment ? primary : ui.button}
          onClick={() => session.update({ assessment })}>{results[assessment]}</button>)}
      </div>
    </fieldset>
    <label className={ui.label}>Notas privadas (opcional)
      <textarea className={ui.control + " min-h-24 p-3"} rows={3} maxLength={1000} disabled={submitted}
        value={data.notes} onChange={e => session.update({ notes: e.target.value })} placeholder="¿Qué querés recordar para la próxima?" />
    </label>
    {session.error && <p role="alert">{session.error}</p>}
    <div className="flex flex-wrap gap-3">
      <button className={primary} disabled={session.saving} onClick={session.save}>
        {session.saving ? "Guardando…" : submitted ? "Reintentar guardado" : "Guardar práctica"}
      </button>
      {!submitted && draft.offset + data.active_seconds < goal &&
        <button className={ui.button} onClick={() => session.close(false)}>Volver a la práctica</button>}
      <button disabled={session.saving} className={ui.button} onClick={session.discard}>Descartar</button>
    </div>
  </section>;
}

function Course({ selected, summary, choose }: { selected: Lesson; summary: Progress; choose: (lesson: Lesson) => void }) {
  const achieved = new Set(summary.learned);
  const active = catalogue.get(selected.id)?.level;
  const next = lessons.find(l => l.id === summary.next);
  return <nav className={styles.course} aria-label="Recorrido de bajo" id="recorrido">
    <h2 className={ui.panelTitle}>Tu recorrido</h2>
    <p className={styles.caption}>{achieved.size} de {lessons.length} lecciones logradas</p>
    <div className={styles.track} aria-hidden="true">
      {levels.map(level => <span key={level.id} style={{flex:level.lessons.length}}>
        <i style={{width:100 * level.lessons.filter(l=>achieved.has(l.id)).length / level.lessons.length + "%"}} />
      </span>)}
    </div>
    {next && next !== selected && <button className={styles.returnTo} onClick={()=>choose(next)}>
      Retomar · {next.title}</button>}
    {levels.map(level => {
      const learned = level.lessons.filter(l=>achieved.has(l.id)).length;
      return <details className={styles.level} key={level.id} open={active === level}>
        <summary data-current={active === level}>
          <span>{level.number}. {level.title}</span>
          <small>{learned === level.lessons.length && "✓ "}{learned} de {level.lessons.length}</small>
        </summary>
        {level.units.map(unit => <div key={unit.title}>
          <h3 className={styles.unit}>{unit.title}</h3>
          {unit.lessons.map(lesson => <button key={lesson.id} aria-current={lesson === selected}
            onClick={() => choose(lesson)} className={styles.lesson}>
            <span>{String(catalogue.get(lesson.id)?.number).padStart(2,"0")}</span>{lesson.title}
            {achieved.has(lesson.id) ? <span aria-label="Lograda">✓</span> : lesson === next && <span aria-label="Recomendada">◆</span>}
          </button>)}
        </div>)}
      </details>;
    })}
  </nav>;
}

export default function Studio({ date, owner }: { date: string; owner: string }) {
  const [selection, setSelection] = useState<string>();
  const [customTempo, setTempo] = useState<number>();
  const [page, setPage] = useState(1);
  const [view, setView] = useState<"practice"|"free"|"history"|"songs"|"ear"|"youtube"|"guides"|"gp">("practice");
  const [guideVideo, setGuideVideo] = useState<string|null>(null);
  const [preferredGuide, setPreferredGuide] = useState<string>();
  const [editorStart,setEditorStart] = useState<{owner:string;entry:EditorStart}>();
  const canLeaveRef = useRef<(() => boolean)|null>(null);
  const video = useRef<VideoSession | null>(null);
  const history = view === "history";
  const [refresh, reload] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; report?: Report }>();
  const [notice, setNotice] = useState("");
  const audio = useInstruments();
  const session = useSession(owner, audio.stop, () => {
    audio.coach.clear();
    setNotice("Práctica guardada.");
    setSelection(undefined);
    setTempo(undefined);
    setPage(1);
    reload(n => n + 1);
  }, audio.coach.clear, audio.player.interruptGuide);
  const { draft } = session;
  const query = "/api/bass?date=" + date + "&page=" + page;
  const key = query + ":" + refresh;
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(query, { cache: "no-store", signal: controller.signal, headers: { "X-Workspace-Owner": owner } });
        if (!response.ok) throw new Error();
        const report = await response.json();
        if (!controller.signal.aborted) setLoaded({ key, report });
      } catch {
        if (!controller.signal.aborted) setLoaded({ key });
      }
    }
    void load();
    return () => controller.abort();
  }, [key, owner, query]);

  const report = loaded?.key === key ? loaded.report : undefined;
  const summary = report?.summary;
  const selectedId = selection ?? summary?.next;
  const lesson = (draft ? lessonVersion(draft.data.lesson_id,draft.data.lesson_version)
    : selectedId ? catalogue.get(selectedId)?.lesson : undefined) ?? lessons[0];
  const entry = catalogue.get(lesson.id);
  const previous = entry?.prerequisite && catalogue.get(entry.prerequisite)?.lesson;
  const complete = summary?.learned.length === lessons.length;
  const graduated = summary && levels[0].lessons.every(l => summary.learned.includes(l.id));
  const bpm = draft?.data.tempo_bpm ?? customTempo ?? lesson.bpm;
  const offset = draft?.offset ?? summary?.offsets[lesson.id] ?? 0;
  const played = draft?.data.active_seconds ?? 0;
  const { index, remaining } = position(offset + played);
  const today = (summary?.today ?? 0) + (draft?.data.practice_date === date && !draft.submitted ? played : 0);

  function openRoom(next:"free"|"songs"|"ear"|"youtube"|"guides"|"gp", reference:string|null=null, preferred?:string, entry?:EditorStart) {
    if (view === next || canLeaveRef.current?.()===false) return;
    if (next==="ear") audio.capture.stop("Se abrió el entrenamiento auditivo.");
    if (next==="youtube" || next==="guides" || next==="gp") {
      const { phase } = audio.capture.snapshot();
      if (phase==="recording" || phase==="finishing") {
        setNotice("Terminá de grabar la toma antes de abrir "+(next==="youtube" ? "YouTube." : next==="gp" ? "Guitar Pro." : "las guías."));
        return;
      }
      session.pauseWithInput();
      audio.stopMusic();
    } else if (session.running) session.pause();
    else audio.stopMusic();
    setGuideVideo(reference);
    setPreferredGuide(preferred);
    setEditorStart(entry ? {owner,entry} : undefined);
    setView(next);
    setNotice("");
  }

  function choose(next: Lesson) {
    audio.stopMusic();
    audio.coach.clear();
    setSelection(next.id);
    setTempo(undefined);
    setNotice("");
    document.getElementById("leccion")?.focus();
  }

  return <main className={ui.screen + " " + styles.studio}>
    <div className="mx-auto max-w-6xl">
      <header className={ui.header + " " + ui.heading + " pb-4"}>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <h1 className={ui.title}>Bajo</h1>
          {!draft?.closing && <div className="flex flex-wrap">
            {(!draft || view!=="practice") &&
              <button className={ui.tab} aria-pressed={view==="practice"} onClick={() => {
                if (canLeaveRef.current?.()===false) return;
                if (view!=="practice") audio.stopMusic();
                setView("practice"); setPage(1);
              }}>{draft ? "Volver a la práctica" : "Práctica"}</button>}
            <button className={ui.tab} aria-pressed={view==="free"} onClick={()=>openRoom("free")}>Banda libre</button>
            <button className={ui.tab} aria-pressed={view==="songs"} onClick={()=>openRoom("songs")}>Canciones</button>
            <button className={ui.tab} aria-pressed={view==="youtube"} onClick={()=>openRoom("youtube")}>YouTube</button>
            <button className={ui.tab} aria-pressed={view==="guides"} onClick={()=>openRoom("guides")}>Acordes</button>
            <button className={ui.tab} aria-pressed={view==="gp"} onClick={()=>openRoom("gp")}>Guitar Pro</button>
            <button className={ui.tab} aria-pressed={view==="ear"} onClick={()=>openRoom("ear")}>Oído</button>
            {!draft && <button className={ui.tab} aria-pressed={history} onClick={() => {
              if (canLeaveRef.current?.()===false) return;
              audio.stop(); setView("history");
            }}>Historial</button>}
          </div>}
        </div>
        {summary && !draft?.submitted && <div className={styles.daily}>
          <div className="flex justify-between gap-5 text-sm">
            <span>{today >= goal ? "Meta cumplida" : "Meta de hoy"}</span>
            <span className="font-mono">{clock(today)} / 30:00</span>
          </div>
          <progress max={goal} value={Math.min(today, goal)} aria-label="Tiempo de práctica de hoy" />
        </div>}
      </header>
      {!history && view!=="ear" && view!=="gp" && !draft?.closing && <Connection input={audio.input} tuner={audio.tuner}
        stopMusic={() => { video.current?.pause(); audio.stopMusic(); }} />}
      <RecordingDesk key={owner} owner={owner} audio={audio} suspended={view==="ear" || view==="youtube" || view==="guides" || view==="gp"} enabled={!history && !draft?.closing} />
      {notice && <p role="status" className="mb-3 text-(--accent)">{notice}</p>}
      {session.storageError && <p role="alert">El navegador no pudo conservar el borrador. Guardá antes de salir.</p>}
      {!report && (loaded?.key !== key ? <p role="status">Cargando tu progreso…</p> :
        <p role="alert">No pudimos cargar tu progreso. <button className={ui.button} onClick={() => reload(n => n+1)}>Reintentar</button></p>)}
      {draft?.closing ? <Finish session={session} lesson={lesson} />
        : view === "gp" ? <GuitarPro key={owner} owner={owner} />
        : view === "guides" ? <Guides key={owner} owner={owner} playerRef={video} stopMusic={audio.stopMusic}
            initial={editorStart?.owner===owner ? editorStart.entry : undefined} canLeaveRef={canLeaveRef}
            play={(ref,id)=>openRoom("youtube",ref,id)} />
        : view === "youtube" ? <VideoRoom key={owner} owner={owner} initialVideo={guideVideo} preferred={preferredGuide}
            playerRef={video} stopMusic={audio.stopMusic} edit={entry=>openRoom("guides",null,undefined,entry)}
            leave={() => { audio.stopMusic(); setView("practice"); }} />
        : view === "ear" ? <EarTraining key={owner} audio={audio} />
        : view === "songs" ? <SongLibrary key={owner} owner={owner} audio={audio} openGuides={()=>openRoom("guides")} />
        : view === "free" ? <BandRoom audio={audio} />
        : history && report ? <History report={report} page={page} change={setPage} />
        : (summary || draft) && <div className={draft ? "mx-auto max-w-4xl" : styles.layout}>
          <div className="grid min-w-0 content-start gap-4">
            <section className={ui.panel + " min-w-0 overflow-hidden"}>
              <div className="p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className={styles.kicker}>{entry ? "Nivel " + entry.level.number + " · " + entry.level.title + " · Lección " + entry.number : "Lección anterior"}
                    {!draft && summary?.next === lesson.id && " · Recomendada"}</p>
                  {!draft && <a className="text-sm underline underline-offset-4 lg:hidden" href="#recorrido">Ver recorrido</a>}
                </div>
                {complete ? <p className={styles.milestone}>Práctica libre · Completaste las {lessons.length} lecciones. Elegí cualquier nivel para repasar.</p>
                  : graduated && lesson === levels[1].lessons[0] && <p className={styles.milestone}>¡Completaste Iniciación! Ya podés seguir con el nivel 2.</p>}
                <h2 id="leccion" tabIndex={-1} className={styles.title}>{lesson.title}</h2>
                <p className="mt-2">{lesson.objective}</p>
                {entry && <p className={styles.caption}>{entry.unit.title !== lesson.title && entry.unit.title + " · "}{previous ? "Antes te sugerimos practicar «" + previous.title + "»." : "Podés empezar desde cero."}</p>}
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <div className="mr-auto">
                    <p className={styles.caption}>{blocks[index].name} · restante</p>
                    <div className={styles.clock}>{clock(remaining)}</div>
                  </div>
                  {session.running ? <button className={primary} onClick={session.pause}>Pausar</button> :
                    <button className={primary} disabled={!summary} onClick={() => {
                      if (summary) { setNotice(""); session.start(lesson, summary, bpm); }
                    }}><span aria-hidden="true">▶</span>{draft ? "Reanudar" : offset ? "Continuar práctica" : "Comenzar práctica"}</button>}
                  {draft && <button className={ui.button} disabled={!played} onClick={() => session.close(true)}>Terminar</button>}
                  {draft && !session.running && <button className={ui.button} onClick={session.discard}>Descartar</button>}
                </div>
                <ol className={styles.timeline}>
                  {blocks.map((block,i) => <li key={block.name} data-done={i < index} aria-current={index === i ? "step" : undefined}>
                    {block.name}<span>{block.seconds / 60} min</span>
                  </li>)}
                </ol>
                <p aria-live="polite" className="mt-4 leading-relaxed">{lesson.steps[index]}</p>
              </div>
              <Exercise free={()=>openRoom("free")} key={lesson.id + "@" + lesson.version} lesson={lesson} audio={audio} bpm={bpm}
                attached={draft?.data.practice_report} attach={draft ? value=>session.update({practice_report:value}) : undefined}
                onTempo={value => { setTempo(value); session.update({ tempo_bpm: value }); }} />
            </section>
            <Fretboard audio={audio} />
            <section className={ui.panel + " p-4 sm:p-5"}>
              <h3 className={ui.panelTitle}>Cómo practicar</h3>
              <p className="mt-2 text-sm leading-relaxed">{lesson.concept}</p>
              <ol className="my-4 grid gap-3">
                {lesson.steps.map((step,i) => <li key={i} className="text-sm leading-relaxed">
                  <strong className="block text-(--accent)">{i+1}. {blocks[i].name}</strong>{step}
                </li>)}
              </ol>
              <h3 className={ui.panelTitle}>¿Cuándo avanzar?</h3>
              <p className="mt-1 text-sm">{lesson.criterion}</p>
            </section>
          </div>
          {!draft && summary && <Course selected={lesson} choose={choose} summary={summary} />}
        </div>}
    </div>
  </main>;
}
