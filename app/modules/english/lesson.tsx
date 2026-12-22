import { useRef, useState } from "react";
import ui from "../../components/workspace-screen.module.css";
import { SoundIcon, useSpeech } from "./audio";
import type { Level } from "./coach";
import { lessons, type Lesson } from "./course";
import { unitFor, type Check } from "./units";
import { blockOf, blocks, checkpointKeys, type Block } from "./syllabus";
import { vocabulary } from "./vocabulary";
import styles from "./english.module.css";

const parts = ["Escena", "Gramática", "Frases y slang", "Cierre"];
const primary = ui.button + " " + ui.primary;

function QuickCheck({ check, passed, answer }: {
  check: Check; passed: boolean; answer: (correct: boolean) => void;
}) {
  const [choice, setChoice] = useState("");
  const right = choice === check.answer;
  return <fieldset className={styles.responses}>
    <legend className={ui.panelTitle}>{check.question}</legend>
    {check.options.map((option, index) => <button key={option} className={styles.option}
      aria-pressed={choice === option} disabled={right} onClick={() => {
        setChoice(option);
        answer(option === check.answer);
      }}>
      <span aria-hidden="true">{String.fromCharCode(65 + index)}</span><span>{option}</span>
    </button>)}
    <div role="status">
      {choice ? <p><strong className={right ? styles.good : styles.notice}>
        {right ? "¡Bien! " : "Probá otra opción. "}</strong>{check.why}</p>
        : passed && <p className={styles.good}>Ya resolviste este ejercicio. Podés repetirlo.</p>}
    </div>
  </fieldset>;
}

function Checkpoint({ block, studied, passed, start, select }: {
  block: Block; studied: string[]; passed: (key: string) => void; start: () => void; select: (id: string) => void;
}) {
  const [reading, writing, speaking] = checkpointKeys(block.id);
  const [draft, setDraft] = useState("");
  const [compare, setCompare] = useState(false);
  const [spoken, setSpoken] = useState(false);
  const next = blocks[blocks.indexOf(block) + 1];
  return <div className={styles.checkpoint}>
    <h4>1. Leé el mensaje</h4>
    <p lang="en" className={styles.ruleNote}>{block.text}</p>
    <QuickCheck check={block.reading} passed={studied.includes(reading)}
      answer={ok => { start(); if (ok) passed(reading); }} />
    <h4>2. Escribí una respuesta {studied.includes(writing) && "✓"}</h4>
    <label>{block.writing}
      <textarea className={ui.control} lang="en" maxLength={300} value={draft} rows={3}
        onChange={e => { start(); setDraft(e.target.value); setCompare(false); }} />
    </label>
    <p className={styles.caption}>Se guarda tu autoevaluación. El texto se borra al salir del ejercicio.</p>
    <button className={ui.button} disabled={!draft.trim()} onClick={() => setCompare(true)}>Comparar con un ejemplo</button>
    {compare && <>
      <p className={styles.ruleNote} lang="en">{block.example}</p>
      <p>Revisá si incluiste lo que pide la consigna. Podés usar otras palabras.</p>
      {!studied.includes(writing) && <button className={styles.link} onClick={() => passed(writing)}>Mi mensaje cumple la consigna</button>}
    </>}
    <h4>3. Respondé en voz alta {studied.includes(speaking) && "✓"}</h4>
    <p>{block.speaking}</p>
    <p className={styles.caption}>Autoevaluación sin micrófono. Para recibir correcciones, usá Conversación con IA.</p>
    {!studied.includes(speaking) && (spoken ?
      <div className={styles.row}>
        <button className={primary} onClick={() => passed(speaking)}>Pude hacerlo sin leer</button>
        <button className={styles.link} onClick={() => setSpoken(false)}>Volver a practicar</button>
      </div> : <button className={ui.button} onClick={() => { start(); setSpoken(true); }}>Ya lo intenté</button>)}
    <p role="status">{checkpointKeys(block.id).filter(key => studied.includes(key)).length} de 3 actividades de cierre completas</p>
    {next && <button className={styles.link} onClick={() => select(next.lessons[0])}>Siguiente bloque · {next.title} →</button>}
  </div>;
}

