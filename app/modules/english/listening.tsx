import { useState } from "react";
import ui from "../../components/workspace-screen.module.css";
import { type Lesson, type Turn } from "./course";
import { correct } from "./progress";
import { SoundIcon, useSpeech } from "./audio";
import { type Level } from "./coach";
import styles from "./english.module.css";

const primary = ui.button + " " + ui.primary;

function ResponseInput({ turn, answer, level }: { turn: Turn; answer: (value: string) => void; level: Level }) {
  const [word, setWord] = useState("");
  const [hint, setHint] = useState(level === 0);
  if ("options" in turn) {
    return <fieldset className={styles.responses}>
      <legend className={ui.panelTitle}>¿Cómo responderías?</legend>
      {turn.options.map((option, index) =>
        <button className={styles.option} key={option} onClick={() => answer(option)}>
          <span aria-hidden="true">{String.fromCharCode(65 + index)}</span>
          <span lang="en">{option}</span>
        </button>
      )}
    </fieldset>;
  }

  const [before, after] = turn.answer.split(turn.gap);
  return <form className={styles.responses} onSubmit={event => {
    event.preventDefault();
    if (word.trim()) answer(word);
  }}>
    <h3 className={ui.panelTitle}>Completá la respuesta</h3>
    <p>{turn.meaning}</p>
    <label className={styles.sentence} lang="en">
      {before}
      <input className={ui.control} value={word} onChange={event => setWord(event.target.value)}
        aria-label="Palabra que falta" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={32} />
      {after}
    </label>
    <div className={styles.row}>
      <button className={primary} disabled={!word.trim()}>Comprobar</button>
      {hint ? <span role="status">Empieza con “{turn.gap[0]}” · {turn.gap.length} letras</span>
        : <button type="button" className={styles.link} onClick={() => setHint(true)}>Dame una pista</button>}
    </div>
  </form>;
}

export default function Conversation({ lesson, index, listening, record, advance, last, level, apply }: {
  lesson: Lesson; index: number; listening: boolean; record: (right: boolean) => void;
  advance: () => void; last: boolean; level: Level; apply?: () => void;
}) {
  const turn = lesson.turns[index];
  const audio = useSpeech(level);
  const [translation, setTranslation] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [response, setResponse] = useState("");
  const show = !listening || reveal || !audio.supported || audio.failed || !!response;
  const right = correct(turn, response);

  return <>
    <div className={styles.bubble}>
      <div className={styles.row}>
        <span className={styles.speaker}>{lesson.speaker}</span>
        {audio.supported && <>
          <button className={styles.listen} onClick={() => audio.speak(turn.prompt)}>
            <SoundIcon active={audio.playing === turn.prompt} /> Escuchar
          </button>
          <button className={styles.slower} onClick={() => audio.speak(turn.prompt, true)}>Más lento</button>
        </>}
      </div>
      {show ? <p className={styles.quote} lang="en">{turn.prompt}</p>
        : <p className={styles.hiddenPrompt}>Escuchá la frase y respondé sin leer.</p>}
      {show ? <>
        <div className={styles.row}>
          <button className={styles.help} aria-expanded={translation} onClick={() => setTranslation(!translation)}>
            {translation ? "Ocultar traducción" : "Ver traducción"}
          </button>
          {listening && reveal && !response && !audio.failed &&
            <button className={styles.help} onClick={() => { setReveal(false); setTranslation(false); }}>Ocultar frase</button>}
        </div>
        {translation && <p>{turn.translation}</p>}
      </> : <button className={styles.help} onClick={() => setReveal(true)}>Mostrar frase</button>}
    </div>
    {(!audio.supported || audio.failed) && <p role="status" className={styles.notice}>
      No se pudo reproducir la voz en inglés. Podés seguir con el texto.
    </p>}
    {!response ? <ResponseInput key={level} level={level} turn={turn} answer={value => {
      setResponse(value.trim());
      record(correct(turn, value));
    }} /> :
      <section className={styles.responses}>
        <div role="status">
          <h3 className={right ? styles.good : styles.notice}>{right ? "¡Muy bien!" : "Para repasar"}</h3>
          {!right && <p className={styles.caption}>Tu respuesta fue “<span lang="en">{response}</span>”.</p>}
          <p className={styles.model} lang="en">{turn.answer}</p>
          <p className={styles.caption}>{turn.meaning}</p>
          <p className="mt-3">{turn.note}</p>
        </div>
        <div className={styles.row}>
          <button className={primary} onClick={advance}>{last ? "Ver resultado" : "Siguiente frase"} →</button>
          {audio.supported && <button className={styles.link} onClick={() => audio.speak(turn.answer)}>
            <SoundIcon active={audio.playing === turn.answer} /> Escuchar respuesta
          </button>}
          {apply && <button className={styles.link} onClick={apply}>Probar en otra situación →</button>}
        </div>
      </section>}
  </>;
}
