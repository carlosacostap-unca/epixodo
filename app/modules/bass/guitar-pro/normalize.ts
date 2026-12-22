import type { model } from "@coderline/alphatab/core";
import { ImportError, limits, type Staff, type Piece, type MusicalEvent } from "./model";
import { label, resolution, rhythm, timeline, writtenBars } from "./timeline";

export function incompatible(part: Omit<Staff, "issue">) {
  if (part.percussion) return "Percusión";
  if (part.program < 32 || part.program > 39) return "El instrumento no es un bajo";
  if (part.tuning.length !== 4) return "Se necesitan cuatro cuerdas";
  if (part.capo || part.transpose) return "Requiere ajustar el capo o la transposición";
  if (part.tuning.join() !== "43,38,33,28") return "Afinación distinta de Mi–La–Re–Sol";
  return "";
}

function articulations(note: model.Note, beat: model.Beat) {
  return [
    note.isDead && "apagada", note.isGhost && "fantasma", note.isStaccato && "staccato",
    note.isHammerPullOrigin && "ligado", note.isPalmMute && "palm mute", note.isLetRing && "dejar sonar",
    note.accentuated && "acento", note.harmonicType && "armónico", note.bendType && "bend",
    (note.slideInType || note.slideOutType) && "deslizamiento", (note.vibrato || beat.vibrato) && "vibrato",
    beat.slap && "slap", beat.pop && "pop", beat.tap && "tapping", beat.graceType && "adorno",
    beat.tremoloPicking && "trémolo",
  ].filter((value): value is string => !!value);
}

export function normalize(score: model.Score, format: number): Piece {
  if (!score.tracks.length || !score.masterBars.length) throw new ImportError("Faltan pistas o compases.");
  if (score.tracks.length > limits.tracks || score.masterBars.length > limits.bars) {
    throw new ImportError("La partitura supera las 64 pistas o los 5.000 compases.");
  }
  const units = resolution(score);
  const bars = writtenBars(score, units);
  const { visits, tempo, warnings, follow } = timeline(bars, units);
  const events: MusicalEvent[] = [], parts: Staff[] = [];
  function add(event: MusicalEvent) {
    if (events.length >= limits.events) throw new ImportError("El recorrido supera los 250.000 eventos.");
    return events.push(event) - 1;
  }

  for (const [track, instrument] of score.tracks.entries()) {
    for (const [staff, source] of instrument.staves.entries()) {
      const part = parts.length;
      const info: Staff = {
        track, staff, name: label(instrument.name) || "Pista " + (track + 1),
        program: instrument.playbackInfo.program, percussion: source.isPercussion,
        tuning: [...source.tuning], capo: source.capo, transpose: source.transpositionPitch, issue: "",
      };
      info.issue = incompatible(info);
      parts.push(info);
      const origins = new Map<model.Note, number>();
      let playable = false;
      for (const [visit, occurrence] of visits.entries()) {
        const bar = source.bars[occurrence.bar];
        const voices = bar?.voices.length ? bar.voices : [null];
        for (const [voice, line] of voices.entries()) {
          let start = occurrence.start;
          const beats = line?.beats.length ? line.beats : [null];
          for (const [index, beat] of beats.entries()) {
            const full = !beat || beat.isFullBarRest || (beats.length === 1 && beat.isEmpty);
            let end = occurrence.end;
            if (beat && !full) {
              const { numerator, denominator } = rhythm(beat);
              end = start + units * numerator / denominator;
              if (beat.graceType) end = start;
            }
            const base = { part, visit, voice, beat: index, start, end,
              note: -1, midi: null, string: null, fret: null, origin: null, chord: "", effects: [] };
            if (beat?.hasChord) {
              const chord = label(beat.chord?.name);
              if (chord) add({ ...base, kind: "chord", chord });
            }
            if (!beat?.notes.length) {
              const missing = !bar || !!bar.simileMark;
              add({ ...base, kind: missing ? "unknown" : "rest" });
              if (missing) warnings.add("Hay compases ilegibles o con signos de repetición abreviada.");
            } else for (const [note, item] of beat.notes.entries()) {
              const string = !info.percussion && item.isStringed ? info.tuning.length + 1 - item.string : null;
              const fret = string === null ? null : item.fret;
              const midi = item.realValue;
              const valid = Number.isInteger(midi) && midi >= 0 && midi <= 127;
              const origin = item.tieOrigin ? origins.get(item.tieOrigin) ?? null : null;
              const unresolved = !valid || (item.isTieDestination && origin === null);
              if (unresolved) warnings.add("Hay notas sin altura o ligaduras sin ataque de origen.");
              if (!info.issue && (!string || fret === null || fret < 0 ||
                  info.tuning[string - 1] + fret !== item.realValueWithoutHarmonic)) {
                info.issue = "Hay posiciones que no coinciden con la afinación";
              }
              const effects = articulations(item, beat);
              if (effects.length) warnings.add("Las técnicas se indican como referencia, sin interpretar su sonido.");
              const kind = unresolved ? "unknown" : origin !== null ? "hold" : "attack";
              if (kind === "attack") playable = true;
              const id = add({ ...base, kind, note, midi: valid ? midi : null, string, fret, effects, origin });
              if (!unresolved) origins.set(item, origin ?? id);
            }
            start = end;
          }
        }
      }
      if (!playable && !info.issue) info.issue = "No hay ataques de bajo legibles";
    }
  }
  if (!parts.length) throw new ImportError("Faltan los pentagramas.");
  return { version: 1, format, id: crypto.randomUUID(), revision: 0, selected: null,
    title: label(score.title) || "Sin título", artist: label(score.artist),
    units, bars, visits, tempo, follow, parts, events, warnings: [...warnings] };
}
