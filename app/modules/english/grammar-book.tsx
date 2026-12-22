import { useRef, useState } from "react";
import ui from "../../components/workspace-screen.module.css";
import { SoundIcon, useSpeech } from "./audio";
import { lessons } from "./course";
import { grammarKeys, matchesSentence, topics, type Topic } from "./grammar";
import styles from "./english.module.css";

const primary = ui.button + " " + ui.primary;
const steps = [["choose", "Elegí"], ["order", "Ordená"], ["write", "Escribí"]];
const keyFor = (topic: Topic, index: number) => "book:" + topic.id + ":" + steps[index][0];
const remaining = (topic: Topic, studied: string[]) => steps.filter((_, i) => !studied.includes(keyFor(topic, i))).length;

function Exercise({ topic, index, passed, next, nextLabel }: {
  topic: Topic; index: number; passed: () => void; next: () => void; nextLabel: string;
}) {
  const [input, setInput] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [right, setRight] = useState<boolean>();
  const [question, choices, answer, why] = topic.choice;
  const [translation, chunks] = topic.order;
  const sentence = selected.map(i => chunks[i]).join(" ");
  const solution = index === 1 ? chunks.join(" ") : topic.write[1][0];
  const complete = index === 1 ? selected.length === chunks.length : !!input.trim();
  const order = chunks.map((_, i) => (i + 1 + topic.title.length % (chunks.length - 1)) % chunks.length);

  function check(correct: boolean) {
    setRight(correct);
    if (correct) passed();
  }
  function arrange(indices: number[]) {
    setSelected(indices);
    setRight(undefined);
  }

  return <div className={styles.book}>
    {index === 0 ? <fieldset className={styles.responses}>
      <legend className={ui.panelTitle}>{question}</legend>
      {choices.map((choice, i) => <button key={choice} className={styles.option}
        aria-pressed={input === choice} disabled={right} onClick={() => { setInput(choice); check(choice === answer); }}>
        <span aria-hidden="true">{String.fromCharCode(65 + i)}</span><span lang="en">{choice}</span>
      </button>)}
    </fieldset> : <form className={styles.book} onSubmit={event => {
      event.preventDefault();
      if (complete && !right) check(index === 1 ? sentence === solution : matchesSentence(input, topic.write[1]));
    }}>
      {index === 1 ? <>
        <h3 className={ui.panelTitle}>{translation}</h3>
        <p className={styles.sentence} aria-live="polite">{sentence ? <span lang="en">{sentence}</span> : "Tocá las palabras en orden."}</p>
        <div className={styles.row}>
          {order.map(i => <button type="button" key={i} lang="en" className={ui.button} disabled={selected.includes(i)}
            onClick={() => arrange([...selected, i])}>{chunks[i]}</button>)}
        </div>
      </> : <>
        <label htmlFor="grammar-answer" className={ui.panelTitle}>{topic.write[0]}</label>
        <input id="grammar-answer" className={ui.control} lang="en" autoComplete="off" spellCheck={false}
          value={input} readOnly={right} onChange={event => { setInput(event.target.value); setRight(undefined); }} />
      </>}
      {!right && <div className={styles.row}>
        <button className={primary} disabled={!complete}>Comprobar</button>
        {index === 1 && <button type="button" className={styles.link} disabled={!selected.length}
          onClick={() => arrange(selected.slice(0, -1))}>Deshacer</button>}
      </div>}
    </form>}
    <div role="status">
      {right === false && <p className={styles.notice}>{index === 0 ? "Probá otra opción. " + why :
        "Revisá la estructura y volvé a probar. " + topic.pattern}</p>}
      {right && <p className={styles.good}>¡Bien! {index === 0 ? why : solution}</p>}
    </div>
    {right === false && index !== 0 && <details className={styles.words}>
      <summary>Ver una respuesta modelo</summary><p lang="en">{solution}</p>
    </details>}
    {right && <button className={primary} onClick={next}>{nextLabel} →</button>}
  </div>;
}

