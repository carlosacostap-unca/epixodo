import { useState } from "react";
import { lessons } from "./course";
import { examReport, type ExamResult } from "./exam";
import { blocks, levelsCEFR, type courseProgress } from "./syllabus";
import styles from "./english.module.css";

type Roadmap = ReturnType<typeof courseProgress>;
export default function CoursePath({ course, open, grammar, exam, result }: {
  course: Roadmap; open: (id: string, activity: string) => void;
  grammar: () => void; exam: () => void; result?: ExamResult;
}) {
  const [preview, setPreview] = useState(0);
  const [code, name, goal] = levelsCEFR[preview];
  const { next } = course;
  const nextTitle = next && lessons.find(item => item.id === next.id)?.title;

  return <section className={styles.path} aria-label="Niveles de inglés">
    <div className={styles.row}>
      <h2 className={styles.speaker}>Curso de inglés · A1 activo</h2>
      <span className={styles.caption}>{lessons.length} lecciones · {course.completed} de {blocks.length} bloques completos</span>
    </div>
    <div className={styles.levels} role="group" aria-label="Explorar niveles del MCER">
      {levelsCEFR.map(([level, title], index) =>
        <button key={level} aria-label={level + " · " + title + (index ? " · Vista previa" : " · Activo")}
          aria-pressed={preview === index} onClick={() => setPreview(index)}>{level}</button>)}
    </div>
    <div aria-live="polite">
      <p><strong>{code} · {name}</strong> — {goal}</p>
      {preview > 0 ? <p className={styles.caption}>Vista previa. Este nivel todavía no tiene lecciones. Tu curso sigue en A1.</p>
        : !next && <p className={styles.good}>¡Terminaste el recorrido A1! Podés volver a cualquier bloque o explorar la meta de A2.</p>}
    </div>
    {preview > 0 ? <button className={styles.link} onClick={() => setPreview(0)}>← Volver a A1</button> :
      <details className={styles.outline}>
        <summary>Ver programa A1 y progreso</summary>
        <p className={styles.caption}>Completá los dos ejercicios de teoría y las cuatro respuestas de cada lección, más el cierre de cada bloque. Podés elegir el orden.</p>
        {course.sections.map(({ block, units, checks, completed, done }, i) =>
          <section key={block.id}>
            <h3><strong>{i + 1}. {block.title}</strong> · {done ? "✓ Completo" : completed + " de " + units.length}</h3>
            <p className={styles.caption}>{block.goal}</p>
            {units.map(item => <div key={item.id} className={styles.pathLine}>
              <button onClick={() => open(item.id, "lesson")}>{lessons.find(lesson => lesson.id === item.id)?.title}</button>
              <span>{item.theory}/2 teoría · {item.listening}/4 escucha</span>
            </div>)}
            <button className={styles.link} onClick={() => open(block.lessons.at(-1)!, "checkpoint")}>
              Cierre de bloque · {checks}/3 →
            </button>
          </section>)}
        <p className={styles.caption}>El avance refleja actividades del curso y autoevaluaciones. No otorga una certificación.</p>
      </details>}
    {!preview && <div className={styles.row}>
    {next && <button className={styles.link} onClick={() => open(next.id, next.activity)}>
      {next.activity === "checkpoint" ? "Seguir con el cierre de bloque" :
        (next.activity === "listening" ? "Practicar escucha" : "Seguir con la lección") + " · " + nextTitle} →
    </button>}
    <button className={styles.examLink} onClick={grammar}>Libro de gramática →</button>
    <button className={styles.examLink} onClick={exam}>Examen integral A1{result && " · " + examReport(result).total + "/100"} →</button>
    </div>}
  </section>;
}