export default function LessonBook({ lesson, level, studied, select, start, passed, listen, talk, checkpoint, openGrammar }: {
  lesson: Lesson; level: Level; studied: string[]; select: (id: string) => void;
  checkpoint: boolean;
  openGrammar: () => void;
  start: () => void; passed: (key: string) => void; listen: () => void; talk: () => void;
}) {
  const unit = unitFor(lesson);
  const { grammar, usage } = unit;
  const number = lessons.indexOf(lesson) + 1;
  const block = blockOf(lesson.id);
  const [part, setPart] = useState(checkpoint ? 3 : 0);
  const [translated, setTranslated] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const audio = useSpeech(level);
  const key = lesson.id + (part === 1 ? "-grammar" : "-usage");
  const completed = studied.includes(key);

  function page(index: number) {
    audio.stop();
    setPart(index);
    start();
    heading.current?.focus();
  }

  function recording(text: string) {
    if (!audio.supported) return null;
    const playing = audio.playing === text;
    return <button className={styles.playLine} aria-label={(playing ? "Detener " : "Escuchar ") + text}
      onClick={() => { start(); if (playing) audio.stop(); else audio.speak(text); }}>
      <SoundIcon active={playing} />
    </button>;
  }

  return <section className={styles.book}>
    <label className={styles.unitSelector}>
      <span className={styles.speaker}>A1 · {block.title}</span>
      <select className={ui.control} value={lesson.id} aria-label="Elegir lección" onChange={e => select(e.target.value)}>
        {blocks.map(group => <optgroup key={group.id} label={group.title}>
          {lessons.map((item, i) => group.lessons.includes(item.id) &&
            <option value={item.id} key={item.id}>{i + 1}. {item.title}</option>)}
        </optgroup>)}
      </select>
    </label>
    <div className={styles.parts} role="group" aria-label="Partes de la lección">
      {parts.map((name, i) => <button key={name} aria-pressed={i === part} onClick={() => page(i)}>
        {name}{(i === 3 ? checkpointKeys(block.id).every(item => studied.includes(item)) :
          i > 0 && studied.includes(lesson.id + (i === 1 ? "-grammar" : "-usage"))) && " ✓"}
      </button>)}
    </div>
    <h3 ref={heading} tabIndex={-1} className={styles.chapter}>
      {part === 0 ? unit.setting : part === 1 ? grammar.title : part === 2 ? "Lo que se dice en la vida real" : "Cierre de bloque · " + block.title}
    </h3>
    {part === 3 ? <Checkpoint block={block} studied={studied} passed={passed} start={start} select={select}/> : part === 0 ? <>
      {vocabulary[lesson.id].map(group => <details key={group.topic} className={styles.words}>
        <summary>Vocabulario · {group.topic}</summary>
        <p>{group.tip}</p>
        <dl className={styles.examples}>
          {group.words.map(([word, meaning]) => <div key={word}>
            <dt lang="en">{word}</dt><dd>{meaning}</dd>
            {recording(word)}
          </div>)}
        </dl>
      </details>)}
      <p className={styles.caption}>Escuchá cada intervención. Repetí en voz alta las líneas que dicen «Vos».</p>
      <ol className={styles.script}>
        {unit.dialogue.map(([line, meaning], i) => <li key={line}>
          <div>
            <span className={styles.speaker}>{i % 2 === 0 ? "Otra persona" : "Vos"}</span>
            <p lang="en">{line}</p>
            {translated && <p className={styles.caption}>{meaning}</p>}
          </div>
          {recording(line)}
        </li>)}
      </ol>
      <div className={styles.row}>
        <button className={primary} onClick={() => page(1)}>Entender la gramática →</button>
        <button className={styles.link} aria-expanded={translated} onClick={() => setTranslated(!translated)}>
          {translated ? "Ocultar traducción" : "Ver traducción"}
        </button>
      </div>
    </> : <>
      <p>{part === 1 ? grammar.rule : "Compará una frase útil con una expresión que podés escuchar en una charla cotidiana."}</p>
      {part === 1 && <div className={styles.ruleNote}>
        <h4 className={styles.speaker}>Cómo se arma</h4>
        {grammar.pattern.split(" / ").map(pattern => <p className={styles.model} key={pattern}>{pattern}</p>)}
      </div>}
      <dl className={styles.examples}>
        {(part === 1 ? grammar.examples : [usage.phrase, usage.casual]).map(([line, meaning]) =>
          <div key={line}>
            <dt lang="en">{line}</dt><dd>{meaning}</dd>
            {recording(line.split(" → ").at(-1)!)}
          </div>)}
      </dl>
      <p className={styles.ruleNote}>{part === 1 ? grammar.pitfall : usage.context}</p>
      {part === 1 && <button className={styles.link} onClick={openGrammar}>Practicar en el libro de gramática →</button>}
      <QuickCheck key={key} check={part === 1 ? grammar.check : usage.check} passed={completed}
        answer={right => { start(); if (right && !completed) passed(key); }} />
      {part === 1 ? <button className={primary} onClick={() => page(2)}>Frases y slang →</button>
        : <div className={styles.assignment}>
          <h4 className={ui.panelTitle}>Ahora probá vos</h4>
          <p>{unit.challenge}</p>
          <div className={styles.row}>
            <button className={primary} onClick={talk}>Conversar con IA</button>
            <button className={ui.button} onClick={listen}>Practicar escucha</button>
          </div>
          {block.lessons.at(-1) === lesson.id ? <button className={styles.link} onClick={() => page(3)}>Ir al cierre de bloque →</button> :
            number < lessons.length && <button className={styles.link} onClick={() => select(lessons[number].id)}>
            Siguiente lección · {lessons[number].title} →
          </button>}
        </div>}
    </>}
    {audio.failed && <p role="status" className={styles.notice}>No se pudo reproducir la voz. Podés seguir con el texto.</p>}
  </section>;
}