function Chapter({ topic, studied, passed, next, last, open }: {
  topic: Topic; studied: string[]; passed: (key: string) => void; next: () => void;
  last: boolean; open: (id: string, destination: string) => void;
}) {
  const audio = useSpeech(0);
  const [slow, setSlow] = useState(false);
  const [index, setIndex] = useState(() => Math.max(0, steps.findIndex((_, i) => !studied.includes(keyFor(topic, i)))));
  const practice = useRef<HTMLHeadingElement>(null);
  const lesson = lessons.find(item => item.id === topic.lesson)!;

  function go(i: number) {
    setIndex(i);
    requestAnimationFrame(() => practice.current?.focus());
  }
  return <>
    <section className={styles.examBody}>
      <h2 className={styles.title}>{topic.title}</h2>
      <p>{topic.rule}</p>
      <div className={styles.ruleNote}>
        {topic.pattern.split(" / ").map(pattern => <p key={pattern} className={styles.model}>{pattern}</p>)}
      </div>
      <div className={styles.row}>
        <h3 className={styles.speaker}>Ejemplos</h3>
        {audio.supported && <label className={styles.caption}>
          <input type="checkbox" checked={slow} onChange={event => setSlow(event.target.checked)} /> Voz lenta
        </label>}
      </div>
      <dl className={styles.examples}>
        {topic.examples.map(([line, meaning]) => <div key={line}>
          <dt lang="en">{line}</dt><dd>{meaning}</dd>
          {audio.supported && <dd className={styles.exampleAudio}><button className={styles.playLine}
            aria-label={(audio.playing === line ? "Detener " : "Escuchar ") + line}
            onClick={() => audio.playing === line ? audio.stop() : audio.speak(line, slow)}>
            <SoundIcon active={audio.playing === line} />
          </button></dd>}
        </div>)}
      </dl>
      {audio.failed && <p role="status" className={styles.notice}>No se pudo reproducir la voz.</p>}
      <p><strong>Tené en cuenta</strong> · {topic.pitfall}</p>
    </section>
    <section className={styles.examBody}>
      <h2 ref={practice} tabIndex={-1} className={styles.chapter}>Práctica · {steps.length - remaining(topic, studied)} de {steps.length}</h2>
      <div className={styles.steps} role="group" aria-label="Actividades del tema">
        {steps.map(([step, title], i) => <button key={step} aria-pressed={index === i} onClick={() => go(i)}>
          {i + 1}. {title}{studied.includes(keyFor(topic, i)) && " ✓"}
        </button>)}
      </div>
      <Exercise key={index} topic={topic} index={index} passed={() => passed(keyFor(topic, index))}
        next={index < 2 ? () => go(index + 1) : next}
        nextLabel={index < 2 ? "Seguir con " + steps[index + 1][1] : last ? "Volver al curso" : "Siguiente tema"} />
    </section>
    <section className={styles.examBody}>
      <h2 className={styles.chapter}>En conversación · {lesson.title}</h2>
      <div className={styles.row}>
        <button className={ui.button} onClick={() => open(lesson.id, "lesson")}>Abrir lección</button>
        <button className={styles.link} onClick={() => open(lesson.id, "pronunciation")}>Practicar pronunciación →</button>
      </div>
    </section>
  </>;
}

export default function GrammarBook({ initial, studied, passed, open, leave, error, pending, retry }: {
  initial: string; studied: string[]; passed: (key: string) => void;
  open: (id: string, destination: string) => void; leave: () => void;
  error: string; pending: boolean; retry: () => void;
}) {
  const [topic, setTopic] = useState(() => topics.find(item => item.id === initial)
    ?? topics.find(item => remaining(item, studied)) ?? topics[0]);
  const index = topics.indexOf(topic);
  const done = grammarKeys.filter(key => studied.includes(key)).length;
  const heading = useRef<HTMLHeadingElement>(null);

  return <main className={ui.screen + " " + styles.screen}>
    <div className={styles.examFrame}>
      <div className={styles.row}>
        <button className={styles.link} onClick={leave}>← Volver a Lecciones</button>
        <span className={styles.caption} role="status">{error || (pending ? "Guardado pendiente" : "Guardado automático en PocketBase")}</span>
        {error && <button className={styles.link} onClick={retry}>Reintentar</button>}
      </div>
      <div className={styles.book}>
        <h1 ref={heading} tabIndex={-1} className={ui.title}>Libro de gramática · A1</h1>
        <div>
          <p className={styles.caption}>{done} de {grammarKeys.length} ejercicios resueltos</p>
          <progress className={styles.progress} aria-label="Progreso del libro" value={done} max={grammarKeys.length} />
        </div>
        <label className={styles.unitSelector}>
          <span className={styles.speaker}>Tema {index + 1} de {topics.length}</span>
          <select className={ui.control} aria-label="Elegir tema" value={topic.id}
            onChange={event => setTopic(topics[event.target.selectedIndex])}>
            {topics.map((item, i) => <option key={item.id} value={item.id}>
              {i + 1}. {item.title} · {steps.length - remaining(item, studied)}/{steps.length}
            </option>)}
          </select>
        </label>
      </div>
      <Chapter key={topic.id} topic={topic} studied={studied} passed={passed} open={open}
        last={index === topics.length - 1} next={() => {
          if (index === topics.length - 1) return leave();
          setTopic(topics[index + 1]);
          heading.current?.focus();
          heading.current?.scrollIntoView({ block: "center" });
        }}/>
    </div>
  </main>;
}
