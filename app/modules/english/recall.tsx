import { useState } from "react";
import ui from "../../components/workspace-screen.module.css";
import { useSpeech, SoundIcon } from "./audio";
import type { Level } from "./coach";
import type { Card } from "./review";
import styles from "./english.module.css";

export default function Recall({ card, level, count, rate, apply }: {
  card: Card; level: Level; count: number; rate: (remembered: boolean) => void; apply: () => void;
}) {
  const audio = useSpeech(level);
  const [shown, setShown] = useState(false);
  const turn = card.lesson.turns[card.index];
  return <section className={styles.responses}>
    <div className={styles.row}>
      <p className={styles.speaker}>{card.lesson.title}</p>
      <span className={styles.caption}>{count === 1 ? "Última frase" : "Quedan " + count + " frases"}</span>
    </div>
    <div className={styles.cue}>
      <p className={styles.caption}>¿Cómo lo dirías en inglés?</p>
      <p className={styles.quote}>{turn.meaning}</p>
      {audio.supported && <button className={styles.link} onClick={() => audio.speak(turn.prompt)}>
        <SoundIcon active={audio.playing === turn.prompt} /> Escuchar a {card.lesson.speaker}
      </button>}
    </div>
    {!shown ? <button className={ui.button + " " + ui.primary} onClick={() => setShown(true)}>Ver una respuesta</button>
      : <>
        <div className={styles.assessment}>
          <p className={styles.model} lang="en">{turn.answer}</p>
          <p>{turn.note}</p>
          {audio.supported && <button className={styles.link} onClick={() => audio.speak(turn.answer, true)}>
            <SoundIcon active={audio.playing === turn.answer} /> Escuchar despacio
          </button>}
        </div>
        <p className="mt-2 font-semibold">¿Cómo te salió?</p>
        <div className={styles.row}>
          <button className={ui.button} onClick={() => rate(false)}>Necesité ayuda</button>
          <button className={ui.button + " " + ui.primary} onClick={() => rate(true)}>Me salió sin ayuda</button>
        </div>
        <button className={styles.link} onClick={apply}>Probar en otra situación →</button>
      </>}
    {audio.failed && <p role="status" className={styles.notice}>No se pudo reproducir la voz. Podés seguir por texto.</p>}
  </section>;
}
